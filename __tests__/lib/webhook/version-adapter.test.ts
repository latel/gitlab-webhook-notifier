import { describe, it, expect, vi } from 'vitest'
import {
  parseGitLabVersion,
  floorMatch,
  normalizeWebhookPayload,
  getCanonicalVersion,
  getSupportedVersions,
} from '@/lib/webhook/version-adapter'

vi.mock('@/lib/logger', () => ({
  createLogger: () => ({
    trace: vi.fn(), debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(),
  }),
}))

describe('Version Adapter', () => {
  describe('parseGitLabVersion', () => {
    it('should parse standard GitLab User-Agent', () => {
      expect(parseGitLabVersion('GitLab/18.10.1')).toBe('18.10')
    })

    it('should extract Major.Minor and ignore patch', () => {
      expect(parseGitLabVersion('GitLab/16.0.0-ee')).toBe('16.0')
    })

    it('should return null for non-GitLab User-Agent', () => {
      expect(parseGitLabVersion('Mozilla/5.0')).toBeNull()
    })

    it('should return null for null/undefined', () => {
      expect(parseGitLabVersion(null)).toBeNull()
      expect(parseGitLabVersion(undefined)).toBeNull()
    })

    it('should return null for empty string', () => {
      expect(parseGitLabVersion('')).toBeNull()
    })
  })

  describe('floorMatch', () => {
    it('should exact match supported version', () => {
      const result = floorMatch('18.10')
      expect(result.matched).toBe('18.10')
      expect(result.type).toBe('exact')
    })

    // 当前仅 18.10 一个版本，低于/高于测试基于单版本
    it('should fallback to min version for lower version', () => {
      const result = floorMatch('14.2')
      expect(result.matched).toBe('18.10')
      expect(result.type).toBe('below_min')
    })

    it('should fallback to max version for higher version', () => {
      const result = floorMatch('19.0')
      expect(result.matched).toBe('18.10')
      expect(result.type).toBe('above_max')
    })
  })

  describe('normalizeWebhookPayload', () => {
    it('should normalize with valid User-Agent', () => {
      const payload = { object_kind: 'pipeline' }
      const result = normalizeWebhookPayload(payload, 'GitLab/18.10.1')
      expect(result.version).toBe('18.10')
      expect(result.normalized).toEqual(payload) // 18.10 是 identity
    })

    it('should fallback to latest on unrecognized User-Agent', () => {
      const payload = { object_kind: 'push' }
      const result = normalizeWebhookPayload(payload, 'Unknown/1.0')
      expect(result.version).toBeNull()
      expect(result.normalized).toEqual(payload)
    })

    it('should fallback to latest on null User-Agent', () => {
      const payload = { object_kind: 'push' }
      const result = normalizeWebhookPayload(payload, null)
      expect(result.version).toBeNull()
    })
  })

  describe('getCanonicalVersion', () => {
    it('should return the highest supported version', () => {
      expect(getCanonicalVersion()).toBe('18.10')
    })
  })

  describe('getSupportedVersions', () => {
    it('should return sorted version list', () => {
      const versions = getSupportedVersions()
      expect(versions.length).toBeGreaterThan(0)
      expect(versions).toContain('18.10')
    })
  })
})
