import { ALIAS_MAP, MESSAGE_FORMATS, TEMPLATE_ENGINES } from '@/lib/webhook/event-maps'
import { SUPPORTED_BOT_TYPES } from '@/lib/config/types'
import type { TemplateMetadata, TemplateEngineType, NotificationMessageFormat } from '@/lib/notification/types'

/** 所有预定义修饰符（bot 类型 + 消息格式） */
const KNOWN_MODIFIERS = new Set<string>([
  ...SUPPORTED_BOT_TYPES,
  ...MESSAGE_FORMATS,
])

/** 反向别名映射：文件名前缀 → object_kind */
const REVERSE_ALIAS_MAP: Record<string, string> = {}
for (const [kind, prefix] of Object.entries(ALIAS_MAP)) {
  REVERSE_ALIAS_MAP[prefix] = kind
}

/**
 * 解析模板文件名，提取引擎类型、消息格式、机器人修饰符和事件前缀
 *
 * 文件命名格式：
 * `<object_kind>[.<sub_type>][.<action_or_status>][.<bot>][.<msg_format>].<engine>`
 *
 * 解析策略：
 * 1. 取最后一个 `.` 后面的部分作为引擎标识
 * 2. 从右向左解析修饰符（消息格式 → 机器人 → 事件前缀）
 * 3. 用别名表做最长前缀匹配还原 object_kind
 */
export function parseTemplateFilename(filename: string): TemplateMetadata | null {
  const parts = filename.split('.')

  // 至少需要 <kind>.<engine>
  if (parts.length < 2) return null

  // 最后一部分是引擎
  const engine = parts[parts.length - 1]
  if (!TEMPLATE_ENGINES.includes(engine as (typeof TEMPLATE_ENGINES)[number])) {
    return null
  }

  // 去掉引擎后的剩余部分
  const remaining = parts.slice(0, -1)

  // 从右向左提取修饰符
  let messageFormat: NotificationMessageFormat | null = null
  let botModifier: string | null = null

  // 检查最后一部分是否是消息格式
  if (remaining.length > 1 && MESSAGE_FORMATS.includes(remaining[remaining.length - 1] as (typeof MESSAGE_FORMATS)[number])) {
    messageFormat = remaining.pop()! as NotificationMessageFormat
  }

  // 检查当前最后一部分是否是机器人修饰符
  // 机器人修饰符：预定义 bot 类型，或自定义 id（不在已知修饰符中）
  if (remaining.length > 1) {
    const lastPart = remaining[remaining.length - 1]
    if (SUPPORTED_BOT_TYPES.includes(lastPart as (typeof SUPPORTED_BOT_TYPES)[number])) {
      // 预定义 bot 类型
      botModifier = remaining.pop()!
    } else if (!isEventPart(lastPart, remaining.slice(0, -1))) {
      // 可能是自定义 bot id —— 但如果它看起来像是事件的一部分则不提取
      // 简单策略：如果不是已知的消息格式或事件关键字，视为 bot id
      // 但这里需要小心，可能会误判。使用保守策略：仅当已知是 bot id 时提取
      // 实际使用中，bot id 的解析依赖于上下文（有哪些配置的机器人）
    }
  }

  // 剩余部分构成事件前缀
  const eventPrefix = remaining.join('.')

  if (!eventPrefix) return null

  return {
    filename,
    engine: engine as TemplateEngineType,
    messageFormat,
    botModifier,
    eventPrefix,
  }
}

/**
 * 判断一个字符串部分是否看起来像事件路由的一部分
 *
 * 用于区分 bot modifier 和事件路由部分。
 * 简单策略：如果它不在预定义修饰符集合中，默认认为是事件部分。
 */
function isEventPart(_part: string, _precedingParts: string[]): boolean {
  // 保守策略：不主动从文件名中剥离未知的 bot id
  // bot id 的匹配通过 router.ts 的 generateCandidateNames 完成
  return true
}

/**
 * 从文件名列表中查找最高优先级的匹配
 *
 * 使用预生成的候选名列表（由 router.ts 生成），
 * 在可用文件名集合中找到第一个匹配。
 *
 * @param candidates - 候选文件名（按优先级排序）
 * @param availableFiles - 目录中实际存在的文件名集合
 * @returns 匹配的文件名和解析后的元数据，或 null
 */
export function resolveTemplate(
  candidates: string[],
  availableFiles: Set<string>,
): { filename: string; metadata: TemplateMetadata } | null {
  for (const name of candidates) {
    if (availableFiles.has(name)) {
      const metadata = parseTemplateFilename(name)
      if (metadata) {
        return { filename: name, metadata }
      }
    }
  }
  return null
}

/**
 * 从别名前缀还原 object_kind
 *
 * 最长前缀匹配策略。
 * 如 `pipeline.job.build.failed` → object_kind = `build`
 */
export function resolveObjectKindFromPrefix(filePrefix: string): string {
  // 按前缀长度从长到短排序
  const sortedPrefixes = Object.keys(REVERSE_ALIAS_MAP).sort((a, b) => b.length - a.length)

  for (const prefix of sortedPrefixes) {
    if (filePrefix === prefix || filePrefix.startsWith(prefix + '.')) {
      return REVERSE_ALIAS_MAP[prefix]
    }
  }

  // 无别名映射，第一个点之前的部分就是 object_kind
  const dotIndex = filePrefix.indexOf('.')
  return dotIndex > 0 ? filePrefix.substring(0, dotIndex) : filePrefix
}
