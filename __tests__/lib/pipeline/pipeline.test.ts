import { describe, it, expect, vi, beforeEach } from 'vitest'
import { stats } from '@/lib/stats'

// ────────────────── 统计收集器 ──────────────────

describe('StatsCollector', () => {
  beforeEach(() => {
    stats.reset()
  })

  it('应记录事件接收和处理', () => {
    stats.recordEventReceived('group/project')
    stats.recordEventReceived('group/project')
    stats.recordEventProcessed('group/project')

    const snapshot = stats.getSnapshot()
    expect(snapshot.events.received).toBe(2)
    expect(snapshot.events.processed).toBe(1)
    expect(snapshot.byProject['group/project'].received).toBe(2)
    expect(snapshot.byProject['group/project'].processed).toBe(1)
  })

  it('应记录事件处理失败', () => {
    stats.recordEventReceived('group/project')
    stats.recordEventFailed('group/project')

    const snapshot = stats.getSnapshot()
    expect(snapshot.events.failed).toBe(1)
    expect(snapshot.byProject['group/project'].failed).toBe(1)
  })

  it('应记录未匹配模板', () => {
    stats.recordNoTemplate()
    stats.recordNoTemplate()

    const snapshot = stats.getSnapshot()
    expect(snapshot.events.noTemplate).toBe(2)
  })

  it('应记录消息发送统计', () => {
    stats.recordMessageSuccess()
    stats.recordMessageSuccess()
    stats.recordMessageFailed()

    const snapshot = stats.getSnapshot()
    expect(snapshot.messages.sent).toBe(3)
    expect(snapshot.messages.success).toBe(2)
    expect(snapshot.messages.failed).toBe(1)
  })

  it('应提供运行时长', () => {
    const snapshot = stats.getSnapshot()
    expect(snapshot.uptimeSeconds).toBeGreaterThanOrEqual(0)
    expect(snapshot.startedAt).toBeTruthy()
  })

  it('应支持多项目统计', () => {
    stats.recordEventReceived('project-a')
    stats.recordEventReceived('project-b')
    stats.recordEventReceived('project-b')

    const snapshot = stats.getSnapshot()
    expect(snapshot.byProject['project-a'].received).toBe(1)
    expect(snapshot.byProject['project-b'].received).toBe(2)
  })
})

// ────────────────── Pipeline 集成测试 ──────────────────

// 注意：pipeline 依赖 templateCache、createBot 等外部模块。
// 这里使用 mock 隔离测试，验证完整流程的逻辑编排。

vi.mock('@/lib/notification/cache', () => ({
  templateCache: {
    getTemplates: vi.fn(),
  },
}))

vi.mock('@/lib/bot', () => ({
  createBot: vi.fn(),
}))

import { processWebhookEvent } from '@/lib/notification/pipeline'
import { templateCache } from '@/lib/notification/cache'
import { createBot } from '@/lib/bot'
import type { WebhookEventEnvelope, WebhookRawPayload } from '@/lib/webhook/types'
import type { ProjectConfig } from '@/lib/config/types'

