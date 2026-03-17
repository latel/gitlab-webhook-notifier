import { NextResponse } from 'next/server'
import { stats } from '@/lib/stats'
import { getConfigState } from '@/lib/config/watcher'
import { templateCache } from '@/lib/notification/cache'

/**
 * 看板数据 API
 *
 * GET /api/stats → 返回运行统计数据
 */
export async function GET() {
  const snapshot = stats.getSnapshot()
  const configState = getConfigState()
  const cacheStats = templateCache.getStats()

  // 从配置状态中提取有效配置（用于项目列表）
  const config =
    configState.status === 'loaded' || configState.status === 'stale'
      ? configState.config
      : null

  // 项目列表
  const projects = config
    ? Object.entries(config.projects).map(([key, project]) => ({
        key,
        botCount: project.bots.length,
        bots: project.bots.map((b) => ({
          type: b.type,
          id: b.id,
          name: b.name,
        })),
        notificationPath: project.notification_path || '.gitlab/notifications',
      }))
    : []

  // 构建错误消息（适用于 parse_error / validation_error / stale 状态）
  let errorMessage: string | undefined
  if (configState.status === 'parse_error') {
    errorMessage = configState.message
  } else if (configState.status === 'validation_error') {
    errorMessage = configState.errors.join('\n')
  } else if (configState.status === 'stale') {
    errorMessage = configState.message
  }

  return NextResponse.json({
    ...snapshot,
    config: {
      status: configState.status,
      ...(errorMessage !== undefined && { errorMessage }),
      projectCount: projects.length,
      projects,
    },
    cache: cacheStats,
  })
}
