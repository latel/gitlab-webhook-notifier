import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  registerBotFactory,
  createBot,
  hasBotFactory,
  getRegisteredBotTypes,
  clearBotFactories,
} from '@/lib/bot/registry'
import { RateLimiter } from '@/lib/bot/rate-limiter'
import { QywxBot, createQywxBot } from '@/lib/bot/qywx'
import type { BotConfig } from '@/lib/config/types'

// ────────────────── 机器人注册中心 ──────────────────

describe('bot-registry', () => {
  beforeEach(() => {
    clearBotFactories()
  })

  it('应注册并创建机器人实例', () => {
    registerBotFactory('qywx', createQywxBot)
    const bot = createBot({
      type: 'qywx',
      name: '测试Bot',
      webhook_url: 'https://example.com/webhook',
    } as BotConfig)
    expect(bot.type).toBe('qywx')
    expect(bot.name).toBe('测试Bot')
  })

  it('未注册的类型应抛错', () => {
    expect(() =>
      createBot({
        type: 'unknown' as BotConfig['type'],
        name: 'test',
        webhook_url: 'https://example.com',
      } as BotConfig),
    ).toThrow('Unknown bot type: unknown')
  })

  it('应判断类型是否已注册', () => {
    expect(hasBotFactory('qywx')).toBe(false)
    registerBotFactory('qywx', createQywxBot)
    expect(hasBotFactory('qywx')).toBe(true)
  })

  it('应返回所有已注册类型', () => {
    registerBotFactory('qywx', createQywxBot)
    registerBotFactory('feishu', createQywxBot) // 仅测试注册
    expect(getRegisteredBotTypes()).toEqual(['qywx', 'feishu'])
  })

  it('应支持带 id 的机器人', () => {
    registerBotFactory('qywx', createQywxBot)
    const bot = createBot({
      type: 'qywx',
      id: 'qywxbot_md',
      name: 'MD Bot',
      webhook_url: 'https://example.com/webhook',
    } as BotConfig)
    expect(bot.id).toBe('qywxbot_md')
  })
})

// ────────────────── 限流器 ──────────────────

describe('RateLimiter', () => {
  it('未超限时应立即发送', async () => {
    const sendFn = vi.fn().mockResolvedValue(true)
    const limiter = new RateLimiter('test', sendFn, {
      maxPerMinute: 3,
      maxQueueSize: 10,
    })

    const result = await limiter.submit({ msg: 'hello' })
    expect(result).toBe(true)
    expect(sendFn).toHaveBeenCalledWith({ msg: 'hello' })

    limiter.destroy()
  })

  it('应追踪已使用令牌数', async () => {
    const sendFn = vi.fn().mockResolvedValue(true)
    const limiter = new RateLimiter('test', sendFn, {
      maxPerMinute: 5,
      maxQueueSize: 10,
    })

    await limiter.submit('msg1')
    await limiter.submit('msg2')
    expect(limiter.usedTokens).toBe(2)

    limiter.destroy()
  })

  it('超限时应入队', async () => {
    const sendFn = vi.fn().mockResolvedValue(true)
    const limiter = new RateLimiter('test', sendFn, {
      maxPerMinute: 2,
      maxQueueSize: 10,
    })

    // 消耗完令牌
    await limiter.submit('msg1')
    await limiter.submit('msg2')

    // 第三条应入队（不会立即 resolve）
    const promise = limiter.submit('msg3')
    expect(limiter.queueLength).toBe(1)

    // 清理
    limiter.destroy()
    // destroy 后队列中的消息会被 reject
    await expect(promise).rejects.toThrow('Rate limiter destroyed')
  })

  it('队列溢出时应丢弃最旧消息', async () => {
    const sendFn = vi.fn().mockResolvedValue(true)
    const limiter = new RateLimiter('test', sendFn, {
      maxPerMinute: 1,
      maxQueueSize: 2,
    })

    // 消耗唯一令牌
    await limiter.submit('msg1')

    // 入队 2 条
    const p2 = limiter.submit('msg2')
    const p3 = limiter.submit('msg3')

    // 第 4 条入队时应丢弃 msg2
    const p4 = limiter.submit('msg4')

    // msg2 被丢弃后 resolve(false)
    const result2 = await p2
    expect(result2).toBe(false)

    expect(limiter.queueLength).toBe(2)

    limiter.destroy()
    await expect(p3).rejects.toThrow()
    await expect(p4).rejects.toThrow()
  })
})

