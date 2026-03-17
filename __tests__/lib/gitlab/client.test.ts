import { describe, it, expect, vi, beforeEach } from 'vitest'
import { GitLabClient, GitLabApiRequestError } from '@/lib/gitlab/client'

// mock logger
vi.mock('@/lib/logger', () => ({
  createLogger: () => ({
    trace: vi.fn(),
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  }),
}))

describe('GitLabClient', () => {
  let client: GitLabClient

  beforeEach(() => {
    vi.restoreAllMocks()
    client = GitLabClient.create('test-token', 'https://gitlab.example.com')
  })

  describe('create', () => {
    it('should create a client with default gitlab URL', () => {
      const c = GitLabClient.create('token')
      expect(c).toBeInstanceOf(GitLabClient)
    })

    it('should create a client with custom gitlab URL', () => {
      const c = GitLabClient.create('token', 'https://git.corp.com')
      expect(c).toBeInstanceOf(GitLabClient)
    })
  })

  describe('getProject', () => {
    it('should fetch project by numeric ID', async () => {
      const mockProject = { id: 1, name: 'test', path: 'test', path_with_namespace: 'g/test' }

      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response(JSON.stringify(mockProject), { status: 200 }),
      )

      const result = await client.getProject(1)
      expect(result).toEqual(mockProject)
      expect(fetch).toHaveBeenCalledWith(
        'https://gitlab.example.com/api/v4/projects/1',
        expect.objectContaining({
          headers: expect.objectContaining({ 'PRIVATE-TOKEN': 'test-token' }),
        }),
      )
    })

    it('should fetch project by path (URL-encoded)', async () => {
      const mockProject = { id: 1, name: 'test', path_with_namespace: 'mygroup/myproject' }

      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response(JSON.stringify(mockProject), { status: 200 }),
      )

      await client.getProject('mygroup/myproject')
      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('mygroup%2Fmyproject'),
        expect.any(Object),
      )
    })

    it('should throw GitLabApiRequestError on non-200 response', async () => {
      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response('{"message":"404 Not Found"}', { status: 404, statusText: 'Not Found' }),
      )

      await expect(client.getProject(999)).rejects.toThrow(GitLabApiRequestError)
    })
  })

  describe('listTree', () => {
    it('should list repository tree', async () => {
      const mockNodes = [
        { id: 'abc', name: 'pipeline.success.j2', type: 'blob', path: '.gitlab/notifications/pipeline.success.j2' },
      ]

      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response(JSON.stringify(mockNodes), { status: 200 }),
      )

      const result = await client.listTree(1, '.gitlab/notifications', 'main')
      expect(result).toEqual(mockNodes)
      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('repository/tree'),
        expect.any(Object),
      )
    })
  })

  describe('getFileRaw', () => {
    it('should get raw file content', async () => {
      const templateContent = '{{ pipeline.status }} for {{ project.name }}'

      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response(templateContent, { status: 200 }),
      )

      const result = await client.getFileRaw(1, '.gitlab/notifications/pipeline.success.j2', 'main')
      expect(result).toBe(templateContent)
    })

    it('should throw on 403 (auth failure)', async () => {
      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response('{"message":"403 Forbidden"}', { status: 403, statusText: 'Forbidden' }),
      )

      await expect(
        client.getFileRaw(1, '.gitlab/notifications/pipeline.success.j2', 'main'),
      ).rejects.toThrow(GitLabApiRequestError)
    })
  })

  describe('GitLabApiRequestError', () => {
    it('should contain status info', () => {
      const err = new GitLabApiRequestError(404, 'Not Found', '{"message":"not found"}')
      expect(err.status).toBe(404)
      expect(err.statusText).toBe('Not Found')
      expect(err.body).toContain('not found')
      expect(err.name).toBe('GitLabApiRequestError')
    })
  })
})
