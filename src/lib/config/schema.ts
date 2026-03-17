import {
  SUPPORTED_BOT_TYPES,
  RESERVED_MODIFIERS,
  type AppConfig,
  type ServerConfig,
  type DefaultsConfig,
  type ProjectConfig,
  type BotConfig,
  type BotType,
} from './types'

/** 校验错误 */
export class ConfigValidationError extends Error {
  public readonly errors: string[]

  constructor(errors: string[]) {
    super(`Configuration validation failed:\n${errors.map((e) => `  - ${e}`).join('\n')}`)
    this.name = 'ConfigValidationError'
    this.errors = errors
  }
}

/** 机器人 id 命名规则：全小写 + 数字 + 下划线 */
const BOT_ID_PATTERN = /^[a-z][a-z0-9_]*$/

/**
 * 校验完整的应用配置
 *
 * @throws {ConfigValidationError} 当配置校验失败时
 */
export function validateConfig(config: unknown): asserts config is AppConfig {
  const errors: string[] = []

  if (!config || typeof config !== 'object') {
    throw new ConfigValidationError(['Configuration must be a non-null object'])
  }

  const raw = config as Record<string, unknown>

  // 校验 server 部分
  if (raw.server !== undefined) {
    validateServerConfig(raw.server, errors)
  }

  // 校验 defaults 部分
  if (raw.defaults !== undefined) {
    validateDefaultsConfig(raw.defaults, errors)
  }

  // 校验 projects 部分
  if (raw.projects !== undefined) {
    if (typeof raw.projects !== 'object' || raw.projects === null) {
      errors.push('[projects] must be an object')
    } else {
      const projects = raw.projects as Record<string, unknown>
      for (const [projectKey, projectValue] of Object.entries(projects)) {
        validateProjectConfig(projectKey, projectValue, errors)
      }
    }
  }

  if (errors.length > 0) {
    throw new ConfigValidationError(errors)
  }
}

/**
 * 校验全局默认配置
 */
function validateDefaultsConfig(defaults: unknown, errors: string[]): void {
  if (typeof defaults !== 'object' || defaults === null) {
    errors.push('[defaults] must be an object')
    return
  }

  const d = defaults as Record<string, unknown>

  if (d.gitlab_url !== undefined && typeof d.gitlab_url !== 'string') {
    errors.push('[defaults.gitlab_url] must be a string')
  }

  if (d.notification_path !== undefined && typeof d.notification_path !== 'string') {
    errors.push('[defaults.notification_path] must be a string')
  }
}

/**
 * 校验服务配置
 */
function validateServerConfig(server: unknown, errors: string[]): void {
  if (typeof server !== 'object' || server === null) {
    errors.push('[server] must be an object')
    return
  }

  const s = server as Record<string, unknown>

  // 端口校验
  if (s.port !== undefined) {
    if (typeof s.port !== 'number' || !Number.isInteger(s.port) || s.port < 1 || s.port > 65535) {
      errors.push('[server.port] must be an integer between 1 and 65535')
    }
  }

  // 日志等级校验
  if (s.log_level !== undefined) {
    const validLevels = ['trace', 'debug', 'info', 'warn', 'error']
    if (!validLevels.includes(s.log_level as string)) {
      errors.push(`[server.log_level] must be one of: ${validLevels.join(', ')}`)
    }
  }

  // 日志目录校验
  if (s.log_dir !== undefined && typeof s.log_dir !== 'string') {
    errors.push('[server.log_dir] must be a string')
  }
}

/**
 * 校验项目配置
 */
function validateProjectConfig(
  projectKey: string,
  project: unknown,
  errors: string[],
): void {
  if (typeof project !== 'object' || project === null) {
    errors.push(`[projects."${projectKey}"] must be an object`)
    return
  }

  const p = project as Record<string, unknown>

  // token 可选，但如果提供必须是字符串
  if (p.token !== undefined && typeof p.token !== 'string') {
    errors.push(`[projects."${projectKey}".token] must be a string`)
  }

  // gitlab_url 可选，但如果提供必须是字符串
  if (p.gitlab_url !== undefined && typeof p.gitlab_url !== 'string') {
    errors.push(`[projects."${projectKey}".gitlab_url] must be a string`)
  }

  // gitlab_token 可选
  if (p.gitlab_token !== undefined && typeof p.gitlab_token !== 'string') {
    errors.push(`[projects."${projectKey}".gitlab_token] must be a string`)
  }

  // notification_path 可选
  if (p.notification_path !== undefined && typeof p.notification_path !== 'string') {
    errors.push(`[projects."${projectKey}".notification_path] must be a string`)
  }

  // bots 校验
  if (p.bots !== undefined) {
    if (!Array.isArray(p.bots)) {
      errors.push(`[projects."${projectKey}".bots] must be an array`)
    } else {
      const botIds = new Set<string>()
      p.bots.forEach((bot: unknown, index: number) => {
        validateBotConfig(projectKey, index, bot, errors, botIds)
      })
    }
  }
}

