'use client'

/** 配置状态类型（与 /api/stats 返回的 config.status 一致） */
export type ConfigStatus =
  | 'uninitialized'
  | 'loaded'
  | 'not_found'
  | 'parse_error'
  | 'validation_error'
  | 'stale'

interface ConfigStatusBannerProps {
  status: ConfigStatus
  errorMessage?: string
}

/**
 * 配置状态提示横幅
 *
 * 根据配置状态渲染不同样式：
 * - not_found / uninitialized → 蓝色 info 提示（正常情况，不报错）
 * - parse_error / validation_error → 红色错误（附带具体错误信息）
 * - stale → 黄色警告（热重载失败，使用旧配置）
 * - loaded → 不渲染
 */
export function ConfigStatusBanner({ status, errorMessage }: ConfigStatusBannerProps) {
  if (status === 'loaded') return null

  // ── 未配置 / 初始化中：友好 info 提示 ────────────────────────────────────
  if (status === 'not_found' || status === 'uninitialized') {
    return (
      <div className="mb-4 rounded-lg border border-blue-200 bg-blue-50 p-4 dark:border-blue-900 dark:bg-blue-950">
        <div className="flex items-center gap-2">
          <svg
            className="h-5 w-5 shrink-0 text-blue-500"
            viewBox="0 0 20 20"
            fill="currentColor"
          >
            <path
              fillRule="evenodd"
              d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a.75.75 0 000 1.5h.253a.25.25 0 01.244.304l-.459 2.066A1.75 1.75 0 0010.747 15H11a.75.75 0 000-1.5h-.253a.25.25 0 01-.244-.304l.459-2.066A1.75 1.75 0 009.253 9H9z"
              clipRule="evenodd"
            />
          </svg>
          <p className="text-sm font-medium text-blue-800 dark:text-blue-200">
            尚未加载配置文件
          </p>
        </div>
        <p className="mt-1 text-sm text-blue-600 dark:text-blue-400">
          请参考 <code className="rounded bg-blue-100 px-1 dark:bg-blue-900">config.example.toml</code> 创建{' '}
          <code className="rounded bg-blue-100 px-1 dark:bg-blue-900">config.toml</code>，服务将自动加载。
        </p>
      </div>
    )
  }

  // ── Stale：黄色警告 ───────────────────────────────────────────────────────
  if (status === 'stale') {
    return (
      <div className="mb-4 rounded-lg border border-yellow-300 bg-yellow-50 p-4 dark:border-yellow-900 dark:bg-yellow-950">
        <div className="flex items-center gap-2">
          <svg
            className="h-5 w-5 shrink-0 text-yellow-500"
            viewBox="0 0 20 20"
            fill="currentColor"
          >
            <path
              fillRule="evenodd"
              d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495zM10 5a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-3.5A.75.75 0 0110 5zm0 9a1 1 0 100-2 1 1 0 000 2z"
              clipRule="evenodd"
            />
          </svg>
          <p className="text-sm font-medium text-yellow-800 dark:text-yellow-200">
            配置热重载失败，当前使用上次有效配置
          </p>
        </div>
        {errorMessage && (
          <p className="mt-1 text-sm text-yellow-700 dark:text-yellow-300">
            {errorMessage}
          </p>
        )}
      </div>
    )
  }

  // ── Parse error / Validation error：红色错误 ──────────────────────────────
  const title =
    status === 'parse_error' ? '配置文件语法错误' : '配置文件校验失败'

  return (
    <div className="mb-4 rounded-lg border border-red-300 bg-red-50 p-4 dark:border-red-900 dark:bg-red-950">
      <div className="flex items-center gap-2">
        <svg
          className="h-5 w-5 shrink-0 text-red-500"
          viewBox="0 0 20 20"
          fill="currentColor"
        >
          <path
            fillRule="evenodd"
            d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.28 7.22a.75.75 0 00-1.06 1.06L8.94 10l-1.72 1.72a.75.75 0 101.06 1.06L10 11.06l1.72 1.72a.75.75 0 101.06-1.06L11.06 10l1.72-1.72a.75.75 0 00-1.06-1.06L10 8.94 8.28 7.22z"
            clipRule="evenodd"
          />
        </svg>
        <p className="text-sm font-medium text-red-800 dark:text-red-200">{title}</p>
      </div>
      {errorMessage && (
        <p className="mt-1 whitespace-pre-wrap text-sm text-red-600 dark:text-red-400">
          {errorMessage}
        </p>
      )}
    </div>
  )
}

/**
 * @deprecated 请使用 ConfigStatusBanner
 */
export const ConfigErrorBanner = ConfigStatusBanner
