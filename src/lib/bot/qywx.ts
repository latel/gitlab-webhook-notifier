/**
 * 企业微信群机器人
 *
 * 支持消息类型：
 * - text: 纯文本，content 最长 2048 字节
 * - markdown: Markdown 消息，content 最长 4096 字节
 * - news: 图文消息（模板返回 JSON 格式的 articles 数组）
 * - json: JSON 透传，直接 POST 模板返回的 JSON 到 Webhook URL
 */

import type { Bot, BotSendResult } from './base'
import type { MessageFormat } from '@/lib/config/types'
import { RateLimiter } from './rate-limiter'
import { createLogger } from '@/lib/logger'

const logger = createLogger('bot-qywx')

/** 企业微信 API 响应 */
interface QywxResponse {
  errcode: number
  errmsg: string
}

/** 企业微信消息体 */
type QywxMessageBody = Record<string, unknown>

export class QywxBot implements Bot {
  readonly type = 'qywx'
  readonly id?: string
  readonly name: string
  readonly webhookUrl: string
  private readonly rateLimiter: RateLimiter

  constructor(config: { id?: string; name: string; webhook_url: string }) {
    this.id = config.id
    this.name = config.name
    this.webhookUrl = config.webhook_url
    this.rateLimiter = new RateLimiter(
      `qywx:${config.id || config.name}`,
      (payload) => this.doSend(payload as QywxMessageBody),
    )
  }

  async send(content: string, format: MessageFormat): Promise<BotSendResult> {
    try {
      const body = this.buildMessageBody(content, format)
      const success = await this.rateLimiter.submit(body)
      return { success }
    } catch (err) {
      const error = err as Error
      logger.error(`Failed to send message via ${this.name}: ${error.message}`)
      return {
        success: false,
        error: error.message,
        retryable: this.isRetryableError(error),
      }
    }
  }

  /**
   * 构建企业微信消息体
   */
  private buildMessageBody(
    content: string,
    format: MessageFormat,
  ): QywxMessageBody {
    switch (format) {
      case 'markdown':
        return {
          msgtype: 'markdown',
          markdown: { content },
        }

      case 'news': {
        // news 格式：模板返回 JSON 字符串包含 articles 数组
        try {
          const parsed = JSON.parse(content)
          return {
            msgtype: 'news',
            news: { articles: parsed.articles || parsed },
          }
        } catch {
          // 解析失败，降级为 text
          logger.warn(
            `Failed to parse news content for ${this.name}, falling back to text`,
          )
          return {
            msgtype: 'text',
            text: { content },
          }
        }
      }

      case 'json': {
        // JSON 透传：直接使用模板返回的 JSON 对象
        try {
          return JSON.parse(content) as QywxMessageBody
        } catch {
          logger.warn(
            `Failed to parse JSON passthrough for ${this.name}, falling back to text`,
          )
          return {
            msgtype: 'text',
            text: { content },
          }
        }
      }

      case 'text':
      default:
        return {
          msgtype: 'text',
          text: { content },
        }
    }
  }

  /**
   * 实际发送消息到企业微信 API
   */
  private async doSend(body: QywxMessageBody): Promise<boolean> {
    const response = await fetch(this.webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })

    if (!response.ok) {
      logger.error(
        `HTTP error from QyWX API for ${this.name}: ${response.status} ${response.statusText}`,
      )
      return false
    }

    const result = (await response.json()) as QywxResponse

    if (result.errcode !== 0) {
      logger.error(
        `QyWX API error for ${this.name}: errcode=${result.errcode}, errmsg=${result.errmsg}`,
      )
      return false
    }

    logger.debug(`Message sent successfully via ${this.name}`)
    return true
  }

  /**
   * 判断是否为可重试错误
   */
  private isRetryableError(error: Error): boolean {
    const msg = error.message.toLowerCase()
    // 网络错误可重试
    return (
      msg.includes('fetch') ||
      msg.includes('network') ||
      msg.includes('timeout') ||
      msg.includes('econnrefused') ||
      msg.includes('enotfound')
    )
  }

  /** 销毁机器人实例，清理限流器 */
  destroy(): void {
    this.rateLimiter.destroy()
  }
}

/** 企业微信机器人工厂 */
export function createQywxBot(config: {
  type: string
  id?: string
  name: string
  webhook_url: string
}): Bot {
  return new QywxBot(config)
}
