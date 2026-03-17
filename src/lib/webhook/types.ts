/**
 * 通用事件信封：从 Webhook 原始数据中归一化提取的通用字段
 */
export interface WebhookEventEnvelope {
  /** 事件类型标识（如 pipeline, push, merge_request） */
  object_kind: string
  /** 子类型（如 note 事件的 noteable_type: merge_request） */
  sub_type?: string
  /** 动作或状态（如 success, failed, open, merge） */
  action_or_status?: string
  /** 项目信息 */
  project?: {
    id: number
    name: string
    path_with_namespace: string
    web_url: string
  }
  /** 分支引用 */
  ref?: string
  /** 触发用户 */
  user?: {
    name: string
    username: string
    email?: string
    avatar_url?: string
  }
  /** 事件时间戳 */
  timestamp?: string
}

/**
 * 原始 Webhook 数据
 */
export type WebhookRawPayload = Record<string, unknown>

/**
 * Webhook 事件处理上下文：包含事件信封、原始数据和解析后的元信息
 */
export interface WebhookEventContext {
  /** 归一化的事件信封 */
  envelope: WebhookEventEnvelope
  /** 原始 Webhook 数据 */
  raw: WebhookRawPayload
  /** GitLab 版本号（Major.Minor），如 17.5，无法解析时为 null */
  gitlabVersion: string | null
  /** 事件的文件名前缀（经别名映射后），如 pipeline.job */
  filePrefix: string
  /** 候选文件名列表（从最精确到最宽泛） */
  candidateNames: string[]
}