describe('processWebhookEvent', () => {
  const mockEnvelope: WebhookEventEnvelope = {
    object_kind: 'pipeline',
    sub_type: undefined,
    action_or_status: 'success',
    project: {
      id: 1,
      name: 'test',
      path_with_namespace: 'group/test',
      web_url: 'https://gitlab.com/group/test',
    },
    ref: 'refs/heads/main',
    user: { name: 'Test', username: 'test' },
    timestamp: '2024-01-01T00:00:00Z',
  }

  const mockPayload: WebhookRawPayload = {
    object_kind: 'pipeline',
    object_attributes: { status: 'success', id: 123 },
  }

  const mockProjectConfig: ProjectConfig = {
    token: 'secret',
    bots: [
      {
        type: 'qywx',
        name: 'TestBot',
        webhook_url: 'https://example.com/webhook',
      },
    ],
  }

  beforeEach(() => {
    stats.reset()
    vi.clearAllMocks()
  })

  it('应完成完整流程（模板匹配→渲染→发送）', async () => {
    // 模拟模板缓存返回 pipeline.success.j2
    const templates = new Map([
      ['pipeline.success.j2', 'Pipeline #{{ raw.object_attributes.id }} {{ action_or_status }}'],
    ])
    vi.mocked(templateCache.getTemplates).mockResolvedValue(templates)

    // 模拟机器人发送成功
    const mockSend = vi.fn().mockResolvedValue({ success: true })
    vi.mocked(createBot).mockReturnValue({
      type: 'qywx',
      name: 'TestBot',
      webhookUrl: 'https://example.com/webhook',
      send: mockSend,
    })

    await processWebhookEvent(
      mockEnvelope,
      mockPayload,
      'group/test',
      mockProjectConfig,
    )

    // 验证机器人被调用
    expect(createBot).toHaveBeenCalledWith(mockProjectConfig.bots[0])
    expect(mockSend).toHaveBeenCalled()

    // 验证渲染结果
    const [content, format] = mockSend.mock.calls[0]
    expect(content).toContain('Pipeline #123 success')
    expect(format).toBe('text') // 无消息格式修饰符，默认 text

    // 验证统计
    const snapshot = stats.getSnapshot()
    expect(snapshot.events.received).toBe(1)
    expect(snapshot.events.processed).toBe(1)
    expect(snapshot.messages.success).toBe(1)
  })

  it('无模板时应记录统计并返回', async () => {
    vi.mocked(templateCache.getTemplates).mockResolvedValue(new Map())

    await processWebhookEvent(
      mockEnvelope,
      mockPayload,
      'group/test',
      mockProjectConfig,
    )

    expect(createBot).not.toHaveBeenCalled()

    const snapshot = stats.getSnapshot()
    expect(snapshot.events.received).toBe(1)
    expect(snapshot.events.processed).toBe(1)
    expect(snapshot.events.noTemplate).toBe(1)
  })

  it('模板缓存错误应记录失败', async () => {
    vi.mocked(templateCache.getTemplates).mockRejectedValue(
      new Error('GitLab API error'),
    )

    await processWebhookEvent(
      mockEnvelope,
      mockPayload,
      'group/test',
      mockProjectConfig,
    )

    const snapshot = stats.getSnapshot()
    expect(snapshot.events.received).toBe(1)
    expect(snapshot.events.failed).toBe(1)
  })

  it('应支持 markdown 格式模板', async () => {
    const templates = new Map([
      ['pipeline.success.markdown.j2', '**Pipeline** #{{ raw.object_attributes.id }}'],
    ])
    vi.mocked(templateCache.getTemplates).mockResolvedValue(templates)

    const mockSend = vi.fn().mockResolvedValue({ success: true })
    vi.mocked(createBot).mockReturnValue({
      type: 'qywx',
      name: 'TestBot',
      webhookUrl: 'https://example.com/webhook',
      send: mockSend,
    })

    await processWebhookEvent(
      mockEnvelope,
      mockPayload,
      'group/test',
      mockProjectConfig,
    )

    const [content, format] = mockSend.mock.calls[0]
    expect(content).toContain('**Pipeline** #123')
    expect(format).toBe('markdown')
  })

  it('机器人发送失败应记录统计', async () => {
    const templates = new Map([
      ['pipeline.success.j2', 'test'],
    ])
    vi.mocked(templateCache.getTemplates).mockResolvedValue(templates)

    const mockSend = vi.fn().mockResolvedValue({
      success: false,
      error: 'API error',
    })
    vi.mocked(createBot).mockReturnValue({
      type: 'qywx',
      name: 'TestBot',
      webhookUrl: 'https://example.com/webhook',
      send: mockSend,
    })

    await processWebhookEvent(
      mockEnvelope,
      mockPayload,
      'group/test',
      mockProjectConfig,
    )

    const snapshot = stats.getSnapshot()
    expect(snapshot.messages.failed).toBe(1)
  })
})
