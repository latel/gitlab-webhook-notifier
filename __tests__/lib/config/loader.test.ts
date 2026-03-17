import { describe, it, expect, vi, beforeEach } from 'vitest'
import fs from 'fs'
import { loadConfig, tryLoadConfig, tryLoadConfigDetailed } from '@/lib/config/loader'
import { ConfigValidationError } from '@/lib/config/schema'

// mock logger，避免测试时实际初始化日志系统
vi.mock('@/lib/logger', () => ({
  createLogger: () => ({
    trace: vi.fn(),
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  }),
}))

const VALID_TOML = `
[server]
port = 3000
log_level = "info"
log_dir = "./logs"

[projects."mygroup/myproject"]
token = "secret-token"
gitlab_url = "https://gitlab.example.com"
gitlab_token = "glpat-xxx"

[[projects."mygroup/myproject".bots]]
type = "qywx"
id = "qywxbot_md"
name = "CI通知"
webhook_url = "https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=xxx"
`

const INVALID_TOML = `
[server
port = abc
`

const INVALID_CONFIG_TOML = `
[server]
port = 99999

[projects."g/p"]
# 缺少 token
`

describe('Config Loader', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  describe('loadConfig', () => {
    it('should load and parse valid TOML config', () => {
      vi.spyOn(fs, 'existsSync').mockReturnValue(true)
      vi.spyOn(fs, 'readFileSync').mockReturnValue(VALID_TOML)

      const config = loadConfig('/fake/config.toml')
      expect(config.server.port).toBe(3000)
      expect(config.server.log_level).toBe('info')
      expect(config.projects['mygroup/myproject']).toBeDefined()
      expect(config.projects['mygroup/myproject'].token).toBe('secret-token')
      expect(config.projects['mygroup/myproject'].bots).toHaveLength(1)
      expect(config.projects['mygroup/myproject'].bots[0].id).toBe('qywxbot_md')
    })

    it('should throw when config file does not exist', () => {
      vi.spyOn(fs, 'existsSync').mockReturnValue(false)
      expect(() => loadConfig('/fake/missing.toml')).toThrow(/not found/)
    })

    it('should throw on TOML syntax error', () => {
      vi.spyOn(fs, 'existsSync').mockReturnValue(true)
      vi.spyOn(fs, 'readFileSync').mockReturnValue(INVALID_TOML)
      expect(() => loadConfig('/fake/bad.toml')).toThrow(/TOML parse error/)
    })

    it('should throw on validation error', () => {
      vi.spyOn(fs, 'existsSync').mockReturnValue(true)
      vi.spyOn(fs, 'readFileSync').mockReturnValue(INVALID_CONFIG_TOML)
      expect(() => loadConfig('/fake/invalid.toml')).toThrow(ConfigValidationError)
    })
  })

  describe('tryLoadConfig', () => {
    it('should return config on success', () => {
      vi.spyOn(fs, 'existsSync').mockReturnValue(true)
      vi.spyOn(fs, 'readFileSync').mockReturnValue(VALID_TOML)

      const config = tryLoadConfig('/fake/config.toml')
      expect(config).not.toBeNull()
      expect(config!.server.port).toBe(3000)
    })

    it('should return null on failure', () => {
      vi.spyOn(fs, 'existsSync').mockReturnValue(false)
      const config = tryLoadConfig('/fake/missing.toml')
      expect(config).toBeNull()
    })

    it('should return null on validation error', () => {
      vi.spyOn(fs, 'existsSync').mockReturnValue(true)
      vi.spyOn(fs, 'readFileSync').mockReturnValue(INVALID_CONFIG_TOML)
      const config = tryLoadConfig('/fake/invalid.toml')
      expect(config).toBeNull()
    })
  })

  describe('tryLoadConfigDetailed', () => {
    it('should return loaded status with config on success', () => {
      vi.spyOn(fs, 'existsSync').mockReturnValue(true)
      vi.spyOn(fs, 'readFileSync').mockReturnValue(VALID_TOML)

      const result = tryLoadConfigDetailed('/fake/config.toml')
      expect(result.status).toBe('loaded')
      if (result.status === 'loaded') {
        expect(result.config.server.port).toBe(3000)
        expect(result.config.projects['mygroup/myproject']).toBeDefined()
      }
    })

    it('should return not_found status when file does not exist', () => {
      vi.spyOn(fs, 'existsSync').mockReturnValue(false)

      const result = tryLoadConfigDetailed('/fake/missing.toml')
      expect(result.status).toBe('not_found')
      if (result.status === 'not_found') {
        expect(result.path).toBe('/fake/missing.toml')
      }
    })

    it('should return parse_error status on TOML syntax error', () => {
      vi.spyOn(fs, 'existsSync').mockReturnValue(true)
      vi.spyOn(fs, 'readFileSync').mockReturnValue(INVALID_TOML)

      const result = tryLoadConfigDetailed('/fake/bad.toml')
      expect(result.status).toBe('parse_error')
      if (result.status === 'parse_error') {
        expect(result.message).toMatch(/TOML parse error/)
      }
    })

    it('should return validation_error status with errors array on schema failure', () => {
      vi.spyOn(fs, 'existsSync').mockReturnValue(true)
      vi.spyOn(fs, 'readFileSync').mockReturnValue(INVALID_CONFIG_TOML)

      const result = tryLoadConfigDetailed('/fake/invalid.toml')
      expect(result.status).toBe('validation_error')
      if (result.status === 'validation_error') {
        expect(Array.isArray(result.errors)).toBe(true)
        expect(result.errors.length).toBeGreaterThan(0)
      }
    })
  })
})
