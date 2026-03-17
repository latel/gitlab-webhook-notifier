/**
 * 机器人抽象接口
 *
 * 所有消息机器人实现必须遵循此接口。
 */

import type { MessageFormat } from '@/lib/config/types'

/** 消息发送结果 */
export interface BotSendResult {
  /** 是否发送成功 */
  success: boolean
  /** 错误信息（发送失败时） */
  error?: string
  /** 是否为可重试错误（网络错误可重试，业务错误不可） */
  retryable?: boolean
}

/** 机器人抽象接口 */
export interface Bot {
  /** 机器人类型标识符（如 qywx、feishu），用于 bot_type 级模板匹配 */
  readonly type: string
  /** 可选的机器人实例 ID（如 qywxbot_md），用于 bot_id 级模板匹配 */
  readonly id?: string
  /** 机器人名称（用于日志和 UI 展示） */
  readonly name: string
  /** Webhook URL */
  readonly webhookUrl: string

  /**
   * 发送消息
   *
   * @param content - 消息内容（渲染后的模板输出）
   * @param format - 消息格式
   * @returns 发送结果
   */
  send(content: string, format: MessageFormat): Promise<BotSendResult>
}

/** 机器人工厂函数类型 */
export type BotFactory = (config: {
  type: string
  id?: string
  name: string
  webhook_url: string
}) => Bot
