/**
 * 事件路由映射表
 *
 * 包含子类型字段映射、状态/动作字段映射、别名映射和值转换器。
 * 设计原则：所有已知事件通过映射表精准提取，未知事件通过回退链兼容。
 */

// ============================================================
// 子类型字段映射表
// key = object_kind, value = payload 中子类型的字段路径
// ============================================================
export const SUB_TYPE_FIELD_MAP: Record<string, string> = {
  build: 'build_name',
  note: 'object_attributes.noteable_type',
  confidential_note: 'object_attributes.noteable_type',
  emoji: 'object_attributes.awardable_type',
}

// ============================================================
// 状态/动作字段映射表
// key = object_kind, value = payload 中状态/动作的字段路径
// ============================================================
export const ACTION_FIELD_MAP: Record<string, string> = {
  pipeline: 'object_attributes.status',
  build: 'build_status',
  merge_request: 'object_attributes.action',
  issue: 'object_attributes.action',
  confidential_issue: 'object_attributes.action',
  note: 'object_attributes.action',
  confidential_note: 'object_attributes.action',
  wiki_page: 'object_attributes.action',
  deployment: 'status',
  release: 'action',
  feature_flag: 'object_attributes.active',
  emoji: 'object_attributes.action',
  member: 'event_name',
  resource_access_token: 'object_attributes.action',
}

// ============================================================
// 未知事件的状态/动作回退链
// 依次尝试这些字段路径，取第一个存在的值
// ============================================================
export const ACTION_FALLBACK_CHAIN: string[] = [
  'object_attributes.action',
  'object_attributes.status',
  'status',
  'action',
]

// ============================================================
// 别名映射表
// key = object_kind 值, value = 文件名前缀别名
// ============================================================
export const ALIAS_MAP: Record<string, string> = {
  build: 'pipeline.job',
}

// ============================================================
// 值转换器
// key = object_kind, value = 转换函数
// ============================================================
export const VALUE_TRANSFORMERS: Record<string, (value: unknown) => string | undefined> = {
  feature_flag: (value: unknown): string | undefined => {
    if (value === true || value === 'true') return 'activated'
    if (value === false || value === 'false') return 'deactivated'
    return undefined
  },
}

// ============================================================
// 预定义的消息格式列表
// ============================================================
export const MESSAGE_FORMATS = ['text', 'markdown', 'news', 'json'] as const

// ============================================================
// 预定义的模板引擎列表
// ============================================================
export const TEMPLATE_ENGINES = ['j2', 'js'] as const
