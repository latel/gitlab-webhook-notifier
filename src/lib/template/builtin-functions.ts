/**
 * 内置模板函数
 *
 * 提供给模板引擎使用的通用工具函数。
 * 在 Nunjucks 中作为过滤器/全局函数注入，在 JS 沙箱中作为上下文变量。
 */

/** 内置函数参数元数据 */
export interface BuiltinParamMeta {
  name: string
  type: string
  description: string
  optional?: boolean
  default?: string
}

/** 内置函数示例元数据 */
export interface BuiltinExampleMeta {
  code: string
  output: string
}

/** 内置函数元数据 */
export interface BuiltinFunctionMeta {
  name: string
  description: string
  params: BuiltinParamMeta[]
  returns: string
  examples: BuiltinExampleMeta[]
}

/**
 * 格式化持续时间（秒 → 人类可读）
 *
 * @example duration_format(125) => "2m 5s"
 * @example duration_format(3661) => "1h 1m 1s"
 */
export function duration_format(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || isNaN(seconds)) return ''

  const s = Math.floor(Math.abs(seconds))
  if (s === 0) return '0s'

  const hours = Math.floor(s / 3600)
  const minutes = Math.floor((s % 3600) / 60)
  const secs = s % 60

  const parts: string[] = []
  if (hours > 0) parts.push(`${hours}h`)
  if (minutes > 0) parts.push(`${minutes}m`)
  if (secs > 0 || parts.length === 0) parts.push(`${secs}s`)

  return parts.join(' ')
}

/**
 * 格式化日期时间
 *
 * @example date_format('2026-03-14T10:30:00Z', 'YYYY-MM-DD') => "2026-03-14"
 * @example date_format('2026-03-14T10:30:00Z') => "2026-03-14 10:30:00"
 */
export function date_format(
  dateStr: string | null | undefined,
  format: string = 'YYYY-MM-DD HH:mm:ss',
): string {
  if (!dateStr) return ''

  const date = new Date(dateStr)
  if (isNaN(date.getTime())) return String(dateStr)

  // 简单的格式化替换
  const pad = (n: number) => String(n).padStart(2, '0')

  return format
    .replace('YYYY', String(date.getFullYear()))
    .replace('MM', pad(date.getMonth() + 1))
    .replace('DD', pad(date.getDate()))
    .replace('HH', pad(date.getHours()))
    .replace('mm', pad(date.getMinutes()))
    .replace('ss', pad(date.getSeconds()))
}

/**
 * 截断字符串
 *
 * @example truncate('Hello World', 5) => "Hello..."
 */
export function truncate(
  str: string | null | undefined,
  length: number = 100,
  suffix: string = '...',
): string {
  if (!str) return ''
  if (str.length <= length) return str
  return str.substring(0, length) + suffix
}

/**
 * URL 编码
 */
export function url_encode(str: string | null | undefined): string {
  if (!str) return ''
  return encodeURIComponent(str)
}

/**
 * 去除字符串中的换行符
 *
 * 将所有换行符（\n、\r、\r\n）替换为指定字符，并合并连续空白。
 *
 * @example strip_newlines('feat: add\n\ndetail') => "feat: add detail"
 * @example strip_newlines('a\nb\nc', ' | ') => "a | b | c"
 */
export function strip_newlines(
  str: string | null | undefined,
  replacement: string = ' ',
): string {
  if (!str) return ''
  return str
    .replace(/\r\n|\r|\n/g, replacement)
    .replace(/\s{2,}/g, ' ')
    .trim()
}

/**
 * 提取字符串的第一行
 *
 * 返回第一个换行符之前的内容，trim 首尾空白。
 *
 * @example first_line('feat: add\n\ndetail') => "feat: add"
 * @example first_line('single line') => "single line"
 */
export function first_line(str: string | null | undefined): string {
  if (!str) return ''
  const idx = str.search(/\r\n|\r|\n/)
  const line = idx === -1 ? str : str.substring(0, idx)
  return line.trim()
}

/**
 * JSON 序列化
 *
 * @example json_dumps({ a: 1 }) => '{"a":1}'
 * @example json_dumps({ a: 1 }, 2) => '{\n  "a": 1\n}')
 */
export function json_dumps(
  obj: unknown,
  indent?: number,
): string {
  try {
    return JSON.stringify(obj, null, indent)
  } catch {
    return String(obj)
  }
}

/**
 * 获取所有内置函数的映射
 */
export function getBuiltinFunctions(): Record<string, Function> {
  return {
    duration_format,
    date_format,
    truncate,
    url_encode,
    json_dumps,
    strip_newlines,
    first_line,
  }
}

