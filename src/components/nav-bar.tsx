'use client'

/**
 * 全局导航栏组件
 *
 * 三个页面共享：看板、模板调试器、语法手册
 * 当前页面高亮显示，其余为普通链接样式
 */

interface NavItem {
  href: string
  label: string
}

const NAV_ITEMS: NavItem[] = [
  { href: '/', label: '看板' },
  { href: '/debug', label: '模板调试器' },
  { href: '/debug/syntax', label: '语法手册' },
]

export function NavBar({ currentPath }: { currentPath: string }) {
  return (
    <nav className="flex gap-2">
      {NAV_ITEMS.map((item) => {
        const isActive = item.href === currentPath
        return (
          <a
            key={item.href}
            href={item.href}
            className={`rounded-lg px-4 py-2 text-sm transition-colors ${
              isActive
                ? 'bg-zinc-900 font-medium text-white dark:bg-zinc-100 dark:text-zinc-900'
                : 'border border-zinc-300 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800'
            }`}
          >
            {item.label}
          </a>
        )
      })}
    </nav>
  )
}
