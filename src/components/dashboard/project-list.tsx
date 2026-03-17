'use client'

/**
 * 项目列表组件
 */
export interface ProjectInfo {
  key: string
  botCount: number
  bots: { type: string; id?: string; name: string }[]
  notificationPath: string
}

export function ProjectList({ projects }: { projects: ProjectInfo[] }) {
  if (projects.length === 0) {
    return (
      <div className="rounded-lg border border-zinc-200 p-6 text-center text-zinc-400 dark:border-zinc-800 dark:text-zinc-500">
        暂无项目配置
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {projects.map((project) => (
        <div
          key={project.key}
          className="rounded-lg border border-zinc-200 p-4 dark:border-zinc-800"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-medium text-zinc-900 dark:text-zinc-100">
              {project.key}
            </h3>
            <span className="text-sm text-zinc-400">
              {project.botCount} 个机器人
            </span>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {project.bots.map((bot, i) => (
              <span
                key={i}
                className="inline-flex items-center rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
              >
                {bot.type}
                {bot.id && (
                  <span className="ml-1 text-zinc-400 dark:text-zinc-500">
                    ({bot.id})
                  </span>
                )}
              </span>
            ))}
          </div>
          <p className="mt-1 text-xs text-zinc-400">
            模板路径: {project.notificationPath}
          </p>
        </div>
      ))}
    </div>
  )
}
