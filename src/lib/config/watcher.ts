import chokidar from 'chokidar'
import path from 'path'
import { tryLoadConfigDetailed } from './loader'
import { createLogger } from '@/lib/logger'
import type { AppConfig } from './types'

const logger = createLogger('config-watcher')

/**
 * 配置状态类型
 *
 * 完整记录配置当前处于哪个状态（含错误详情），
 * 供 API 层读取后传递到前端 UI。
 */
export type ConfigState =
  | { status: 'uninitialized' }
  | { status: 'loaded'; config: AppConfig }
  | { status: 'not_found' }
  | { status: 'parse_error'; message: string }
  | { status: 'validation_error'; errors: string[] }
  | { status: 'stale'; config: AppConfig; errorType: 'parse_error' | 'validation_error' | 'not_found'; message: string }

/** 配置变更回调类型 */
export type ConfigChangeCallback = (config: AppConfig) => void

/** 配置监听器 */
let watcher: chokidar.FSWatcher | null = null

/** 当前配置状态（含错误详情） */
let configState: ConfigState = { status: 'uninitialized' }

/** 变更回调列表 */
const callbacks: ConfigChangeCallback[] = []

/** 防抖定时器 */
let debounceTimer: ReturnType<typeof setTimeout> | null = null

/** 防抖延迟（毫秒） */
const DEBOUNCE_DELAY = 300

/**
 * 启动配置文件监听
 *
 * 使用 chokidar 监听 config.toml 变更，变更时自动重载。
 * 内部负责初始化加载，无需调用方提前加载配置。
 * 如果新配置加载失败，保持旧配置不变并记录 stale 状态。
 *
 * @param configPath - 配置文件路径
 */
export function startConfigWatcher(configPath: string): void {
  const resolvedPath = path.resolve(configPath)

  // 初始加载
  const initialResult = tryLoadConfigDetailed(resolvedPath)
  if (initialResult.status === 'loaded') {
    configState = { status: 'loaded', config: initialResult.config }
    logger.info('Configuration loaded successfully on startup', { path: resolvedPath })
  } else if (initialResult.status === 'not_found') {
    configState = { status: 'not_found' }
    logger.warn('Configuration file not found on startup', { path: resolvedPath })
  } else if (initialResult.status === 'parse_error') {
    configState = { status: 'parse_error', message: initialResult.message }
    logger.error('TOML parse error on startup', { message: initialResult.message })
  } else {
    configState = { status: 'validation_error', errors: initialResult.errors }
    logger.error('Configuration validation failed on startup', { errors: initialResult.errors })
  }

  // 关闭已有的监听器
  if (watcher) {
    watcher.close()
  }

  watcher = chokidar.watch(resolvedPath, {
    persistent: true,
    ignoreInitial: true,
    awaitWriteFinish: {
      stabilityThreshold: 200,
      pollInterval: 100,
    },
  })

  watcher.on('change', () => {
    // 防抖处理：文件保存可能触发多次事件
    if (debounceTimer) {
      clearTimeout(debounceTimer)
    }

    debounceTimer = setTimeout(() => {
      logger.info('Configuration file changed, reloading...', { path: resolvedPath })

      const result = tryLoadConfigDetailed(resolvedPath)
      if (result.status === 'loaded') {
        configState = { status: 'loaded', config: result.config }
        logger.info('Configuration reloaded successfully')

        // 通知所有回调
        for (const cb of callbacks) {
          try {
            cb(result.config)
          } catch (err) {
            logger.error('Error in config change callback', { error: String(err) })
          }
        }
      } else {
        // 保留旧配置，但记录 stale 状态
        const prevConfig =
          configState.status === 'loaded' || configState.status === 'stale'
            ? configState.config
            : null

        if (prevConfig) {
          let errorType: 'parse_error' | 'validation_error' | 'not_found' = 'parse_error'
          let message = 'Unknown error'

          if (result.status === 'not_found') {
            errorType = 'not_found'
            message = `Configuration file not found: ${resolvedPath}`
          } else if (result.status === 'parse_error') {
            errorType = 'parse_error'
            message = result.message
          } else if (result.status === 'validation_error') {
            errorType = 'validation_error'
            message = result.errors.join('; ')
          }

          configState = { status: 'stale', config: prevConfig, errorType, message }
          logger.warn('Configuration reload failed, keeping previous configuration', { errorType, message })
        } else {
          // 没有旧配置，直接更新为错误状态
          if (result.status === 'not_found') {
            configState = { status: 'not_found' }
          } else if (result.status === 'parse_error') {
            configState = { status: 'parse_error', message: result.message }
          } else {
            configState = { status: 'validation_error', errors: result.errors }
          }
          logger.warn('Configuration reload failed, no previous configuration to fall back to')
        }
      }
    }, DEBOUNCE_DELAY)
  })

  watcher.on('unlink', () => {
    logger.warn('Configuration file deleted, keeping last valid configuration', {
      path: resolvedPath,
    })
  })

  watcher.on('error', (error) => {
    logger.error('Configuration file watcher error', { error: String(error) })
  })

  logger.info('Configuration file watcher started', { path: resolvedPath })
}

/**
 * 注册配置变更回调
 */
export function onConfigChange(callback: ConfigChangeCallback): () => void {
  callbacks.push(callback)
  // 返回取消注册函数
  return () => {
    const index = callbacks.indexOf(callback)
    if (index !== -1) {
      callbacks.splice(index, 1)
    }
  }
}

/**
 * 获取完整配置状态（含错误详情）
 */
export function getConfigState(): ConfigState {
  return configState
}

/**
 * 获取当前有效配置（兼容旧接口）
 *
 * 配置已成功加载或处于 stale 状态（保留旧配置）时返回 AppConfig，
 * 其他情况返回 null。
 */
export function getCurrentConfig(): AppConfig | null {
  if (configState.status === 'loaded' || configState.status === 'stale') {
    return configState.config
  }
  return null
}

/**
 * 停止配置文件监听
 */
export async function stopConfigWatcher(): Promise<void> {
  if (debounceTimer) {
    clearTimeout(debounceTimer)
    debounceTimer = null
  }
  if (watcher) {
    await watcher.close()
    watcher = null
    logger.info('Configuration file watcher stopped')
  }
}
