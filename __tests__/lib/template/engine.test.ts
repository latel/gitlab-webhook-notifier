import { describe, it, expect } from 'vitest'
import { NunjucksEngine, getNunjucksEngine } from '@/lib/template/nunjucks-engine'
import { JsEngine, getJsEngine } from '@/lib/template/js-engine'
import { TemplateRenderError } from '@/lib/template/engine'
import {
  duration_format,
  date_format,
  truncate,
  url_encode,
  json_dumps,
  strip_newlines,
  first_line,
} from '@/lib/template/builtin-functions'

// ────────────────── 内置函数 ──────────────────

describe('builtin-functions', () => {
  describe('duration_format', () => {
    it('应格式化秒数为人类可读时间', () => {
      expect(duration_format(0)).toBe('0s')
      expect(duration_format(45)).toBe('45s')
      expect(duration_format(60)).toBe('1m')
      expect(duration_format(125)).toBe('2m 5s')
      expect(duration_format(3661)).toBe('1h 1m 1s')
      expect(duration_format(86400)).toBe('24h')
    })

    it('应处理无效输入', () => {
      // NaN/null/undefined 返回空字符串
      expect(duration_format(NaN)).toBe('')
      expect(duration_format(null)).toBe('')
      expect(duration_format(undefined)).toBe('')
      // 负数取绝对值
      expect(duration_format(-1)).toBe('1s')
    })
  })

  describe('date_format', () => {
    it('应格式化日期字符串', () => {
      const result = date_format('2024-01-15T10:30:00Z')
      // 默认 ISO 格式
      expect(result).toContain('2024')
    })

    it('应使用自定义格式', () => {
      const result = date_format('2024-01-15T10:30:00Z', 'YYYY-MM-DD')
      expect(result).toBe('2024-01-15')
    })

    it('应处理无效日期', () => {
      // 无效日期返回原字符串
      const result = date_format('invalid-date')
      expect(result).toBe('invalid-date')
    })
  })

  describe('truncate', () => {
    it('应截断超长字符串', () => {
      // length 是截取的字符数（不含后缀）
      expect(truncate('hello world', 5)).toBe('hello...')
      expect(truncate('hello world', 8)).toBe('hello wo...')
    })

    it('不应截断短于限制的字符串', () => {
      expect(truncate('hello', 10)).toBe('hello')
    })

    it('应支持自定义后缀', () => {
      expect(truncate('hello world', 7, '…')).toBe('hello w…')
    })
  })

  describe('url_encode', () => {
    it('应编码 URL 特殊字符', () => {
      expect(url_encode('hello world')).toBe('hello%20world')
      expect(url_encode('a=1&b=2')).toBe('a%3D1%26b%3D2')
    })
  })

  describe('json_dumps', () => {
    it('应序列化对象为 JSON', () => {
      expect(json_dumps({ a: 1 })).toBe('{"a":1}')
    })

    it('应支持缩进', () => {
      const result = json_dumps({ a: 1 }, 2)
      expect(result).toBe('{\n  "a": 1\n}')
    })
  })

  describe('strip_newlines', () => {
    it('应替换换行符为空格', () => {
      expect(strip_newlines('feat: add feature\n\nDetailed description')).toBe('feat: add feature Detailed description')
    })

    it('应支持自定义替换字符', () => {
      expect(strip_newlines('line1\nline2\nline3', ' | ')).toBe('line1 | line2 | line3')
    })

    it('应处理 null/undefined', () => {
      expect(strip_newlines(null)).toBe('')
      expect(strip_newlines(undefined)).toBe('')
    })

    it('应处理 Windows 换行符', () => {
      expect(strip_newlines('line1\r\nline2\rline3')).toBe('line1 line2 line3')
    })

    it('应合并连续空白', () => {
      expect(strip_newlines('a\n\n\nb')).toBe('a b')
    })
  })

  describe('first_line', () => {
    it('应提取第一行', () => {
      expect(first_line('feat: add feature\n\nDetailed description')).toBe('feat: add feature')
    })

    it('无换行符时返回原字符串', () => {
      expect(first_line('single line')).toBe('single line')
    })

    it('应处理 null/undefined', () => {
      expect(first_line(null)).toBe('')
      expect(first_line(undefined)).toBe('')
    })

    it('空行开头时返回空字符串', () => {
      expect(first_line('\nactual content')).toBe('')
    })

    it('应处理 Windows 换行符', () => {
      expect(first_line('first\r\nsecond')).toBe('first')
    })
  })
})

// ────────────────── Nunjucks 引擎 ──────────────────

