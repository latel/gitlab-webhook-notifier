import pino, { type Logger as PinoLogger } from 'pino'
import { createRotatingStream } from './rotation'

/** 日志等级定义 */
export type LogLevel = 'trace' | 'debug' | 'info' | 'warn' | 'error'

/** 日志模块配置 */
export interface LoggerConfig {
  level: LogLevel
  logDir: string
}

/** 默认配置 */
const DEFAULT_CONFIG: LoggerConfig = {
  level: 'info',
  logDir: './logs',
}

/** 全局 pino 实例 */
let rootLogger: PinoLogger | null = null

/** 当前配置 */
let currentConfig: LoggerConfig = { ...DEFAULT_CONFIG }

/**
 * 初始化日志系统
 *
 * 创建根 logger，同时输出到 stdout（pretty 格式）和日志文件（JSON 格式）。
 * 可重复调用（热重载场景），会替换全局 logger 实例。
 */
export function initLogger(config?: Partial<LoggerConfig>): void {
  currentConfig = { ...DEFAULT_CONFIG, ...config }

  const fileStream = createRotatingStream(currentConfig.logDir)

  // 多目标输出：stdout (pretty) + 日志文件 (JSON)
  const streams: pino.StreamEntry[] = [
    {
      level: currentConfig.level,
      stream: pino.transport({
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'SYS:yyyy-mm-dd HH:MM:ss.l',
          ignore: 'pid,hostname',
        },
      }),
    },
    {
      level: currentConfig.level,
      stream: fileStream,
    },
  ]

  rootLogger = pino(
    {
      level: currentConfig.level,
      timestamp: pino.stdTimeFunctions.isoTime,
    },
    pino.multistream(streams),
  )
}

/**
 * 获取根 logger 实例
 *
 * 如果还没有初始化，会使用默认配置自动初始化。
 */
function getRootLogger(): PinoLogger {
  if (!rootLogger) {
    initLogger()
  }
  return rootLogger!
}

/**
 * 创建子 logger（带模块名称）
 *
 * @param moduleName - 模块标识，如 'webhook', 'config', 'template'
 * @returns 带模块名的 logger 实例
 *
 * @example
 * ```ts
 * const logger = createLogger('webhook')
 * logger.info('Received event', { projectId: 123, eventType: 'push' })
 * ```
 */
export function createLogger(moduleName: string): ModuleLogger {
  return new ModuleLogger(moduleName)
}

/**
 * 模块级 logger
 *
 * 封装 pino 实例，自动附加模块名到每条日志的 `module` 字段。
 */
export class ModuleLogger {
  private moduleName: string

  constructor(moduleName: string) {
    this.moduleName = moduleName
  }

  private get pino(): PinoLogger {
    return getRootLogger().child({ module: this.moduleName })
  }

  /** TRACE 级日志 */
  trace(msg: string, data?: Record<string, unknown>): void {
    if (data) {
      this.pino.trace(data, msg)
    } else {
      this.pino.trace(msg)
    }
  }

  /** DEBUG 级日志 */
  debug(msg: string, data?: Record<string, unknown>): void {
    if (data) {
      this.pino.debug(data, msg)
    } else {
      this.pino.debug(msg)
    }
  }

  /** INFO 级日志 */
  info(msg: string, data?: Record<string, unknown>): void {
    if (data) {
      this.pino.info(data, msg)
    } else {
      this.pino.info(msg)
    }
  }

  /** WARN 级日志 */
  warn(msg: string, data?: Record<string, unknown>): void {
    if (data) {
      this.pino.warn(data, msg)
    } else {
      this.pino.warn(msg)
    }
  }

  /** ERROR 级日志 */
  error(msg: string, data?: Record<string, unknown>): void {
    if (data) {
      this.pino.error(data, msg)
    } else {
      this.pino.error(msg)
    }
  }
}

/**
 * 更新日志等级（热重载配置时使用）
 */
export function updateLogLevel(level: LogLevel): void {
  if (rootLogger) {
    rootLogger.level = level
    currentConfig.level = level
  }
}

/**
 * 获取当前日志配置
 */
export function getLoggerConfig(): LoggerConfig {
  return { ...currentConfig }
}
