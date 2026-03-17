import { createLogger } from '@/lib/logger'
import { loadTemplatesFromGitLab } from './config-loader'
import type { ProjectConfig } from '@/lib/config/types'
import type { TemplateCacheEntry } from './types'

const logger = createLogger('template-cache')

/**
 * 模板缓存管理器
 *
 * 以 `项目ID/项目路径 + 分支名` 为 key 缓存通知模板。
 * 缓存仅存于内存，服务重启后自动清空。
 */
class TemplateCache {
  private cache = new Map<string, TemplateCacheEntry>()

  /**
   * 生成缓存 key
   */
  private makeKey(projectIdOrPath: string | number, branch: string): string {
    return `${projectIdOrPath}:${branch}`
  }

  /**
   * 获取缓存的模板
   *
   * 如果缓存命中，返回已缓存的模板并在后台尝试刷新。
   * 如果缓存未命中，同步加载模板。
   */
  async getTemplates(
    projectConfig: ProjectConfig,
    projectIdOrPath: string | number,
    branch: string,
  ): Promise<Map<string, string>> {
    const key = this.makeKey(projectIdOrPath, branch)
    const entry = this.cache.get(key)

    if (entry) {
      // 缓存命中 → 后台刷新
      logger.debug('Template cache hit', { key })
      this.backgroundRefresh(projectConfig, projectIdOrPath, branch, key)
      return entry.templates
    }

    // 缓存未命中 → 同步加载
    logger.debug('Template cache miss, loading...', { key })
    return this.loadAndCache(projectConfig, projectIdOrPath, branch, key)
  }

  /**
   * 同步加载并缓存
   */
  private async loadAndCache(
    projectConfig: ProjectConfig,
    projectIdOrPath: string | number,
    branch: string,
    key: string,
  ): Promise<Map<string, string>> {
    try {
      const templates = await loadTemplatesFromGitLab(projectConfig, projectIdOrPath, branch)

      this.cache.set(key, {
        key,
        templates,
        metadata: new Map(),
        lastLoaded: new Date(),
        refreshing: false,
      })

      return templates
    } catch (err) {
      logger.error('Failed to load templates', {
        key,
        error: String(err),
      })
      return new Map()
    }
  }

  /**
   * 后台异步刷新缓存
   */
  private backgroundRefresh(
    projectConfig: ProjectConfig,
    projectIdOrPath: string | number,
    branch: string,
    key: string,
  ): void {
    const entry = this.cache.get(key)
    if (entry?.refreshing) return // 已经在刷新中

    if (entry) {
      entry.refreshing = true
    }

    loadTemplatesFromGitLab(projectConfig, projectIdOrPath, branch)
      .then((templates) => {
        this.cache.set(key, {
          key,
          templates,
          metadata: new Map(),
          lastLoaded: new Date(),
          refreshing: false,
        })
        logger.debug('Template cache refreshed', { key })
      })
      .catch((err) => {
        if (entry) entry.refreshing = false
        logger.warn('Background cache refresh failed, keeping old cache', {
          key,
          error: String(err),
        })
      })
  }

  /**
   * 清除指定项目+分支的缓存
   */
  invalidate(projectIdOrPath: string | number, branch: string): void {
    const key = this.makeKey(projectIdOrPath, branch)
    this.cache.delete(key)
    logger.debug('Template cache invalidated', { key })
  }

  /**
   * 清除所有缓存
   */
  clear(): void {
    this.cache.clear()
    logger.info('Template cache cleared')
  }

  /**
   * 获取缓存状态信息
   */
  getStats(): { size: number; keys: string[] } {
    return {
      size: this.cache.size,
      keys: Array.from(this.cache.keys()),
    }
  }
}

/** 全局缓存实例 */
export const templateCache = new TemplateCache()
