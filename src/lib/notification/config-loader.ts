import { createLogger } from '@/lib/logger'
import { GitLabClient, GitLabApiRequestError } from '@/lib/gitlab/client'
import { DEFAULT_NOTIFICATION_PATH } from '@/lib/config/types'
import type { ProjectConfig } from '@/lib/config/types'

const logger = createLogger('notification-loader')

/**
 * 从 GitLab 仓库加载通知模板文件
 *
 * 通过 GitLab API 列出通知目录并获取文件内容。
 *
 * @param projectConfig - 项目配置
 * @param projectIdOrPath - 项目 ID 或路径
 * @param branch - 分支名
 * @returns 文件名 → 内容的 Map
 */
export async function loadTemplatesFromGitLab(
  projectConfig: ProjectConfig,
  projectIdOrPath: string | number,
  branch: string,
): Promise<Map<string, string>> {
  const gitlabToken = projectConfig.gitlab_token
  if (!gitlabToken) {
    logger.warn('No gitlab_token configured, cannot load templates', {
      project: String(projectIdOrPath),
    })
    return new Map()
  }

  const client = GitLabClient.create(gitlabToken, projectConfig.gitlab_url)
  const notifPath = projectConfig.notification_path || DEFAULT_NOTIFICATION_PATH
  const templates = new Map<string, string>()

  try {
    // 列出通知目录中的文件
    const tree = await client.listTree(projectIdOrPath, notifPath, branch)
    const files = tree.filter((node) => node.type === 'blob')

    logger.debug('Found template files in notification directory', {
      project: String(projectIdOrPath),
      branch,
      path: notifPath,
      fileCount: files.length,
    })

    // 并行获取所有文件内容
    const results = await Promise.allSettled(
      files.map(async (file) => {
        const filePath = `${notifPath}/${file.name}`
        const content = await client.getFileRaw(projectIdOrPath, filePath, branch)
        return { name: file.name, content }
      }),
    )

    for (const result of results) {
      if (result.status === 'fulfilled') {
        templates.set(result.value.name, result.value.content)
      } else {
        logger.warn('Failed to load template file', {
          error: String(result.reason),
        })
      }
    }

    logger.info('Templates loaded from GitLab', {
      project: String(projectIdOrPath),
      branch,
      loadedCount: templates.size,
    })
  } catch (err) {
    if (err instanceof GitLabApiRequestError && err.status === 404) {
      logger.debug('Notification directory not found', {
        project: String(projectIdOrPath),
        branch,
        path: notifPath,
      })
    } else {
      logger.error('Failed to load templates from GitLab', {
        project: String(projectIdOrPath),
        branch,
        error: String(err),
      })
    }
  }

  return templates
}
