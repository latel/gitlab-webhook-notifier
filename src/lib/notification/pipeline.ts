import { createLogger } from '@/lib/logger'
import type {
  WebhookEventEnvelope,
  WebhookRawPayload,
} from '@/lib/webhook/types'
import type { BotConfig, ProjectConfig, MessageFormat } from '@/lib/config/types'
import { generateCandidateNames, matchTemplate } from '@/lib/webhook/router'
import { templateCache } from './cache'
import { parseTemplateFilename } from '@/lib/template/file-resolver'
import { getNunjucksEngine } from '@/lib/template/nunjucks-engine'
import { getJsEngine } from '@/lib/template/js-engine'
import { createBot } from '@/lib/bot'
import { stats } from '@/lib/stats'
import type { TemplateEngineType } from './types'

const logger = createLogger('notification-pipeline')

/**
 * 处理 Webhook 事件的完整通知流程
 *
 * 流程：
 * 1. 记录统计
 * 2. 加载项目模板（含缓存）
 * 3. 对每个机器人：生成候选文件名 → 匹配模板 → 渲染 → 发送
 */
export async function processWebhookEvent(
  envelope: WebhookEventEnvelope,
  rawPayload: WebhookRawPayload,
  projectKey: string,
  projectConfig: ProjectConfig,
): Promise<void> {
  stats.recordEventReceived(projectKey)

  logger.info('Processing webhook event', {
    objectKind: envelope.object_kind,
    subType: envelope.sub_type,
    action: envelope.action_or_status,
    project: projectKey,
    botCount: projectConfig.bots.length,
  })

  try {
    // 确定分支（对于 push/tag_push 等事件有 ref）
    const branch = extractBranch(envelope.ref) || 'main'

    // 加载项目模板（缓存命中时后台刷新）
    const templates = await templateCache.getTemplates(
      projectConfig,
      projectKey,
      branch,
    )

    if (templates.size === 0) {
      logger.warn('No templates found for project', { project: projectKey, branch })
      stats.recordNoTemplate()
      stats.recordEventProcessed(projectKey)
      return
    }

    const availableFiles = new Set(templates.keys())

    // 构建模板渲染上下文
    const context = buildTemplateContext(envelope, rawPayload, projectKey)

    // 向每个机器人投递消息
    let anyMatched = false
    const sendPromises: Promise<void>[] = []

    for (const botConfig of projectConfig.bots) {
      const promise = sendToBotWithTemplate(
        envelope,
        botConfig,
        availableFiles,
        templates,
        context,
      )
      sendPromises.push(promise)
    }

    const results = await Promise.allSettled(sendPromises)

    // 检查是否有任何机器人匹配到了模板
    for (const result of results) {
      if (result.status === 'fulfilled') {
        anyMatched = true
      }
    }

    if (!anyMatched) {
      logger.debug('No matching template found for any bot', {
        objectKind: envelope.object_kind,
        subType: envelope.sub_type,
        action: envelope.action_or_status,
      })
      stats.recordNoTemplate()
    }

    stats.recordEventProcessed(projectKey)
  } catch (err) {
    logger.error('Failed to process webhook event', {
      project: projectKey,
      error: String(err),
    })
    stats.recordEventFailed(projectKey)
  }
}

/**
 * 向单个机器人发送匹配的模板渲染结果
 */
async function sendToBotWithTemplate(
  envelope: WebhookEventEnvelope,
  botConfig: BotConfig,
  availableFiles: Set<string>,
  templates: Map<string, string>,
  context: Record<string, unknown>,
): Promise<void> {
  // 生成候选文件名
  const candidates = generateCandidateNames(envelope, botConfig)
  const matched = matchTemplate(candidates, availableFiles)

  if (!matched) {
    logger.debug('No template matched for bot', {
      bot: botConfig.id || botConfig.name,
      objectKind: envelope.object_kind,
    })
    return
  }

  // 解析文件名元数据
  const metadata = parseTemplateFilename(matched)
  if (!metadata) {
    logger.warn('Failed to parse matched template filename', {
      filename: matched,
    })
    return
  }

  // 获取模板内容
  const templateContent = templates.get(matched)
  if (!templateContent) {
    logger.warn('Template content not found', { filename: matched })
    return
  }

  // 渲染模板
  const rendered = renderTemplate(
    templateContent,
    metadata.engine,
    context,
  )

  if (rendered === null) {
    logger.warn('Template render returned null', { filename: matched })
    return
  }

  // 确定消息格式
  const format: MessageFormat = metadata.messageFormat || 'text'

  // 创建机器人实例并发送
  try {
    const bot = createBot(botConfig)
    const result = await bot.send(rendered, format)

    if (result.success) {
      stats.recordMessageSuccess()
      logger.info('Message sent successfully', {
        bot: botConfig.id || botConfig.name,
        template: matched,
        format,
      })
    } else {
      stats.recordMessageFailed()
      logger.error('Message send failed', {
        bot: botConfig.id || botConfig.name,
        template: matched,
        error: result.error,
      })
    }
  } catch (err) {
    stats.recordMessageFailed()
    logger.error('Failed to send message via bot', {
      bot: botConfig.id || botConfig.name,
      error: String(err),
    })
  }
}

/**
 * 渲染模板
 */
function renderTemplate(
  content: string,
  engine: TemplateEngineType,
  context: Record<string, unknown>,
): string | null {
  try {
    switch (engine) {
      case 'j2':
        return getNunjucksEngine().render(content, context)
      case 'js':
        return getJsEngine().render(content, context)
      default:
        logger.warn(`Unknown template engine: ${engine}`)
        return null
    }
  } catch (err) {
    logger.error('Template render error', {
      engine,
      error: String(err),
    })
    return null
  }
}

/**
 * 构建模板渲染上下文
 *
 * 包含事件信封字段和原始 payload。
 */
function buildTemplateContext(
  envelope: WebhookEventEnvelope,
  rawPayload: WebhookRawPayload,
  projectKey: string,
): Record<string, unknown> {
  return {
    // 事件信封字段（展平到顶层以方便模板引用）
    object_kind: envelope.object_kind,
    sub_type: envelope.sub_type || '',
    action_or_status: envelope.action_or_status || '',
    project: envelope.project || {},
    ref: envelope.ref || '',
    user: envelope.user || {},
    timestamp: envelope.timestamp || '',
    // 项目配置 key
    project_key: projectKey,
    // 原始 payload（以 raw 命名空间访问）
    raw: rawPayload,
    // 原始 payload 也展平（以 payload 命名空间访问，兼容更直观的引用方式）
    ...rawPayload,
  }
}

/**
 * 从 ref 中提取分支名
 *
 * @example extractBranch('refs/heads/main') => 'main'
 * @example extractBranch('refs/tags/v1.0') => 'v1.0'
 */
function extractBranch(ref?: string): string | null {
  if (!ref) return null
  const match = ref.match(/^refs\/(heads|tags)\/(.+)$/)
  return match ? match[2] : ref
}