/**
 * 获取所有内置函数的结构化元数据
 */
export function getBuiltinFunctionsMeta(): BuiltinFunctionMeta[] {
  return [
    {
      name: 'duration_format',
      description: '将秒数格式化为人类可读的持续时间字符串。',
      params: [
        {
          name: 'seconds',
          type: 'number | null | undefined',
          description: '持续时间秒数，支持 null/undefined（返回空字符串）',
        },
      ],
      returns: '格式化后的时间字符串，如 "2m 5s"、"1h 1m 1s"',
      examples: [
        { code: 'duration_format(125)', output: '2m 5s' },
        { code: 'duration_format(3661)', output: '1h 1m 1s' },
        { code: 'duration_format(0)', output: '0s' },
        { code: 'duration_format(null)', output: '' },
      ],
    },
    {
      name: 'date_format',
      description: '将日期字符串格式化为指定格式。支持 YYYY、MM、DD、HH、mm、ss 占位符。',
      params: [
        {
          name: 'dateStr',
          type: 'string | null | undefined',
          description: 'ISO 8601 格式的日期字符串',
        },
        {
          name: 'format',
          type: 'string',
          description: '输出格式模板',
          optional: true,
          default: 'YYYY-MM-DD HH:mm:ss',
        },
      ],
      returns: '格式化后的日期字符串',
      examples: [
        { code: "date_format('2026-03-14T10:30:00Z', 'YYYY-MM-DD')", output: '2026-03-14' },
        { code: "date_format('2026-03-14T10:30:00Z')", output: '2026-03-14 18:30:00' },
      ],
    },
    {
      name: 'truncate',
      description: '截断字符串到指定长度，超出部分以后缀替代。',
      params: [
        {
          name: 'str',
          type: 'string | null | undefined',
          description: '输入字符串',
        },
        {
          name: 'length',
          type: 'number',
          description: '最大字符数',
          optional: true,
          default: '100',
        },
        {
          name: 'suffix',
          type: 'string',
          description: '截断后缀',
          optional: true,
          default: '...',
        },
      ],
      returns: '截断后的字符串',
      examples: [
        { code: "truncate('Hello World', 5)", output: 'Hello...' },
        { code: "truncate('Hello World', 8, '…')", output: 'Hello Wo…' },
        { code: "truncate('Hi', 10)", output: 'Hi' },
      ],
    },
    {
      name: 'url_encode',
      description: '对字符串进行 URL 编码（encodeURIComponent）。',
      params: [
        {
          name: 'str',
          type: 'string | null | undefined',
          description: '需要编码的字符串',
        },
      ],
      returns: 'URL 编码后的字符串',
      examples: [
        { code: "url_encode('hello world')", output: 'hello%20world' },
        { code: "url_encode('a=1&b=2')", output: 'a%3D1%26b%3D2' },
      ],
    },
    {
      name: 'json_dumps',
      description: '将对象序列化为 JSON 字符串。',
      params: [
        {
          name: 'obj',
          type: 'unknown',
          description: '要序列化的对象',
        },
        {
          name: 'indent',
          type: 'number',
          description: '缩进空格数，不传则输出紧凑格式',
          optional: true,
        },
      ],
      returns: 'JSON 字符串',
      examples: [
        { code: 'json_dumps({ a: 1 })', output: '{"a":1}' },
        { code: 'json_dumps({ a: 1 }, 2)', output: '{\n  "a": 1\n}' },
      ],
    },
    {
      name: 'strip_newlines',
      description: '将字符串中的所有换行符替换为指定字符，并合并连续空白。适用于压缩多行 commit message 为单行。',
      params: [
        {
          name: 'str',
          type: 'string | null | undefined',
          description: '输入字符串',
        },
        {
          name: 'replacement',
          type: 'string',
          description: '换行符的替换字符',
          optional: true,
          default: "' '",
        },
      ],
      returns: '处理后的单行字符串',
      examples: [
        { code: "strip_newlines('feat: add\\n\\ndetail')", output: 'feat: add detail' },
        { code: "strip_newlines('a\\nb\\nc', ' | ')", output: 'a | b | c' },
      ],
    },
    {
      name: 'first_line',
      description: '提取字符串的第一行（第一个换行符之前的内容）。适用于获取 commit message 的 subject 行。',
      params: [
        {
          name: 'str',
          type: 'string | null | undefined',
          description: '输入字符串',
        },
      ],
      returns: '第一行内容，已 trim',
      examples: [
        { code: "first_line('feat: add\\n\\nDetailed desc')", output: 'feat: add' },
        { code: "first_line('single line')", output: 'single line' },
      ],
    },
  ]
}
