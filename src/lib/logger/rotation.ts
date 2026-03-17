import { createStream, type Options as RfsOptions } from 'rotating-file-stream'
import fs from 'fs'
import path from 'path'

/**
 * 创建按日轮转的日志写入流
 *
 * 日志文件名格式: app-YYYY-MM-DD.log
 * 每天自动轮转到新文件
 */
export function createRotatingStream(logDir: string) {
  // 确保日志目录存在
  if (!fs.existsSync(logDir)) {
    fs.mkdirSync(logDir, { recursive: true })
  }

  const generator = (time: number | Date | null): string => {
    if (!time) return 'app.log'

    const date = time instanceof Date ? time : new Date(time)
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return `app-${year}-${month}-${day}.log`
  }

  const options: RfsOptions = {
    interval: '1d',
    path: logDir,
  }

  return createStream(generator, options)
}

/**
 * 获取当天的日志文件路径
 */
export function getTodayLogPath(logDir: string): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return path.join(logDir, `app-${year}-${month}-${day}.log`)
}
