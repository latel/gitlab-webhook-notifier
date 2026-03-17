import { createLogger } from '@/lib/logger'
import type { GitLabProject, GitLabTreeNode, GitLabClientConfig } from './types'

const logger = createLogger('gitlab-api')

/** 默认 GitLab URL */
const DEFAULT_GITLAB_URL = 'https://gitlab.com'

/**
 * GitLab REST API 客户端
 *
 * 封装常用的 GitLab API 操作，用于获取项目信息和仓库文件。
 */
export class GitLabClient {
  private baseUrl: string
  private token: string

  constructor(config: GitLabClientConfig) {
    this.baseUrl = config.baseUrl.replace(/\/+$/, '')
    this.token = config.token
  }

  /**
   * 创建客户端实例
   *
   * @param gitlabUrl - GitLab 实例 URL，默认 https://gitlab.com
   * @param token - GitLab API 访问令牌
   */
  static create(token: string, gitlabUrl?: string): GitLabClient {
    return new GitLabClient({
      baseUrl: gitlabUrl || DEFAULT_GITLAB_URL,
      token,
    })
  }

  /**
   * 发起 API 请求
   */
  private async request<T>(endpoint: string): Promise<T> {
    const url = `${this.baseUrl}/api/v4${endpoint}`

    logger.debug('GitLab API request', { url })

    const response = await fetch(url, {
      headers: {
        'PRIVATE-TOKEN': this.token,
        Accept: 'application/json',
      },
    })

    if (!response.ok) {
      const errorText = await response.text().catch(() => 'Unknown error')
      logger.error('GitLab API request failed', {
        url,
        status: response.status,
        statusText: response.statusText,
        error: errorText,
      })
      throw new GitLabApiRequestError(response.status, response.statusText, errorText)
    }

    return response.json() as Promise<T>
  }

  /**
   * 发起 API 请求，返回原始文本
   */
  private async requestRaw(endpoint: string): Promise<string> {
    const url = `${this.baseUrl}/api/v4${endpoint}`

    logger.debug('GitLab API raw request', { url })

    const response = await fetch(url, {
      headers: {
        'PRIVATE-TOKEN': this.token,
      },
    })

    if (!response.ok) {
      const errorText = await response.text().catch(() => 'Unknown error')
      logger.error('GitLab API request failed', {
        url,
        status: response.status,
        statusText: response.statusText,
        error: errorText,
      })
      throw new GitLabApiRequestError(response.status, response.statusText, errorText)
    }

    return response.text()
  }

  /**
   * 获取项目详细信息
   *
   * @param projectId - 项目 ID 或 URL-encoded path（如 `mygroup%2Fmyproject`）
   */
  async getProject(projectId: string | number): Promise<GitLabProject> {
    const encodedId = typeof projectId === 'string'
      ? encodeURIComponent(projectId)
      : projectId

    return this.request<GitLabProject>(`/projects/${encodedId}`)
  }

  /**
   * 列出仓库目录文件
   *
   * @param projectId - 项目 ID 或 URL-encoded path
   * @param path - 目录路径
   * @param ref - 分支名或 commit SHA
   */
  async listTree(
    projectId: string | number,
    path: string,
    ref: string,
  ): Promise<GitLabTreeNode[]> {
    const encodedId = typeof projectId === 'string'
      ? encodeURIComponent(projectId)
      : projectId
    const encodedPath = encodeURIComponent(path)

    return this.request<GitLabTreeNode[]>(
      `/projects/${encodedId}/repository/tree?path=${encodedPath}&ref=${encodeURIComponent(ref)}&per_page=100`,
    )
  }

  /**
   * 获取文件原始内容
   *
   * @param projectId - 项目 ID 或 URL-encoded path
   * @param filePath - 文件路径
   * @param ref - 分支名或 commit SHA
   */
  async getFileRaw(
    projectId: string | number,
    filePath: string,
    ref: string,
  ): Promise<string> {
    const encodedId = typeof projectId === 'string'
      ? encodeURIComponent(projectId)
      : projectId
    const encodedFilePath = encodeURIComponent(filePath)

    return this.requestRaw(
      `/projects/${encodedId}/repository/files/${encodedFilePath}/raw?ref=${encodeURIComponent(ref)}`,
    )
  }
}

/**
 * GitLab API 请求错误
 */
export class GitLabApiRequestError extends Error {
  public readonly status: number
  public readonly statusText: string
  public readonly body: string

  constructor(status: number, statusText: string, body: string) {
    super(`GitLab API error: ${status} ${statusText}`)
    this.name = 'GitLabApiRequestError'
    this.status = status
    this.statusText = statusText
    this.body = body
  }
}
