import { ALIAS_MAP, TEMPLATE_ENGINES } from './event-maps'
import { SUPPORTED_BOT_TYPES } from '@/lib/config/types'
import type { WebhookEventEnvelope } from './types'
import type { BotConfig } from '@/lib/config/types'

/**
 * 获取事件的文件名前缀（经别名映射后）
 */
export function getFilePrefix(objectKind: string): string {
  return ALIAS_MAP[objectKind] || objectKind
}

/**
 * 根据事件信封生成候选文件名列表
 *
 * 按照 D3 设计的 16 步优先级链，从最精确到最宽泛。
 * 每步对两种引擎（j2, js）分别生成候选文件名。
 *
 * 对于指定的 bot（可能有 id 和 type），优先级为：
 * bot_id > bot_type > 无修饰符
 *
 * @param envelope - 事件信封
 * @param bot - 目标机器人配置
 * @param msgFormats - 要搜索的消息格式列表（按优先级排列）
 */
export function generateCandidateNames(
  envelope: WebhookEventEnvelope,
  bot: BotConfig,
  msgFormats: string[] = ['markdown'],
): string[] {
  const prefix = getFilePrefix(envelope.object_kind)
  const subType = envelope.sub_type
  const action = envelope.action_or_status

  // 构建机器人修饰符列表（bot_id > bot_type > 无）
  const botModifiers: (string | null)[] = []
  if (bot.id) {
    botModifiers.push(bot.id) // bot_id 实例级
  }
  if (SUPPORTED_BOT_TYPES.includes(bot.type as (typeof SUPPORTED_BOT_TYPES)[number])) {
    botModifiers.push(bot.type) // bot_type 类型级
  }
  botModifiers.push(null) // 无修饰符

  // 构建消息格式列表（含 null 表示无格式修饰符/纯文本）
  const formats: (string | null)[] = [...msgFormats, null]

  const candidates: string[] = []

  /**
   * 为给定的组合生成候选文件名
   * 每个组合对每种引擎生成一个文件名
   */
  function addCandidates(parts: string[], botMod: string | null, fmt: string | null) {
    const base = parts.join('.')
    for (const engine of TEMPLATE_ENGINES) {
      const nameParts = [base]
      if (botMod) nameParts.push(botMod)
      if (fmt) nameParts.push(fmt)
      nameParts.push(engine)
      candidates.push(nameParts.join('.'))
    }
  }

  // 16 步优先级链
  // 阶段 1: prefix + sub_type + action (全匹配)
  if (subType && action) {
    for (const bm of botModifiers) {
      for (const fmt of formats) {
        addCandidates([prefix, subType, action], bm, fmt)
      }
    }
  }

  // 阶段 2: prefix + sub_type (忽略动作)
  if (subType) {
    for (const bm of botModifiers) {
      for (const fmt of formats) {
        addCandidates([prefix, subType], bm, fmt)
      }
    }
  }

  // 阶段 3: prefix + action (忽略子类型)
  if (action) {
    for (const bm of botModifiers) {
      for (const fmt of formats) {
        addCandidates([prefix, action], bm, fmt)
      }
    }
  }

  // 阶段 4: prefix 仅事件类型（兜底）
  for (const bm of botModifiers) {
    for (const fmt of formats) {
      addCandidates([prefix], bm, fmt)
    }
  }

  return candidates
}

/**
 * 从候选文件名列表中匹配可用的文件
 *
 * @param candidates - 候选文件名列表（按优先级排序）
 * @param availableFiles - 目录中实际存在的文件名集合
 * @returns 第一个匹配的文件名，或 undefined
 */
export function matchTemplate(
  candidates: string[],
  availableFiles: Set<string>,
): string | undefined {
  for (const name of candidates) {
    if (availableFiles.has(name)) {
      return name
    }
  }
  return undefined
}
