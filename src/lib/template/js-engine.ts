import vm from 'vm'
import { getBuiltinFunctions } from './builtin-functions'
import { TemplateRenderError } from './engine'
import type { TemplateEngine } from './engine'

/** JS 沙箱执行超时（毫秒） */
const EXECUTION_TIMEOUT_MS = 5000

/**
 * JS 沙箱模板引擎
 *
 * 使用 Node.js `vm` 模块在沙箱中执行 JS 模板。
 * 模板接收上下文数据和内置函数作为全局变量，
 * 必须返回字符串（文本/markdown）或对象（JSON 透传）。
 */
export class JsEngine implements TemplateEngine {
  readonly name = 'js-sandbox'

  /**
   * 在沙箱中执行 JS 模板
   *
   * @param template - JS 模板代码
   * @param context - 上下文数据
   * @returns 渲染结果（字符串或 JSON 序列化后的字符串）
   */
  render(template: string, context: Record<string, unknown>): string {
    try {
      // 构建沙箱上下文：包含所有上下文数据和内置函数
      const sandbox: Record<string, unknown> = {
        ...context,
        ...getBuiltinFunctions(),
        // 安全限制：仅暴露 JSON/Math 等安全 API
        JSON,
        Math,
        Date,
        String,
        Number,
        Boolean,
        Array,
        Object,
        parseInt,
        parseFloat,
        isNaN,
        isFinite,
        encodeURIComponent,
        decodeURIComponent,
      }

      const vmContext = vm.createContext(sandbox)

      // 包装成立即执行函数，捕获返回值
      const wrappedCode = `(function() {\n${template}\n})()`
      const script = new vm.Script(wrappedCode, {
        filename: 'template.js',
      })

      const result = script.runInContext(vmContext, {
        timeout: EXECUTION_TIMEOUT_MS,
      })

      // 结果处理
      if (result === undefined || result === null) {
        return ''
      }

      if (typeof result === 'string') {
        return result
      }

      if (typeof result === 'object') {
        // 对象 → JSON 字符串（用于 JSON 透传场景）
        return JSON.stringify(result)
      }

      return String(result)
    } catch (err) {
      const error = err as Error

      if (error.message?.includes('Script execution timed out')) {
        throw new TemplateRenderError(
          this.name,
          `Template execution timed out after ${EXECUTION_TIMEOUT_MS}ms`,
          error,
        )
      }

      throw new TemplateRenderError(this.name, error.message, error)
    }
  }
}

/** 全局单例 */
let instance: JsEngine | null = null

export function getJsEngine(): JsEngine {
  if (!instance) {
    instance = new JsEngine()
  }
  return instance
}
