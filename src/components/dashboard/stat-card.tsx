'use client'

/**
 * 统计卡片组件
 */
export function StatCard({
  title,
  value,
  subtitle,
  accent = false,
}: {
  title: string
  value: string | number
  subtitle?: string
  accent?: boolean
}) {
  return (
    <div
      className={`rounded-lg border p-4 ${
        accent
          ? 'border-blue-200 bg-blue-50 dark:border-blue-900 dark:bg-blue-950'
          : 'border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900'
      }`}
    >
      <p className="text-sm text-zinc-500 dark:text-zinc-400">{title}</p>
      <p className="mt-1 text-2xl font-semibold text-zinc-900 dark:text-zinc-50">
        {value}
      </p>
      {subtitle && (
        <p className="mt-1 text-xs text-zinc-400 dark:text-zinc-500">
          {subtitle}
        </p>
      )}
    </div>
  )
}
