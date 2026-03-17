import fs from 'fs'
import path from 'path'
import TOML from '@iarna/toml'
import { validateConfig, normalizeConfig, ConfigValidationError } from './schema'
import { createLogger } from '@/lib/logger'
import type { AppConfig } from './types'

const logger = createLogger('config')

/**
 * 结构化配置加载结果类型
 *
 * 区分四种结果：成功加载、文件不存在、TOML 语法错误、字段校验失败
 */
export type ConfigLoadResult =
  | { status: 'loaded'; config: AppConfig }
  | { status: 'not_found'; path: string }
  | { status: 'parse_error'; message: string }
  | { status: 'validation_error'; errors: string[] }

/** 默认配置文件路径 */
const DEFAULT_CONFIG_PATH = path.resolve(process.cwd(), 'config.toml')

/**
 * 加载并解析 TOML 配置文件
 *
 * @param configPath - 配置文件路径，默认为 ./config.toml
 * @returns 校验后的类型安全配置对象
 * @throws {Error} 配置文件不存在时
 * @throws {ConfigValidationError} 配置校验失败时
 */
export function loadConfig(configPath: string = DEFAULT_CONFIG_PATH): AppConfig {
  // 检查文件是否存在
  if (!fs.existsSync(configPath)) {
    const err = new Error(`Configuration file not found: ${configPath}`)
    logger.error('Configuration file not found', { path: configPath })
    throw err
  }

  // 读取文件内容
  let content: string
  try {
    content = fs.readFileSync(configPath, 'utf-8')
  } catch (err) {
    logger.error('Failed to read configuration file', {
      path: configPath,
      error: String(err),
    })
    throw err
  }

  // 解析 TOML
  let raw: Record<string, unknown>
  try {
    raw = TOML.parse(content) as Record<string, unknown>
  } catch (err) {
    const error = err as Error
    logger.error('Failed to parse TOML configuration', {
      path: configPath,
      error: error.message,
    })
    throw new Error(`TOML parse error in ${configPath}: ${error.message}`)
  }

  // 校验配置
  validateConfig(raw)

  // 标准化并返回
  const config = normalizeConfig(raw)
  logger.info('Configuration loaded successfully', {
    path: configPath,
    projectCount: Object.keys(config.projects).length,
  })

  return config
}

/**
 * 尝试加载配置，返回配置对象或 null
 *
 * 用于热重载场景——校验失败不抛异常，而是返回 null。
 */
export function tryLoadConfig(configPath: string = DEFAULT_CONFIG_PATH): AppConfig | null {
  try {
    return loadConfig(configPath)
  } catch (err) {
    if (err instanceof ConfigValidationError) {
      logger.error('Configuration validation failed during reload', {
        errors: err.errors,
      })
    } else {
      logger.error('Failed to reload configuration', {
        error: String(err),
      })
    }
    return null
  }
}

/**
 * 尝试加载配置，返回结构化结果（含错误类型和详情）
 *
 * 区分文件不存在、TOML 语法错误、字段校验失败三种失败原因，
 * 适用于需要向用户展示具体错误信息的场景。
 */
export function tryLoadConfigDetailed(
  configPath: string = DEFAULT_CONFIG_PATH,
): ConfigLoadResult {
  try {
    const config = loadConfig(configPath)
    return { status: 'loaded', config }
  } catch (err) {
    if (err instanceof ConfigValidationError) {
      logger.error('Configuration validation failed', { errors: err.errors })
      return { status: 'validation_error', errors: err.errors }
    }
    const message = err instanceof Error ? err.message : String(err)
    if (message.startsWith('Configuration file not found:')) {
      logger.error('Configuration file not found', { path: configPath })
      return { status: 'not_found', path: configPath }
    }
    if (message.startsWith('TOML parse error')) {
      logger.error('TOML parse error', { message })
      return { status: 'parse_error', message }
    }
    // 其他读取错误，归类为 parse_error
    logger.error('Failed to load configuration', { error: message })
    return { status: 'parse_error', message }
  }
}
