import { createLogger } from '@/lib/logger'

const logger = createLogger('version-adapter')

/**
 * 支持的 GitLab 版本列表（有序，从低到高）
 *
 * 每个版本对应一个 Schema 适配器。
 * 当前 MVP 阶段仅支持最新版本（18.10），后续按需添加。
 */
export const SUPPORTED_VERSIONS: string[] = ['18.10']

/**
 * 版本适配器接口
 *
 * 将特定版本的 Webhook 数据归一化到 Canonical Schema（= 最高支持版本）
 */
interface VersionAdapter {
  /** 适配的 GitLab 版本 */
  version: string
  /**
   * 归一化 Webhook 数据
   * @param payload - 原始 Webhook 数据
   * @returns 归一化后的数据（Canonical Schema）
   */
  normalize(payload: Record<string, unknown>): Record<string, unknown>
}

/**
 * 版本适配器注册表
 *
 * key = version string (如 "18.10"), value = adapter
 */
const adapters: Map<string, VersionAdapter> = new Map()

// 注册 18.10 适配器（identity，Canonical 版本不需要转换）
adapters.set('18.10', {
  version: '18.10',
  normalize: (payload) => payload,
})

/**
 * 从 User-Agent 解析 GitLab 版本号
 *
 * 格式: GitLab/<Major>.<Minor>.<Patch>
 * 提取到 Major.Minor 粒度，忽略 patch。
 *
 * @returns Major.Minor 字符串，如 "18.10"；无法解析时返回 null
 */
export function parseGitLabVersion(userAgent: string | null | undefined): string | null {
  if (!userAgent) return null

  const match = userAgent.match(/GitLab\/(\d+)\.(\d+)/)
  if (!match) return null

  return `${match[1]}.${match[2]}`
}

/**
 * 比较两个版本字符串（Major.Minor 格式）
 *
 * @returns 负数(a<b), 0(相等), 正数(a>b)
 */
function compareVersions(a: string, b: string): number {
  const [aMajor, aMinor] = a.split('.').map(Number)
  const [bMajor, bMinor] = b.split('.').map(Number)

  if (aMajor !== bMajor) return aMajor - bMajor
  return aMinor - bMinor
}

/**
 * Floor-Match 策略：查找 ≤ 目标版本且最接近的支持版本
 *
 * @param version - 目标版本（Major.Minor）
 * @returns 匹配的支持版本和匹配类型
 */
export function floorMatch(version: string): { matched: string; type: 'exact' | 'floor' | 'below_min' | 'above_max' } {
  const sorted = [...SUPPORTED_VERSIONS].sort(compareVersions)
  const minVersion = sorted[0]
  const maxVersion = sorted[sorted.length - 1]

  // 低于最低支持版本
  if (compareVersions(version, minVersion) < 0) {
    logger.warn(`GitLab ${version} below minimum supported ${minVersion}, using ${minVersion} adapter`)
    return { matched: minVersion, type: 'below_min' }
  }

  // 高于最高支持版本
  if (compareVersions(version, maxVersion) > 0) {
    logger.warn(`GitLab ${version} above maximum supported ${maxVersion}, using ${maxVersion} adapter`)
    return { matched: maxVersion, type: 'above_max' }
  }

  // 从高到低查找 ≤ version 的最大版本
  let bestMatch = minVersion
  for (const sv of sorted) {
    if (compareVersions(sv, version) <= 0) {
      bestMatch = sv
    } else {
      break
    }
  }

  const type = bestMatch === version ? 'exact' : 'floor'
  logger.debug(`GitLab version ${version} matched to ${bestMatch} adapter (${type})`)
  return { matched: bestMatch, type }
}

/**
 * 根据 User-Agent 获取适配器并归一化 Webhook 数据
 *
 * 实现四种场景：
 * 1. 精确/区间命中 → DEBUG 日志
 * 2. 低于最低支持 → WARN + fallback 最低版本
 * 3. 高于最高支持 → WARN + fallback 最高版本
 * 4. 无法解析 → WARN + fallback 最高版本
 */
export function normalizeWebhookPayload(
  payload: Record<string, unknown>,
  userAgent: string | null | undefined,
): { normalized: Record<string, unknown>; version: string | null } {
  const version = parseGitLabVersion(userAgent)
  const sorted = [...SUPPORTED_VERSIONS].sort(compareVersions)
  const maxVersion = sorted[sorted.length - 1]

  // 无法解析版本
  if (!version) {
    logger.warn(`Cannot parse GitLab version from User-Agent, using latest ${maxVersion} adapter`)
    const adapter = adapters.get(maxVersion)!
    return { normalized: adapter.normalize(payload), version: null }
  }

  // Floor-Match
  const { matched } = floorMatch(version)
  const adapter = adapters.get(matched)

  if (!adapter) {
    // 理论上不会发生，但做防御
    logger.error(`No adapter found for version ${matched}, using identity`)
    return { normalized: payload, version }
  }

  return { normalized: adapter.normalize(payload), version }
}

/**
 * 获取 Canonical Schema 版本（= 最高支持版本）
 */
export function getCanonicalVersion(): string {
  const sorted = [...SUPPORTED_VERSIONS].sort(compareVersions)
  return sorted[sorted.length - 1]
}

/**
 * 获取所有支持的版本列表（有序）
 */
export function getSupportedVersions(): string[] {
  return [...SUPPORTED_VERSIONS].sort(compareVersions)
}