// ────────────────── 企业微信机器人 ──────────────────

describe('QywxBot', () => {
  let bot: QywxBot

  beforeEach(() => {
    bot = new QywxBot({
      id: 'test_bot',
      name: 'TestBot',
      webhook_url: 'https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=test',
    })
  })

  afterEach(() => {
    bot.destroy()
    vi.restoreAllMocks()
  })

  it('应发送 text 消息', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ errcode: 0, errmsg: 'ok' }),
    })
    vi.stubGlobal('fetch', mockFetch)

    const result = await bot.send('Hello World', 'text')
    expect(result.success).toBe(true)

    // 验证请求体
    const callBody = JSON.parse(mockFetch.mock.calls[0][1].body)
    expect(callBody.msgtype).toBe('text')
    expect(callBody.text.content).toBe('Hello World')
  })

  it('应发送 markdown 消息', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ errcode: 0, errmsg: 'ok' }),
    })
    vi.stubGlobal('fetch', mockFetch)

    const result = await bot.send('**bold**', 'markdown')
    expect(result.success).toBe(true)

    const callBody = JSON.parse(mockFetch.mock.calls[0][1].body)
    expect(callBody.msgtype).toBe('markdown')
    expect(callBody.markdown.content).toBe('**bold**')
  })

  it('应发送 news 消息', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ errcode: 0, errmsg: 'ok' }),
    })
    vi.stubGlobal('fetch', mockFetch)

    const newsContent = JSON.stringify({
      articles: [{ title: 'Test', url: 'https://example.com' }],
    })

    const result = await bot.send(newsContent, 'news')
    expect(result.success).toBe(true)

    const callBody = JSON.parse(mockFetch.mock.calls[0][1].body)
    expect(callBody.msgtype).toBe('news')
    expect(callBody.news.articles).toHaveLength(1)
  })

  it('应支持 JSON 透传', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ errcode: 0, errmsg: 'ok' }),
    })
    vi.stubGlobal('fetch', mockFetch)

    const jsonContent = JSON.stringify({
      msgtype: 'template_card',
      template_card: { card_type: 'text_notice' },
    })

    const result = await bot.send(jsonContent, 'json')
    expect(result.success).toBe(true)

    const callBody = JSON.parse(mockFetch.mock.calls[0][1].body)
    expect(callBody.msgtype).toBe('template_card')
  })

  it('news 解析失败应降级为 text', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ errcode: 0, errmsg: 'ok' }),
    })
    vi.stubGlobal('fetch', mockFetch)

    const result = await bot.send('not json', 'news')
    expect(result.success).toBe(true)

    const callBody = JSON.parse(mockFetch.mock.calls[0][1].body)
    expect(callBody.msgtype).toBe('text')
  })

  it('API 返回错误码应返回失败', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({ errcode: 93000, errmsg: 'invalid webhook url' }),
    })
    vi.stubGlobal('fetch', mockFetch)

    const result = await bot.send('test', 'text')
    expect(result.success).toBe(false)
  })

  it('HTTP 错误应返回失败', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      statusText: 'Internal Server Error',
    })
    vi.stubGlobal('fetch', mockFetch)

    const result = await bot.send('test', 'text')
    expect(result.success).toBe(false)
  })

  it('createQywxBot 工厂应创建实例', () => {
    const instance = createQywxBot({
      type: 'qywx',
      name: 'FactoryBot',
      webhook_url: 'https://example.com',
    })
    expect(instance.type).toBe('qywx')
    expect(instance.name).toBe('FactoryBot')
  })
})
