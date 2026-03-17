import nunjucks from 'nunjucks'
import { getBuiltinFunctions } from './builtin-functions'
import { TemplateRenderError } from './engine'
import type { TemplateEngine } from './engine'

/**
 * Nunjucks 模板引擎
 *
 * 使用 Nunjucks（Jinja2 兼容）渲染模板。
 * 注入内置函数作为全局函数和过滤器。
 */
export class NunjucksEngine implements TemplateEngine {
  readonly name = 'nunjucks'
  private env: nunjucks.Environment

  constructor() {
    // 不使用文件系统加载器，模板内容由字符串传入
    this.env = new nunjucks.Environment(null, {
      autoescape: false,
      throwOnUndefined: false,
      trimBlocks: true,
      lstripBlocks: true,
    })

    // 注入内置函数为 Nunjucks 全局函数和过滤器
    const builtins = getBuiltinFunctions()
    for (const [name, fn] of Object.entries(builtins)) {
      this.env.addGlobal(name, fn)
      this.env.addFilter(name, fn as (...args: unknown[]) => unknown)
    }
  }

  /**
   * 渲染 Nunjucks/Jinja2 模板
   */
  render(template: string, context: Record<string, unknown>): string {
    try {
      return this.env.renderString(template, context)
    } catch (err) {
      const error = err as Error
      throw new TemplateRenderError(this.name, error.message, error)
    }
  }
}

/** 全局单例 */
let instance: NunjucksEngine | null = null

export function getNunjucksEngine(): NunjucksEngine {
  if (!instance) {
    instance = new NunjucksEngine()
  }
  return instance
}
