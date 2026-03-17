import type { LogLevel } from '@/lib/logger'

/** 支持的机器人类型 */
export const SUPPORTED_BOT_TYPES = [
  'qywx',
  'feishu',
  'dingtalk',
  'slack',
  'telegram',
  'discord',
  'email',
  'webhook',
] as const

export type BotType = (typeof SUPPORTED_BOT_TYPES)[number]

/** 预定义修饰符（不可用作机器人 id） */
export const RESERVED_MODIFIERS = [
  ...SUPPORTED_BOT_TYPES,
  'markdown',
  'json',
  'text',
  'news',
] as const

/** 消息格式类型 */
export type MessageFormat = 'text' | 'markdown' | 'news' | 'json'

/** 服务配置 */
export interface ServerConfig {
  /** 服务端口，1-65535 */
  port: number
  /** 日志等级 */
  log_level: LogLevel
  /** 日志输出目录 */
  log_dir: string
}

/** 机器人配置 */
export interface BotConfig {
  /** 机器人类型 */
  type: BotType
  /** 可选实例 ID，用于模板文件名 bot_id 级匹配 */
  id?: string
  /** 机器人显示名称 */
  name: string
  /** Webhook 回调地址 */
  webhook_url: string
}

/** 项目配置 */
export interface ProjectConfig {
  /** Webhook Secret Token（可选，不填则跳过验签） */
  token?: string
  /** GitLab 实例 URL */
  gitlab_url?: string
  /** GitLab API 访问令牌 */
  gitlab_token?: string
  /** 通知模板在仓库中的路径，默认 .gitlab/notifications */
  notification_path?: string
  /** 项目绑定的机器人列表 */
  bots: BotConfig[]
}

/** 全局默认配置（可被项目级配置覆盖） */
export interface DefaultsConfig {
  /** 默认 GitLab 实例 URL */
  gitlab_url?: string
  /** 默认通知模板路径 */
  notification_path?: string
}

/** 完整的应用配置 */
export interface AppConfig {
  server: ServerConfig
  /** 全局默认配置，项目级同名字段优先 */
  defaults?: DefaultsConfig
  /** 键为项目标识（path_with_namespace 或项目 ID） */
  projects: Record<string, ProjectConfig>
}

/** 默认的服务配置 */
export const DEFAULT_SERVER_CONFIG: ServerConfig = {
  port: 3000,
  log_level: 'info',
  log_dir: './logs',
}

/** 默认的通知目录路径 */
export const DEFAULT_NOTIFICATION_PATH = '.gitlab/notifications'
