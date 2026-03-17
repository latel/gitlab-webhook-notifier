import { describe, it, expect, vi } from 'vitest'
import { parseTemplateFilename, resolveTemplate, resolveObjectKindFromPrefix } from '@/lib/template/file-resolver'

describe('Template File Resolver', () => {
  describe('parseTemplateFilename', () => {
    it('should parse simple template: pipeline.success.j2', () => {
      const meta = parseTemplateFilename('pipeline.success.j2')
      expect(meta).not.toBeNull()
      expect(meta!.engine).toBe('j2')
      expect(meta!.eventPrefix).toBe('pipeline.success')
    })

    it('should parse template with format: pipeline.success.markdown.j2', () => {
      const meta = parseTemplateFilename('pipeline.success.markdown.j2')
      expect(meta).not.toBeNull()
      expect(meta!.engine).toBe('j2')
      expect(meta!.messageFormat).toBe('markdown')
      expect(meta!.eventPrefix).toBe('pipeline.success')
    })

    it('should parse template with bot type: pipeline.success.qywx.markdown.j2', () => {
      const meta = parseTemplateFilename('pipeline.success.qywx.markdown.j2')
      expect(meta).not.toBeNull()
      expect(meta!.engine).toBe('j2')
      expect(meta!.messageFormat).toBe('markdown')
      expect(meta!.botModifier).toBe('qywx')
      expect(meta!.eventPrefix).toBe('pipeline.success')
    })

    it('should parse JS engine template', () => {
      const meta = parseTemplateFilename('pipeline.success.js')
      expect(meta).not.toBeNull()
      expect(meta!.engine).toBe('js')
    })

    it('should parse JSON format JS template', () => {
      const meta = parseTemplateFilename('pipeline.success.json.js')
      expect(meta).not.toBeNull()
      expect(meta!.engine).toBe('js')
      expect(meta!.messageFormat).toBe('json')
    })

    it('should return null for non-template files', () => {
      expect(parseTemplateFilename('readme.md')).toBeNull()
      expect(parseTemplateFilename('config.toml')).toBeNull()
    })

    it('should return null for single-part filename', () => {
      expect(parseTemplateFilename('j2')).toBeNull()
    })

    it('should parse basic event: push.j2', () => {
      const meta = parseTemplateFilename('push.j2')
      expect(meta).not.toBeNull()
      expect(meta!.eventPrefix).toBe('push')
      expect(meta!.messageFormat).toBeNull()
      expect(meta!.botModifier).toBeNull()
    })
  })

  describe('resolveTemplate', () => {
    it('should resolve first matching candidate', () => {
      const candidates = [
        'pipeline.success.qywx.markdown.j2',
        'pipeline.success.markdown.j2',
        'pipeline.success.j2',
        'pipeline.j2',
      ]
      const available = new Set(['pipeline.success.j2', 'pipeline.j2'])
      const result = resolveTemplate(candidates, available)

      expect(result).not.toBeNull()
      expect(result!.filename).toBe('pipeline.success.j2')
    })

    it('should return null when no match', () => {
      const candidates = ['nonexistent.j2']
      const available = new Set(['other.j2'])
      expect(resolveTemplate(candidates, available)).toBeNull()
    })
  })

  describe('resolveObjectKindFromPrefix', () => {
    it('should resolve pipeline.job to build', () => {
      expect(resolveObjectKindFromPrefix('pipeline.job')).toBe('build')
    })

    it('should resolve pipeline.job.deploy to build', () => {
      expect(resolveObjectKindFromPrefix('pipeline.job.deploy')).toBe('build')
    })

    it('should return first part for non-aliased prefix', () => {
      expect(resolveObjectKindFromPrefix('pipeline')).toBe('pipeline')
      expect(resolveObjectKindFromPrefix('push')).toBe('push')
      expect(resolveObjectKindFromPrefix('note.merge_request')).toBe('note')
    })
  })
})
