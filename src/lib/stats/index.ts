/**
 * 运行统计收集
 *
 * 收集事件处理和消息发送的统计数据，用于看板展示和监控。
 */

import { createLogger } from '@/lib/logger'

const logger = createLogger('stats')

/** 统计数据快照 */
export interface StatsSnapshot {
  /** 服务启动时间 */
  startedAt: string
  /** 运行时长（秒） */
  uptimeSeconds: number
  /** 事件统计 */
  events: {
    /** 总接收事件数 */
    received: number
    /** 成功处理事件数 */
    processed: number
    /** 处理失败事件数 */
    failed: number
    /** 未匹配模板的事件数 */
    noTemplate: number
  }
  /** 消息统计 */
  messages: {
    /** 总发送消息数 */
    sent: number
    /** 发送成功数 */
    success: number
    /** 发送失败数 */
    failed: number
  }
  /** 按项目统计 */
  byProject: Record<
    string,
    {
      received: number
      processed: number
      failed: number
    }
  >
}

/** 全局统计收集器 */
class StatsCollector {
  private startedAt = new Date()
  private eventsReceived = 0
  private eventsProcessed = 0
  private eventsFailed = 0
  private eventsNoTemplate = 0
  private messagesSent = 0
  private messagesSuccess = 0
  private messagesFailed = 0
  private projectStats = new Map<
    string,
    { received: number; processed: number; failed: number }
  >()

  /** 记录事件接收 */
  recordEventReceived(projectKey: string): void {
    this.eventsReceived++
    this.getProjectStats(projectKey).received++
  }

  /** 记录事件处理成功 */
  recordEventProcessed(projectKey: string): void {
    this.eventsProcessed++
    this.getProjectStats(projectKey).processed++
  }

  /** 记录事件处理失败 */
  recordEventFailed(projectKey: string): void {
    this.eventsFailed++
    this.getProjectStats(projectKey).failed++
  }

  /** 记录未匹配模板 */
  recordNoTemplate(): void {
    this.eventsNoTemplate++
  }

  /** 记录消息发送成功 */
  recordMessageSuccess(): void {
    this.messagesSent++
    this.messagesSuccess++
  }

  /** 记录消息发送失败 */
  recordMessageFailed(): void {
    this.messagesSent++
    this.messagesFailed++
  }

  /** 获取统计快照 */
  getSnapshot(): StatsSnapshot {
    const now = new Date()
    const uptimeSeconds = Math.floor(
      (now.getTime() - this.startedAt.getTime()) / 1000,
    )

    const byProject: StatsSnapshot['byProject'] = {}
    for (const [key, val] of this.projectStats) {
      byProject[key] = { ...val }
    }

    return {
      startedAt: this.startedAt.toISOString(),
      uptimeSeconds,
      events: {
        received: this.eventsReceived,
        processed: this.eventsProcessed,
        failed: this.eventsFailed,
        noTemplate: this.eventsNoTemplate,
      },
      messages: {
        sent: this.messagesSent,
        success: this.messagesSuccess,
        failed: this.messagesFailed,
      },
      byProject,
    }
  }

  /** 重置统计（测试用） */
  reset(): void {
    this.startedAt = new Date()
    this.eventsReceived = 0
    this.eventsProcessed = 0
    this.eventsFailed = 0
    this.eventsNoTemplate = 0
    this.messagesSent = 0
    this.messagesSuccess = 0
    this.messagesFailed = 0
    this.projectStats.clear()
    logger.debug('Stats reset')
  }

  private getProjectStats(
    projectKey: string,
  ): { received: number; processed: number; failed: number } {
    if (!this.projectStats.has(projectKey)) {
      this.projectStats.set(projectKey, {
        received: 0,
        processed: 0,
        failed: 0,
      })
    }
    return this.projectStats.get(projectKey)!
  }
}

/** 全局统计实例 */
export const stats = new StatsCollector()
