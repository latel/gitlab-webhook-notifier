/** GitLab 项目信息 */
export interface GitLabProject {
  id: number
  name: string
  path: string
  path_with_namespace: string
  default_branch: string
  web_url: string
}

/** GitLab 仓库树节点 */
export interface GitLabTreeNode {
  id: string
  name: string
  type: 'blob' | 'tree'
  path: string
  mode: string
}

/** GitLab API 错误响应 */
export interface GitLabApiError {
  message: string
  error?: string
}

/** GitLab API 客户端配置 */
export interface GitLabClientConfig {
  /** GitLab 实例 URL，如 https://gitlab.com */
  baseUrl: string
  /** GitLab API 访问令牌 */
  token: string
}
