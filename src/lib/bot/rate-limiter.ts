/**
 * 消息限流器
 *
 * 令牌桶算法实现，限制每个机器人的消息发送频率。
 * - 默认每分钟 20 条消息
 * - 消息队列上限 100 条，溢出时丢弃最旧消息
 */

import { createLogger } from '@/lib/logger'

const logger = createLogger('rate-limiter')

/** 限流器配置 */
export interface RateLimiterConfig {
  /** 每分钟最大消息数 */
  maxPerMinute: number
  /** 等待队列最大长度 */
  maxQueueSize: number
}

/** 默认配置 */
const DEFAULT_CONFIG: RateLimiterConfig = {
  maxPerMinute: 20,
  maxQueueSize: 100,
}

/** 排队中的消息 */
interface QueuedMessage<T = unknown> {
  payload: T
  resolve: (value: boolean) => void
  reject: (error: Error) => void
  enqueuedAt: number
}

/**
 * 消息限流器
 *
 * 每个机器人实例应拥有独立的限流器。
 */
export class RateLimiter {
  private readonly config: RateLimiterConfig
  /** 发送时间戳记录（最近一分钟内） */
  private sendTimestamps: number[] = []
  /** 等待队列 */
  private queue: QueuedMessage[] = []
  /** 定时器 */
  private drainTimer: ReturnType<typeof setTimeout> | null = null
  /** 发送回调 */
  private readonly sendFn: (payload: unknown) => Promise<boolean>
  /** 标识符（用于日志） */
  private readonly identifier: string

  constructor(
    identifier: string,
    sendFn: (payload: unknown) => Promise<boolean>,
    config?: Partial<RateLimiterConfig>,
  ) {
    this.identifier = identifier
    this.sendFn = sendFn
    this.config = { ...DEFAULT_CONFIG, ...config }
  }

  /**
   * 提交消息（可能立即发送或排队）
   *
   * @param payload - 消息负载
   * @returns 是否最终发送成功（排队后也会等待结果）
   */
  async submit(payload: unknown): Promise<boolean> {
    this.pruneTimestamps()

    // 有空余令牌，立即发送
    if (this.sendTimestamps.length < this.config.maxPerMinute) {
      return this.doSend(payload)
    }

    // 令牌耗尽，进入队列
    return this.enqueue(payload)
  }

  /** 当前队列长度 */
  get queueLength(): number {
    return this.queue.length
  }

  /** 当前分钟已使用令牌数 */
  get usedTokens(): number {
    this.pruneTimestamps()
    return this.sendTimestamps.length
  }

  /** 销毁限流器，清理定时器 */
  destroy(): void {
    if (this.drainTimer) {
      clearTimeout(this.drainTimer)
      this.drainTimer = null
    }
    // 拒绝队列中所有待处理消息
    for (const msg of this.queue) {
      msg.reject(new Error('Rate limiter destroyed'))
    }
    this.queue = []
  }

  /** 执行发送 */
  private async doSend(payload: unknown): Promise<boolean> {
    this.sendTimestamps.push(Date.now())
    try {
      return await this.sendFn(payload)
    } catch {
      return false
    }
  }

  /** 消息入队 */
  private enqueue(payload: unknown): Promise<boolean> {
    return new Promise<boolean>((resolve, reject) => {
      // 队列溢出，丢弃最旧的消息
      if (this.queue.length >= this.config.maxQueueSize) {
        const dropped = this.queue.shift()!
        dropped.resolve(false) // 不是 reject，避免未捕获的 promise rejection
        logger.warn(
          `Queue overflow for ${this.identifier}, dropped oldest message (queue size: ${this.config.maxQueueSize})`,
        )
      }

      this.queue.push({
        payload,
        resolve,
        reject,
        enqueuedAt: Date.now(),
      })

      // 启动排空定时器
      this.scheduleDrain()
    })
  }

  /** 清理过期时间戳（超过 1 分钟的） */
  private pruneTimestamps(): void {
    const cutoff = Date.now() - 60_000
    this.sendTimestamps = this.sendTimestamps.filter((ts) => ts > cutoff)
  }

  /** 调度队列排空 */
  private scheduleDrain(): void {
    if (this.drainTimer) return
    if (this.queue.length === 0) return

    this.pruneTimestamps()

    let delay: number
    if (this.sendTimestamps.length < this.config.maxPerMinute) {
      // 有空余令牌，立即排空
      delay = 0
    } else {
      // 等到最早的时间戳过期（+100ms 余量）
      delay = this.sendTimestamps[0] - (Date.now() - 60_000) + 100
    }

    this.drainTimer = setTimeout(() => {
      this.drainTimer = null
      this.drainQueue()
    }, Math.max(delay, 0))
  }

  /** 排空队列中可发送的消息 */
  private async drainQueue(): Promise<void> {
    this.pruneTimestamps()

    while (
      this.queue.length > 0 &&
      this.sendTimestamps.length < this.config.maxPerMinute
    ) {
      const msg = this.queue.shift()!
      try {
        const result = await this.doSend(msg.payload)
        msg.resolve(result)
      } catch (err) {
        msg.reject(err as Error)
      }
    }

    // 如果队列还有消息，继续调度
    if (this.queue.length > 0) {
      this.scheduleDrain()
    }
  }
}
