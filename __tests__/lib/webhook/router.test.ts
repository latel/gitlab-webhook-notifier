import { describe, it, expect } from 'vitest'
import { generateCandidateNames, matchTemplate, getFilePrefix } from '@/lib/webhook/router'
import type { BotConfig } from '@/lib/config/types'

describe('Webhook Router', () => {
  const bot: BotConfig = {
    type: 'qywx',
    id: 'qywxbot_md',
    name: 'Test Bot',
    webhook_url: 'https://example.com/webhook',
  }

  const botNoId: BotConfig = {
    type: 'qywx',
    name: 'Test Bot',
    webhook_url: 'https://example.com/webhook',
  }

  describe('getFilePrefix', () => {
    it('should alias build to pipeline.job', () => {
      expect(getFilePrefix('build')).toBe('pipeline.job')
    })

    it('should return object_kind for non-aliased events', () => {
      expect(getFilePrefix('pipeline')).toBe('pipeline')
    })
  })

  describe('generateCandidateNames', () => {
    it('should generate candidates for pipeline.success with bot_id', () => {
      const candidates = generateCandidateNames(
        { object_kind: 'pipeline', action_or_status: 'success' },
        bot,
        ['markdown'],
      )

      // 应包含 bot_id 级别的候选
      expect(candidates).toContain('pipeline.success.qywxbot_md.markdown.j2')
      expect(candidates).toContain('pipeline.success.qywx.markdown.j2')
      expect(candidates).toContain('pipeline.success.markdown.j2')
      expect(candidates).toContain('pipeline.success.j2')
      expect(candidates).toContain('pipeline.j2')
    })

    it('should generate candidates for note.merge_request.create', () => {
      const candidates = generateCandidateNames(
        { object_kind: 'note', sub_type: 'merge_request', action_or_status: 'create' },
        botNoId,
        ['markdown'],
      )

      // 全匹配 + bot_type
      expect(candidates).toContain('note.merge_request.create.qywx.markdown.j2')
      // 全匹配，通用
      expect(candidates).toContain('note.merge_request.create.markdown.j2')
      // 子类型
      expect(candidates).toContain('note.merge_request.qywx.markdown.j2')
      expect(candidates).toContain('note.merge_request.markdown.j2')
      // 动作
      expect(candidates).toContain('note.create.markdown.j2')
      // 兜底
      expect(candidates).toContain('note.j2')
    })

    it('should not include bot_id candidates when bot has no id', () => {
      const candidates = generateCandidateNames(
        { object_kind: 'pipeline', action_or_status: 'success' },
        botNoId,
        ['markdown'],
      )
      expect(candidates.some((c) => c.includes('qywxbot_md'))).toBe(false)
    })

    it('should include both j2 and js engine variants', () => {
      const candidates = generateCandidateNames(
        { object_kind: 'push' },
        botNoId,
        ['markdown'],
      )
      expect(candidates).toContain('push.markdown.j2')
      expect(candidates).toContain('push.markdown.js')
      expect(candidates).toContain('push.j2')
      expect(candidates).toContain('push.js')
    })

    it('should have bot_id before bot_type before no-modifier', () => {
      const candidates = generateCandidateNames(
        { object_kind: 'pipeline', action_or_status: 'success' },
        bot,
        ['markdown'],
      )

      const idIdx = candidates.indexOf('pipeline.success.qywxbot_md.markdown.j2')
      const typeIdx = candidates.indexOf('pipeline.success.qywx.markdown.j2')
      const noneIdx = candidates.indexOf('pipeline.success.markdown.j2')

      expect(idIdx).toBeLessThan(typeIdx)
      expect(typeIdx).toBeLessThan(noneIdx)
    })

    it('should have full match before sub_type only before action only', () => {
      const candidates = generateCandidateNames(
        { object_kind: 'note', sub_type: 'issue', action_or_status: 'create' },
        botNoId,
        ['markdown'],
      )

      const fullIdx = candidates.indexOf('note.issue.create.markdown.j2')
      const subIdx = candidates.indexOf('note.issue.markdown.j2')
      const actIdx = candidates.indexOf('note.create.markdown.j2')
      const baseIdx = candidates.indexOf('note.j2')

      expect(fullIdx).toBeLessThan(subIdx)
      expect(subIdx).toBeLessThan(actIdx)
      expect(actIdx).toBeLessThan(baseIdx)
    })
  })

  describe('matchTemplate', () => {
    it('should return first matching file', () => {
      const candidates = ['pipeline.success.markdown.j2', 'pipeline.success.j2', 'pipeline.j2']
      const available = new Set(['pipeline.j2', 'pipeline.success.j2'])
      expect(matchTemplate(candidates, available)).toBe('pipeline.success.j2')
    })

    it('should return undefined when no match', () => {
      const candidates = ['pipeline.success.markdown.j2']
      const available = new Set(['push.j2'])
      expect(matchTemplate(candidates, available)).toBeUndefined()
    })

    it('should prefer more specific match', () => {
      const candidates = [
        'pipeline.success.qywx.markdown.j2',
        'pipeline.success.markdown.j2',
        'pipeline.success.j2',
      ]
      const available = new Set([
        'pipeline.success.qywx.markdown.j2',
        'pipeline.success.markdown.j2',
      ])
      expect(matchTemplate(candidates, available)).toBe('pipeline.success.qywx.markdown.j2')
    })
  })
})
