import { createLogger } from '@/lib/logger'
import {
  SUB_TYPE_FIELD_MAP,
  ACTION_FIELD_MAP,
  ACTION_FALLBACK_CHAIN,
  VALUE_TRANSFORMERS,
  ALIAS_MAP,
} from './event-maps'
import type { WebhookEventEnvelope, WebhookRawPayload } from './types'

const logger = createLogger('webhook-parser')

/**
 * 从 Webhook 原始数据中解析通用事件信封
 *
 * 提取 object_kind、子类型、状态/动作、项目信息、分支等通用字段。
 * 子类型和状态值统一做 lowercase + CamelCase → snake_case 转换。
 */
export function parseWebhookEvent(payload: WebhookRawPayload): WebhookEventEnvelope {
  const objectKind = String(payload.object_kind || '')

  if (!objectKind) {
    logger.warn('Webhook payload missing object_kind field')
    return { object_kind: '' }
  }

  // 提取子类型
  const subType = extractSubType(objectKind, payload)

  // 提取状态/动作
  const actionOrStatus = extractAction(objectKind, payload)

  // 提取项目信息
  const project = extractProject(payload)

  // 提取分支引用
  const ref = extractRef(payload)

  // 提取用户
  const user = extractUser(payload)

  // 提取时间戳
  const timestamp = extractTimestamp(payload)

  const envelope: WebhookEventEnvelope = {
    object_kind: objectKind,
    ...(subType ? { sub_type: subType } : {}),
    ...(actionOrStatus ? { action_or_status: actionOrStatus } : {}),
    ...(project ? { project } : {}),
    ...(ref ? { ref } : {}),
    ...(user ? { user } : {}),
    ...(timestamp ? { timestamp } : {}),
  }

  logger.debug('Parsed webhook event envelope', {
    object_kind: objectKind,
    sub_type: subType,
    action_or_status: actionOrStatus,
    project: project?.path_with_namespace,
  })

  return envelope
}

/**
 * 提取子类型
 */
function extractSubType(objectKind: string, payload: WebhookRawPayload): string | undefined {
  const fieldPath = SUB_TYPE_FIELD_MAP[objectKind]
  if (!fieldPath) return undefined

  const value = getNestedValue(payload, fieldPath)
  if (value === undefined || value === null) return undefined

  return toSnakeCase(String(value))
}

/**
 * 提取状态/动作
 */
function extractAction(objectKind: string, payload: WebhookRawPayload): string | undefined {
  // 首先从映射表中查找字段路径
  const fieldPath = ACTION_FIELD_MAP[objectKind]

  if (fieldPath) {
    const rawValue = getNestedValue(payload, fieldPath)

    // 检查是否有值转换器
    const transformer = VALUE_TRANSFORMERS[objectKind]
    if (transformer) {
      return transformer(rawValue)
    }

    if (rawValue !== undefined && rawValue !== null) {
      return toSnakeCase(String(rawValue))
    }
    return undefined
  }

  // 未知事件类型：使用回退链
  for (const fallbackPath of ACTION_FALLBACK_CHAIN) {
    const value = getNestedValue(payload, fallbackPath)
    if (value !== undefined && value !== null) {
      logger.debug('Extracted action via fallback chain', {
        objectKind,
        field: fallbackPath,
        value: String(value),
      })
      return toSnakeCase(String(value))
    }
  }

  return undefined
}

/**
 * 提取项目信息
 */
function extractProject(
  payload: WebhookRawPayload,
): WebhookEventEnvelope['project'] | undefined {
  const project = payload.project as Record<string, unknown> | undefined
  if (!project) return undefined

  return {
    id: Number(project.id),
    name: String(project.name || ''),
    path_with_namespace: String(project.path_with_namespace || ''),
    web_url: String(project.web_url || ''),
  }
}

/**
 * 提取分支引用
 */
function extractRef(payload: WebhookRawPayload): string | undefined {
  // 尝试多个可能的字段
  const ref = payload.ref as string
    || (payload.object_attributes as Record<string, unknown>)?.ref as string
    || (payload.object_attributes as Record<string, unknown>)?.source_branch as string

  if (!ref) return undefined

  // 去除 refs/heads/ 前缀
  return ref.replace(/^refs\/heads\//, '')
}

/**
 * 提取触发用户
 */
function extractUser(
  payload: WebhookRawPayload,
): WebhookEventEnvelope['user'] | undefined {
  const user = payload.user as Record<string, unknown> | undefined
  if (!user) return undefined

  return {
    name: String(user.name || ''),
    username: String(user.username || ''),
    ...(user.email ? { email: String(user.email) } : {}),
    ...(user.avatar_url ? { avatar_url: String(user.avatar_url) } : {}),
  }
}

/**
 * 提取时间戳
 */
function extractTimestamp(payload: WebhookRawPayload): string | undefined {
  const attrs = payload.object_attributes as Record<string, unknown> | undefined
  return (attrs?.created_at || attrs?.updated_at || payload.created_at) as string | undefined
}

/**
 * 根据点分路径获取嵌套值
 *
 * @example getNestedValue({ a: { b: 'c' } }, 'a.b') => 'c'
 */
export function getNestedValue(obj: Record<string, unknown>, path: string): unknown {
  const keys = path.split('.')
  let current: unknown = obj
  for (const key of keys) {
    if (current === null || current === undefined || typeof current !== 'object') {
      return undefined
    }
    current = (current as Record<string, unknown>)[key]
  }
  return current
}

/**
 * CamelCase → snake_case 转换，同时 lowercase
 *
 * @example toSnakeCase('MergeRequest') => 'merge_request'
 * @example toSnakeCase('already_snake') => 'already_snake'
 */
export function toSnakeCase(str: string): string {
  return str
    .replace(/([A-Z])/g, '_$1')
    .replace(/^_/, '') // 移除开头的 _
    .replace(/__+/g, '_') // 合并连续的 _
    .toLowerCase()
}

/**
 * 获取事件的文件名前缀（经别名映射后）
 */
export function getFilePrefix(objectKind: string): string {
  return ALIAS_MAP[objectKind] || objectKind
}
