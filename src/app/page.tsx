'use client'

import { useEffect, useState, useCallback } from 'react'
import {
  StatCard,
  ProjectList,
  ConfigStatusBanner,
} from '@/components/dashboard'
import type { ProjectInfo } from '@/components/dashboard'
import { NavBar } from '@/components/nav-bar'

/** API 返回的统计数据结构 */
interface DashboardData {
  startedAt: string
  uptimeSeconds: number
  events: {
    received: number
    processed: number
    failed: number
    noTemplate: number
  }
  messages: {
    sent: number
    success: number
    failed: number
  }
  config: {
    status: 'uninitialized' | 'loaded' | 'not_found' | 'parse_error' | 'validation_error' | 'stale'
    errorMessage?: string
    projectCount: number
    projects: ProjectInfo[]
  }
  cache: {
    size: number
    keys: string[]
  }
}

/** 格式化运行时长 */
function formatUptime(seconds: number): string {
  const days = Math.floor(seconds / 86400)
  const hours = Math.floor((seconds % 86400) / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const secs = seconds % 60

  const parts: string[] = []
  if (days > 0) parts.push(`${days}天`)
  if (hours > 0) parts.push(`${hours}时`)
  if (minutes > 0) parts.push(`${minutes}分`)
  parts.push(`${secs}秒`)
  return parts.join(' ')
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null)
  const [error, setError] = useState<string | null>(null)

  const fetchData = useCallback(async () => {
    try {
      const res = await fetch('/api/stats')
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const json = await res.json()
      setData(json)
      setError(null)
    } catch (err) {
      setError(String(err))
    }
  }, [])

  useEffect(() => {
    fetchData()
    // 每 5 秒自动刷新
    const interval = setInterval(fetchData, 5000)
    return () => clearInterval(interval)
  }, [fetchData])

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1000px] px-6 py-8">
        {/* 页头 */}
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-50">
              GitLab Webhook Notifier
            </h1>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
              系统状态看板
            </p>
          </div>
          <NavBar currentPath="/" />
        </div>

        {/* 配置错误提示 */}
        <ConfigStatusBanner
          status={data?.config.status ?? 'uninitialized'}
          errorMessage={data?.config.errorMessage}
        />

        {error && (
          <div className="mb-4 rounded-lg border border-yellow-300 bg-yellow-50 p-3 text-sm text-yellow-800 dark:border-yellow-900 dark:bg-yellow-950 dark:text-yellow-200">
            数据加载失败: {error}
          </div>
        )}

        {!data ? (
          <div className="flex h-64 items-center justify-center text-zinc-400">
            加载中...
          </div>
        ) : (
          <>
            {/* 概览统计 */}
            <section className="mb-8">
              <h2 className="mb-4 text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                概览
              </h2>
              <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                <StatCard
                  title="运行时长"
                  value={formatUptime(data.uptimeSeconds)}
                  accent
                />
                <StatCard
                  title="已注册项目"
                  value={data.config.projectCount}
                />
                <StatCard
                  title="模板缓存"
                  value={data.cache.size}
                  subtitle="条"
                />
                <StatCard
                  title="配置状态"
                  value={
                    data.config.status === 'loaded' ? '正常' :
                    data.config.status === 'stale' ? '旧配置' :
                    data.config.status === 'not_found' || data.config.status === 'uninitialized' ? '未加载' :
                    '错误'
                  }
                />
              </div>
            </section>

            {/* 事件统计 */}
            <section className="mb-8">
              <h2 className="mb-4 text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                事件统计
              </h2>
              <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                <StatCard title="接收事件" value={data.events.received} />
                <StatCard title="处理成功" value={data.events.processed} />
                <StatCard title="处理失败" value={data.events.failed} />
                <StatCard title="无匹配模板" value={data.events.noTemplate} />
              </div>
            </section>

            {/* 消息统计 */}
            <section className="mb-8">
              <h2 className="mb-4 text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                消息统计
              </h2>
              <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
                <StatCard title="总发送" value={data.messages.sent} />
                <StatCard title="发送成功" value={data.messages.success} />
                <StatCard title="发送失败" value={data.messages.failed} />
              </div>
              {data.messages.sent > 0 && (
                <p className="mt-2 text-sm text-zinc-500">
                  成功率:{' '}
                  {(
                    (data.messages.success / data.messages.sent) *
                    100
                  ).toFixed(1)}
                  %
                </p>
              )}
            </section>

            {/* 项目列表 */}
            <section>
              <h2 className="mb-4 text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                项目列表
              </h2>
              <ProjectList projects={data.config.projects} />
            </section>
          </>
        )}
      </div>
    </div>
  )
}
