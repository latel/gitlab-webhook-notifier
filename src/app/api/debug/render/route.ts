import { NextRequest, NextResponse } from 'next/server'
import { getNunjucksEngine } from '@/lib/template/nunjucks-engine'
import { getJsEngine } from '@/lib/template/js-engine'
import { normalizeWebhookPayload } from '@/lib/webhook/version-adapter'
import { parseWebhookEvent } from '@/lib/webhook/parser'
import type { TemplateEngineType } from '@/lib/notification/types'

/**
 * 调试器渲染 API
 *
 * POST /api/debug/render
 * Body: { template, webhookData, engine, gitlabVersion? }
 * Response: { result } 或 { error }
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const {
      template,
      webhookData,
      engine = 'j2',
      gitlabVersion,
    } = body as {
      template: string
      webhookData: Record<string, unknown>
      engine: TemplateEngineType
      gitlabVersion?: string
    }

    if (!template) {
      return NextResponse.json(
        { error: 'template is required' },
        { status: 400 },
      )
    }

    if (!webhookData || typeof webhookData !== 'object') {
      return NextResponse.json(
        { error: 'webhookData must be a JSON object' },
        { status: 400 },
      )
    }

    // 通过 version-adapter 归一化 webhook 数据
    const { normalized } = normalizeWebhookPayload(webhookData, gitlabVersion || null)

    // 解析事件信封
    const envelope = parseWebhookEvent(normalized)

    // 构建模板上下文
    const context: Record<string, unknown> = {
      object_kind: envelope.object_kind,
      sub_type: envelope.sub_type || '',
      action_or_status: envelope.action_or_status || '',
      project: envelope.project || {},
      ref: envelope.ref || '',
      user: envelope.user || {},
      timestamp: envelope.timestamp || '',
      raw: normalized,
      ...normalized,
    }

    // 渲染模板
    let result: string
    if (engine === 'js') {
      result = getJsEngine().render(template, context)
    } else {
      result = getNunjucksEngine().render(template, context)
    }

    return NextResponse.json({
      result,
      envelope: {
        object_kind: envelope.object_kind,
        sub_type: envelope.sub_type,
        action_or_status: envelope.action_or_status,
      },
    })
  } catch (err) {
    const error = err as Error
    return NextResponse.json(
      {
        error: error.message,
        stack: process.env.NODE_ENV === 'development' ? error.stack : undefined,
      },
      { status: 400 },
    )
  }
}