describe('NunjucksEngine', () => {
  const engine = getNunjucksEngine()

  it('应为单例', () => {
    expect(getNunjucksEngine()).toBe(engine)
  })

  it('应渲染简单模板', () => {
    const result = engine.render('Hello {{ name }}!', { name: 'World' })
    expect(result).toBe('Hello World!')
  })

  it('应支持条件语句', () => {
    const template = '{% if success %}OK{% else %}FAIL{% endif %}'
    expect(engine.render(template, { success: true })).toBe('OK')
    expect(engine.render(template, { success: false })).toBe('FAIL')
  })

  it('应支持循环', () => {
    const template = '{% for item in items %}{{ item }},{% endfor %}'
    const result = engine.render(template, { items: ['a', 'b', 'c'] })
    expect(result).toBe('a,b,c,')
  })

  it('应支持过滤器形式使用内置函数', () => {
    const template = '{{ seconds | duration_format }}'
    const result = engine.render(template, { seconds: 125 })
    expect(result).toBe('2m 5s')
  })

  it('应支持全局函数形式使用内置函数', () => {
    const template = '{{ duration_format(seconds) }}'
    const result = engine.render(template, { seconds: 3661 })
    expect(result).toBe('1h 1m 1s')
  })

  it('应支持 truncate 过滤器', () => {
    const template = '{{ msg | truncate(8) }}'
    const result = engine.render(template, { msg: 'hello world foo' })
    expect(result).toBe('hello wo...')
  })

  it('应支持 json_dumps 过滤器', () => {
    const template = '{{ data | json_dumps }}'
    const result = engine.render(template, { data: { a: 1 } })
    expect(result).toBe('{"a":1}')
  })

  it('未定义变量应渲染为空', () => {
    const result = engine.render('Hello {{ missing }}!', {})
    expect(result).toBe('Hello !')
  })

  it('模板语法错误应抛出 TemplateRenderError', () => {
    expect(() => engine.render('{% if %}', {})).toThrow(TemplateRenderError)
  })

  it('应支持 trimBlocks 和 lstripBlocks', () => {
    const template = '{% if true %}\nHello\n{% endif %}'
    const result = engine.render(template, {})
    expect(result).toBe('Hello\n')
  })
})

// ────────────────── JS 沙箱引擎 ──────────────────

describe('JsEngine', () => {
  const engine = getJsEngine()

  it('应为单例', () => {
    expect(getJsEngine()).toBe(engine)
  })

  it('应执行简单 JS 模板并返回字符串', () => {
    const template = 'return `Hello ${name}!`'
    const result = engine.render(template, { name: 'World' })
    expect(result).toBe('Hello World!')
  })

  it('应支持条件逻辑', () => {
    const template = `
      if (success) {
        return 'OK'
      } else {
        return 'FAIL'
      }
    `
    expect(engine.render(template, { success: true })).toBe('OK')
    expect(engine.render(template, { success: false })).toBe('FAIL')
  })

  it('应支持返回对象（JSON 透传）', () => {
    const template = `
      return { msgtype: 'text', text: { content: name } }
    `
    const result = engine.render(template, { name: 'test' })
    const parsed = JSON.parse(result)
    expect(parsed.msgtype).toBe('text')
    expect(parsed.text.content).toBe('test')
  })

  it('应提供内置函数', () => {
    const template = 'return duration_format(125)'
    const result = engine.render(template, {})
    expect(result).toBe('2m 5s')
  })

  it('null/undefined 返回空字符串', () => {
    expect(engine.render('return null', {})).toBe('')
    expect(engine.render('return undefined', {})).toBe('')
  })

  it('数字返回 String 化结果', () => {
    expect(engine.render('return 42', {})).toBe('42')
  })

  it('语法错误应抛出 TemplateRenderError', () => {
    expect(() => engine.render('invalid{{{', {})).toThrow(TemplateRenderError)
  })

  it('应支持数组操作', () => {
    const template = `
      const names = items.map(i => i.toUpperCase())
      return names.join(', ')
    `
    const result = engine.render(template, { items: ['a', 'b', 'c'] })
    expect(result).toBe('A, B, C')
  })

  it('应支持 JSON 操作', () => {
    const template = `
      const obj = JSON.parse('{"key":"value"}')
      return obj.key
    `
    const result = engine.render(template, {})
    expect(result).toBe('value')
  })

  it('不应泄露宿主环境', () => {
    // process、require 等不应可用
    expect(() => engine.render('return typeof process', {})).not.toThrow()
    const result = engine.render('return typeof process', {})
    expect(result).toBe('undefined')
  })
})
