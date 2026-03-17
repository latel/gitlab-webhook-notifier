import { NextRequest, NextResponse } from 'next/server'
import { createLogger } from '@/lib/logger'
import { getCurrentConfig } from '@/lib/config/watcher'
import { parseWebhookEvent } from '@/lib/webhook/parser'
import { normalizeWebhookPayload } from '@/lib/webhook/version-adapter'
import { processWebhookEvent } from '@/lib/notification/pipeline'
import type { WebhookRawPayload } from '@/lib/webhook/types'

const logger = createLogger('webhook-api')

/**
 * GitLab Webhook 接收端点
 *
 * POST /api/webhook/gitlab
 *
 * 接收 GitLab Webhook 事件，验证 token，解析事件并触发通知流程。
 */
export async function POST(request: NextRequest) {
  // 解析请求体
  let payload: WebhookRawPayload
  try {
    payload = await request.json()
  } catch {
    logger.warn('Failed to parse request body as JSON')
    return NextResponse.json(
      { error: 'Invalid JSON body' },
      { status: 400 },
    )
  }

  // 提取基本事件信息
  const objectKind = String(payload.object_kind || '')
  if (!objectKind) {
    logger.warn('Webhook payload missing object_kind')
    return NextResponse.json(
      { error: 'Missing object_kind field' },
      { status: 400 },
    )
  }

  // 获取当前配置
  const config = getCurrentConfig()
  if (!config) {
    logger.error('No configuration loaded')
    return NextResponse.json(
      { error: 'Service not configured' },
      { status: 503 },
    )
  }

  // 匹配项目配置
  const project = payload.project as Record<string, unknown> | undefined
  const projectPath = project?.path_with_namespace as string | undefined
  const projectId = project?.id as number | undefined

  let projectKey: string | undefined
  let projectConfig = projectPath ? config.projects[projectPath] : undefined
  if (projectConfig) {
    projectKey = projectPath
  }

  // 尝试通过 ID 匹配
  if (!projectConfig && projectId) {
    projectConfig = config.projects[String(projectId)]
    if (projectConfig) {
      projectKey = String(projectId)
    }
  }

  if (!projectConfig) {
    logger.warn('Webhook received for unconfigured project', {
      projectPath,
      projectId,
    })
    return NextResponse.json({ status: 'ignored', reason: 'unknown project' })
  }

  // 验证 X-Gitlab-Token
  const gitlabToken = request.headers.get('X-Gitlab-Token')
  if (projectConfig.token) {
    if (gitlabToken !== projectConfig.token) {
      logger.warn('Webhook token verification failed', {
        project: projectKey,
      })
      return NextResponse.json(
        { error: 'Invalid token' },
        { status: 401 },
      )
    }
  } else {
    logger.info('No webhook secret configured for project, skipping token verification', {
      project: projectKey,
    })
  }

  // GitLab 版本归一化
  const userAgent = request.headers.get('User-Agent')
  const { normalized, version } = normalizeWebhookPayload(payload, userAgent)

  // 解析事件信封
  const envelope = parseWebhookEvent(normalized)

  logger.info('Webhook event received', {
    objectKind: envelope.object_kind,
    subType: envelope.sub_type,
    action: envelope.action_or_status,
    project: projectKey,
    ref: envelope.ref,
    gitlabVersion: version,
  })

  // 异步处理通知流程（不阻塞响应）
  processWebhookEvent(envelope, normalized, projectKey!, projectConfig).catch((err) => {
    logger.error('Failed to process webhook event', {
      error: String(err),
      project: projectKey,
      objectKind: envelope.object_kind,
    })
  })

  return NextResponse.json({ status: 'ok' })
}
