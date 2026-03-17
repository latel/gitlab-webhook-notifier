import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { createLogger, initLogger, updateLogLevel, getLoggerConfig, ModuleLogger } from '@/lib/logger'
import type { LogLevel } from '@/lib/logger'

// mock rotating-file-stream，避免测试时写文件
vi.mock('rotating-file-stream', () => ({
  createStream: vi.fn(() => {
    const { Writable } = require('stream')
    return new Writable({
      write(_chunk: Buffer, _encoding: string, callback: () => void) {
        callback()
      },
    })
  }),
}))

// mock pino transport，避免 worker thread 启动
vi.mock('pino', async (importOriginal) => {
  const actual = await importOriginal<typeof import('pino')>()

  // 收集日志输出用于断言
  const logs: Array<{ level: string; msg: string; data?: Record<string, unknown> }> = []

  const mockPino = Object.assign(
    (...args: unknown[]) => {
      const instance = (actual.default as Function)(...args)
      return instance
    },
    actual.default,
  )

  return {
    ...actual,
    default: mockPino,
    __logs: logs,
  }
})

describe('Logger', () => {
  beforeEach(() => {
    // 每次测试前重新初始化
    initLogger({ level: 'trace', logDir: './.temp/test-logs' })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('createLogger', () => {
    it('should create a ModuleLogger instance', () => {
      const logger = createLogger('test-module')
      expect(logger).toBeInstanceOf(ModuleLogger)
    })

    it('should have all log level methods', () => {
      const logger = createLogger('test-module')
      expect(typeof logger.trace).toBe('function')
      expect(typeof logger.debug).toBe('function')
      expect(typeof logger.info).toBe('function')
      expect(typeof logger.warn).toBe('function')
      expect(typeof logger.error).toBe('function')
    })

    it('should not throw when logging messages', () => {
      const logger = createLogger('test-module')
      expect(() => logger.trace('trace message')).not.toThrow()
      expect(() => logger.debug('debug message')).not.toThrow()
      expect(() => logger.info('info message')).not.toThrow()
      expect(() => logger.warn('warn message')).not.toThrow()
      expect(() => logger.error('error message')).not.toThrow()
    })

    it('should not throw when logging with context data', () => {
      const logger = createLogger('webhook')
      expect(() =>
        logger.info('Received event', {
          projectId: 123,
          eventType: 'push',
          branch: 'main',
        }),
      ).not.toThrow()
    })
  })

  describe('initLogger', () => {
    it('should use default config when called without arguments', () => {
      initLogger()
      const config = getLoggerConfig()
      expect(config.level).toBe('info')
      expect(config.logDir).toBe('./logs')
    })

    it('should accept partial config', () => {
      initLogger({ level: 'debug' })
      const config = getLoggerConfig()
      expect(config.level).toBe('debug')
      expect(config.logDir).toBe('./logs')
    })

    it('should accept full config', () => {
      initLogger({ level: 'error', logDir: './.temp/custom-logs' })
      const config = getLoggerConfig()
      expect(config.level).toBe('error')
      expect(config.logDir).toBe('./.temp/custom-logs')
    })
  })

  describe('updateLogLevel', () => {
    it('should update the log level', () => {
      initLogger({ level: 'info' })
      updateLogLevel('debug')
      expect(getLoggerConfig().level).toBe('debug')
    })

    it('should support all log levels', () => {
      const levels: LogLevel[] = ['trace', 'debug', 'info', 'warn', 'error']
      for (const level of levels) {
        updateLogLevel(level)
        expect(getLoggerConfig().level).toBe(level)
      }
    })
  })
})
