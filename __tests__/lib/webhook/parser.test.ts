import { describe, it, expect, vi } from 'vitest'
import { parseWebhookEvent, getNestedValue, toSnakeCase, getFilePrefix } from '@/lib/webhook/parser'

// mock logger
vi.mock('@/lib/logger', () => ({
  createLogger: () => ({
    trace: vi.fn(), debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(),
  }),
}))

describe('Webhook Parser', () => {
  describe('parseWebhookEvent', () => {
    it('should parse pipeline event', () => {
      const payload = {
        object_kind: 'pipeline',
        object_attributes: { status: 'success' },
        project: { id: 1, name: 'test', path_with_namespace: 'g/p', web_url: 'https://x.com' },
        user: { name: 'Test', username: 'test' },
      }
      const envelope = parseWebhookEvent(payload)
      expect(envelope.object_kind).toBe('pipeline')
      expect(envelope.action_or_status).toBe('success')
      expect(envelope.project?.id).toBe(1)
    })

    it('should parse push event (no sub_type, no action)', () => {
      const payload = {
        object_kind: 'push',
        ref: 'refs/heads/main',
        project: { id: 1, name: 'test', path_with_namespace: 'g/p', web_url: '' },
      }
      const envelope = parseWebhookEvent(payload)
      expect(envelope.object_kind).toBe('push')
      expect(envelope.sub_type).toBeUndefined()
      expect(envelope.action_or_status).toBeUndefined()
      expect(envelope.ref).toBe('main')
    })

    it('should parse build event (sub_type from build_name)', () => {
      const payload = {
        object_kind: 'build',
        build_name: 'deploy',
        build_status: 'success',
        project: { id: 1, name: 'test', path_with_namespace: 'g/p', web_url: '' },
      }
      const envelope = parseWebhookEvent(payload)
      expect(envelope.object_kind).toBe('build')
      expect(envelope.sub_type).toBe('deploy')
      expect(envelope.action_or_status).toBe('success')
    })

    it('should parse note event with CamelCase → snake_case conversion', () => {
      const payload = {
        object_kind: 'note',
        object_attributes: { noteable_type: 'MergeRequest', action: 'create' },
        project: { id: 1, name: 'test', path_with_namespace: 'g/p', web_url: '' },
      }
      const envelope = parseWebhookEvent(payload)
      expect(envelope.object_kind).toBe('note')
      expect(envelope.sub_type).toBe('merge_request')
      expect(envelope.action_or_status).toBe('create')
    })

    it('should parse feature_flag event with value transformer', () => {
      const payload = {
        object_kind: 'feature_flag',
        object_attributes: { active: true },
        project: { id: 1, name: 'test', path_with_namespace: 'g/p', web_url: '' },
      }
      const envelope = parseWebhookEvent(payload)
      expect(envelope.action_or_status).toBe('activated')
    })

    it('should parse feature_flag deactivated event', () => {
      const payload = {
        object_kind: 'feature_flag',
        object_attributes: { active: false },
      }
      const envelope = parseWebhookEvent(payload)
      expect(envelope.action_or_status).toBe('deactivated')
    })

    it('should parse merge_request event', () => {
      const payload = {
        object_kind: 'merge_request',
        object_attributes: {
          action: 'open',
          source_branch: 'feature-x',
        },
        project: { id: 1, name: 'test', path_with_namespace: 'g/p', web_url: '' },
      }
      const envelope = parseWebhookEvent(payload)
      expect(envelope.object_kind).toBe('merge_request')
      expect(envelope.action_or_status).toBe('open')
      expect(envelope.ref).toBe('feature-x')
    })

    it('should parse deployment event', () => {
      const payload = {
        object_kind: 'deployment',
        status: 'success',
        project: { id: 1, name: 'test', path_with_namespace: 'g/p', web_url: '' },
      }
      const envelope = parseWebhookEvent(payload)
      expect(envelope.action_or_status).toBe('success')
    })

    it('should parse member event', () => {
      const payload = {
        object_kind: 'member',
        event_name: 'user_add_to_team',
        project: { id: 1, name: 'test', path_with_namespace: 'g/p', web_url: '' },
      }
      const envelope = parseWebhookEvent(payload)
      expect(envelope.action_or_status).toBe('user_add_to_team')
    })

    it('should use fallback chain for unknown event type', () => {
      const payload = {
        object_kind: 'brand_new_event',
        object_attributes: { action: 'trigger' },
      }
      const envelope = parseWebhookEvent(payload)
      expect(envelope.object_kind).toBe('brand_new_event')
      expect(envelope.action_or_status).toBe('trigger')
    })

    it('should handle missing object_kind', () => {
      const payload = {} as Record<string, unknown>
      const envelope = parseWebhookEvent(payload)
      expect(envelope.object_kind).toBe('')
    })

    it('should parse emoji event', () => {
      const payload = {
        object_kind: 'emoji',
        object_attributes: { awardable_type: 'Issue', action: 'award' },
      }
      const envelope = parseWebhookEvent(payload)
      expect(envelope.sub_type).toBe('issue')
      expect(envelope.action_or_status).toBe('award')
    })
  })

  describe('getNestedValue', () => {
    it('should get top-level value', () => {
      expect(getNestedValue({ a: 1 }, 'a')).toBe(1)
    })

    it('should get nested value', () => {
      expect(getNestedValue({ a: { b: { c: 'deep' } } }, 'a.b.c')).toBe('deep')
    })

    it('should return undefined for missing path', () => {
      expect(getNestedValue({ a: 1 }, 'b')).toBeUndefined()
    })

    it('should return undefined for broken path', () => {
      expect(getNestedValue({ a: 1 }, 'a.b')).toBeUndefined()
    })
  })

  describe('toSnakeCase', () => {
    it('should convert CamelCase to snake_case', () => {
      expect(toSnakeCase('MergeRequest')).toBe('merge_request')
    })

    it('should keep already snake_case', () => {
      expect(toSnakeCase('already_snake')).toBe('already_snake')
    })

    it('should lowercase single word', () => {
      expect(toSnakeCase('Issue')).toBe('issue')
    })

    it('should handle multiple capitals', () => {
      expect(toSnakeCase('HTMLParser')).toBe('h_t_m_l_parser')
    })
  })

  describe('getFilePrefix', () => {
    it('should map build to pipeline.job', () => {
      expect(getFilePrefix('build')).toBe('pipeline.job')
    })

    it('should return object_kind for unmapped events', () => {
      expect(getFilePrefix('pipeline')).toBe('pipeline')
      expect(getFilePrefix('push')).toBe('push')
    })
  })
})
