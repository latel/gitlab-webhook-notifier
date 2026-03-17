import path from 'path'

/**
 * Next.js Instrumentation Hook
 *
 * 在服务器启动时执行一次，负责初始化配置加载和文件监听。
 * 仅在 Node.js Runtime 下运行，不在 Edge Runtime 执行文件系统操作。
 *
 * @see https://nextjs.org/docs/app/building-your-application/optimizing/instrumentation
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') {
    return
  }

  const { startConfigWatcher } = await import('@/lib/config/watcher')

  const configPath = process.env.CONFIG_PATH
    ? path.resolve(process.env.CONFIG_PATH)
    : path.resolve(process.cwd(), 'config.toml')

  startConfigWatcher(configPath)
}
