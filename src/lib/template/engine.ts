/**
 * 模板引擎统一接口
 *
 * 所有模板引擎（Nunjucks、JS 沙箱）实现此接口。
 */
export interface TemplateEngine {
  /** 引擎名称标识 */
  readonly name: string

  /**
   * 渲染模板
   *
   * @param template - 模板字符串内容
   * @param context - 模板上下文数据
   * @returns 渲染后的字符串
   * @throws {TemplateRenderError} 渲染失败时
   */
  render(template: string, context: Record<string, unknown>): string | Promise<string>
}

/**
 * 模板渲染错误
 */
export class TemplateRenderError extends Error {
  public readonly engine: string
  public readonly cause?: Error

  constructor(engine: string, message: string, cause?: Error) {
    super(`Template render error (${engine}): ${message}`)
    this.name = 'TemplateRenderError'
    this.engine = engine
    this.cause = cause
  }
}