/**
 * 校验机器人配置
 */
function validateBotConfig(
  projectKey: string,
  index: number,
  bot: unknown,
  errors: string[],
  existingIds: Set<string>,
): void {
  const prefix = `[projects."${projectKey}".bots[${index}]]`

  if (typeof bot !== 'object' || bot === null) {
    errors.push(`${prefix} must be an object`)
    return
  }

  const b = bot as Record<string, unknown>

  // type 必填
  if (!b.type || typeof b.type !== 'string') {
    errors.push(`${prefix}.type is required and must be a string`)
  } else if (!SUPPORTED_BOT_TYPES.includes(b.type as BotType)) {
    errors.push(
      `${prefix}.type "${b.type}" is not supported. Supported types: ${SUPPORTED_BOT_TYPES.join(', ')}`,
    )
  }

  // webhook_url 必填
  if (!b.webhook_url || typeof b.webhook_url !== 'string') {
    errors.push(`${prefix}.webhook_url is required and must be a string`)
  }

  // name 可选但推荐
  if (b.name !== undefined && typeof b.name !== 'string') {
    errors.push(`${prefix}.name must be a string`)
  }

  // id 可选，需符合命名规则
  if (b.id !== undefined) {
    if (typeof b.id !== 'string') {
      errors.push(`${prefix}.id must be a string`)
    } else {
      // 命名规则校验
      if (!BOT_ID_PATTERN.test(b.id)) {
        errors.push(
          `${prefix}.id "${b.id}" is invalid. Must be lowercase letters, digits, and underscores only, starting with a letter`,
        )
      }

      // 预定义修饰符冲突检查
      if (RESERVED_MODIFIERS.includes(b.id as (typeof RESERVED_MODIFIERS)[number])) {
        errors.push(
          `${prefix}.id "${b.id}" conflicts with a reserved modifier. Reserved: ${RESERVED_MODIFIERS.join(', ')}`,
        )
      }

      // 同项目唯一性检查
      if (existingIds.has(b.id)) {
        errors.push(
          `${prefix}.id "${b.id}" is duplicated within project "${projectKey}"`,
        )
      } else {
        existingIds.add(b.id)
      }
    }
  }
}

/**
 * 将原始的 TOML 解析结果标准化为 AppConfig
 *
 * 填充默认值，强制类型转换。
 */
export function normalizeConfig(raw: Record<string, unknown>): AppConfig {
  const server: ServerConfig = {
    port: 3000,
    log_level: 'info',
    log_dir: './logs',
  }

  if (raw.server && typeof raw.server === 'object') {
    const s = raw.server as Record<string, unknown>
    if (typeof s.port === 'number') server.port = s.port
    if (typeof s.log_level === 'string') server.log_level = s.log_level as ServerConfig['log_level']
    if (typeof s.log_dir === 'string') server.log_dir = s.log_dir
  }

  // 解析全局默认配置
  const defaults: DefaultsConfig = {}
  if (raw.defaults && typeof raw.defaults === 'object') {
    const d = raw.defaults as Record<string, unknown>
    if (typeof d.gitlab_url === 'string') defaults.gitlab_url = d.gitlab_url
    if (typeof d.notification_path === 'string') defaults.notification_path = d.notification_path
  }

  const projects: Record<string, ProjectConfig> = {}

  if (raw.projects && typeof raw.projects === 'object') {
    for (const [key, value] of Object.entries(raw.projects as Record<string, unknown>)) {
      if (typeof value !== 'object' || value === null) continue

      const p = value as Record<string, unknown>
      const bots: BotConfig[] = []

      if (Array.isArray(p.bots)) {
        for (const bot of p.bots) {
          if (typeof bot === 'object' && bot !== null) {
            const b = bot as Record<string, unknown>
            bots.push({
              type: b.type as BotType,
              ...(b.id ? { id: b.id as string } : {}),
              name: (b.name as string) || '',
              webhook_url: b.webhook_url as string,
            })
          }
        }
      }

      // 项目级配置，gitlab_url / notification_path 回退到 defaults
      const effectiveGitlabUrl = (p.gitlab_url as string | undefined) || defaults.gitlab_url
      const effectiveNotifPath =
        (p.notification_path as string | undefined) || defaults.notification_path

      projects[key] = {
        ...(p.token ? { token: p.token as string } : {}),
        ...(effectiveGitlabUrl ? { gitlab_url: effectiveGitlabUrl } : {}),
        ...(p.gitlab_token ? { gitlab_token: p.gitlab_token as string } : {}),
        ...(effectiveNotifPath ? { notification_path: effectiveNotifPath } : {}),
        bots,
      }
    }
  }

  const result: AppConfig = { server, projects }
  if (Object.keys(defaults).length > 0) result.defaults = defaults
  return result
}
