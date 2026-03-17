/** 模板引擎类型 */
export type TemplateEngineType = 'j2' | 'js'

/** 消息格式类型 */
export type NotificationMessageFormat = 'text' | 'markdown' | 'news' | 'json'

/**
 * 模板文件元数据
 *
 * 从文件名解析出的引擎类型、消息格式和机器人修饰符。
 */
export interface TemplateMetadata {
  /** 模板文件名 */
  filename: string
  /** 模板引擎类型 */
  engine: TemplateEngineType
  /** 消息格式（null = 默认 text） */
  messageFormat: NotificationMessageFormat | null
  /** 机器人修饰符（bot_id 或 bot_type，null = 无修饰符） */
  botModifier: string | null
  /** 事件前缀（如 pipeline.success, note.merge_request.create） */
  eventPrefix: string
}

/**
 * 项目+分支的通知模板缓存条目
 */
export interface TemplateCacheEntry {
  /** 缓存 key: `${projectId}:${branch}` */
  key: string
  /** 文件名 → 模板内容 */
  templates: Map<string, string>
  /** 文件名 → 解析后的元数据 */
  metadata: Map<string, TemplateMetadata>
  /** 最后加载时间 */
  lastLoaded: Date
  /** 是否正在刷新 */
  refreshing: boolean
}
