import { describe, it, expect } from 'vitest'
import { validateConfig, normalizeConfig, ConfigValidationError } from '@/lib/config/schema'

describe('Config Schema', () => {
  describe('validateConfig', () => {
    it('should accept a valid full config', () => {
      const config = {
        server: { port: 3000, log_level: 'info', log_dir: './logs' },
        projects: {
          'mygroup/myproject': {
            token: 'secret-token',
            bots: [
              {
                type: 'qywx',
                id: 'qywxbot_text',
                name: 'CI通知',
                webhook_url: 'https://example.com/webhook',
              },
            ],
          },
        },
      }
      expect(() => validateConfig(config)).not.toThrow()
    })

    it('should accept config without server section', () => {
      const config = {
        projects: {
          'mygroup/myproject': {
            token: 'secret-token',
            bots: [],
          },
        },
      }
      expect(() => validateConfig(config)).not.toThrow()
    })

    it('should accept config without projects section', () => {
      const config = { server: { port: 8080 } }
      expect(() => validateConfig(config)).not.toThrow()
    })

    it('should reject null config', () => {
      expect(() => validateConfig(null)).toThrow(ConfigValidationError)
    })

    it('should reject non-object config', () => {
      expect(() => validateConfig('string')).toThrow(ConfigValidationError)
    })
  })

  describe('server validation', () => {
    it('should reject port below 1', () => {
      const config = { server: { port: 0 } }
      expect(() => validateConfig(config)).toThrow(/port/)
    })

    it('should reject port above 65535', () => {
      const config = { server: { port: 70000 } }
      expect(() => validateConfig(config)).toThrow(/port/)
    })

    it('should reject non-integer port', () => {
      const config = { server: { port: 3000.5 } }
      expect(() => validateConfig(config)).toThrow(/port/)
    })

    it('should reject invalid log_level', () => {
      const config = { server: { log_level: 'verbose' } }
      expect(() => validateConfig(config)).toThrow(/log_level/)
    })

    it('should accept all valid log levels', () => {
      for (const level of ['trace', 'debug', 'info', 'warn', 'error']) {
        expect(() => validateConfig({ server: { log_level: level } })).not.toThrow()
      }
    })
  })

  describe('project validation', () => {
    it('should accept project without token (token is optional)', () => {
      const config = {
        projects: { 'mygroup/myproject': { bots: [] } },
      }
      expect(() => validateConfig(config)).not.toThrow()
    })

    it('should accept project with minimum fields', () => {
      const config = {
        projects: {
          'mygroup/myproject': { token: 'secret', bots: [] },
        },
      }
      expect(() => validateConfig(config)).not.toThrow()
    })

    it('should accept project with numeric ID key', () => {
      const config = {
        projects: {
          42: { token: 'secret', bots: [] },
        },
      }
      expect(() => validateConfig(config)).not.toThrow()
    })
  })

  describe('bot validation', () => {
    const makeConfig = (bots: unknown[]) => ({
      projects: { 'g/p': { token: 'secret', bots } },
    })

    it('should reject bot without type', () => {
      expect(() =>
        validateConfig(makeConfig([{ webhook_url: 'https://example.com' }])),
      ).toThrow(/type/)
    })

    it('should reject bot without webhook_url', () => {
      expect(() =>
        validateConfig(makeConfig([{ type: 'qywx' }])),
      ).toThrow(/webhook_url/)
    })

    it('should reject unsupported bot type', () => {
      expect(() =>
        validateConfig(
          makeConfig([{ type: 'unknown', webhook_url: 'https://example.com' }]),
        ),
      ).toThrow(/not supported/)
    })

    it('should accept all supported bot types', () => {
      for (const type of ['qywx', 'feishu', 'dingtalk', 'slack', 'telegram', 'discord', 'email', 'webhook']) {
        expect(() =>
          validateConfig(
            makeConfig([{ type, name: 'test', webhook_url: 'https://example.com' }]),
          ),
        ).not.toThrow()
      }
    })

    it('should reject bot id with uppercase letters', () => {
      expect(() =>
        validateConfig(
          makeConfig([{ type: 'qywx', id: 'MyBot', name: 'test', webhook_url: 'https://example.com' }]),
        ),
      ).toThrow(/invalid/)
    })

    it('should reject bot id starting with a digit', () => {
      expect(() =>
        validateConfig(
          makeConfig([{ type: 'qywx', id: '1bot', name: 'test', webhook_url: 'https://example.com' }]),
        ),
      ).toThrow(/invalid/)
    })

    it('should reject bot id conflicting with reserved modifier', () => {
      expect(() =>
        validateConfig(
          makeConfig([{ type: 'qywx', id: 'qywx', name: 'test', webhook_url: 'https://example.com' }]),
        ),
      ).toThrow(/reserved modifier/)
    })

    it('should reject bot id "markdown"', () => {
      expect(() =>
        validateConfig(
          makeConfig([{ type: 'qywx', id: 'markdown', name: 'test', webhook_url: 'https://example.com' }]),
        ),
      ).toThrow(/reserved modifier/)
    })

    it('should reject duplicate bot ids within same project', () => {
      expect(() =>
        validateConfig(
          makeConfig([
            { type: 'qywx', id: 'bot_a', name: 'a', webhook_url: 'https://a.com' },
            { type: 'qywx', id: 'bot_a', name: 'b', webhook_url: 'https://b.com' },
          ]),
        ),
      ).toThrow(/duplicated/)
    })

    it('should allow same bot id in different projects', () => {
      const config = {
        projects: {
          'g/p1': {
            token: 'secret1',
            bots: [{ type: 'qywx', id: 'bot_a', name: 'a', webhook_url: 'https://a.com' }],
          },
          'g/p2': {
            token: 'secret2',
            bots: [{ type: 'qywx', id: 'bot_a', name: 'b', webhook_url: 'https://b.com' }],
          },
        },
      }
      expect(() => validateConfig(config)).not.toThrow()
    })

    it('should accept valid bot id', () => {
      expect(() =>
        validateConfig(
          makeConfig([
            { type: 'qywx', id: 'qywxbot_md', name: 'test', webhook_url: 'https://example.com' },
          ]),
        ),
      ).not.toThrow()
    })
  })

  describe('defaults validation', () => {
    it('should accept valid [defaults] section', () => {
      const config = {
        defaults: { gitlab_url: 'https://git.example.com', notification_path: '.gitlab/notif' },
        projects: {},
      }
      expect(() => validateConfig(config)).not.toThrow()
    })

    it('should accept [defaults] with partial fields', () => {
      const config = {
        defaults: { gitlab_url: 'https://git.example.com' },
        projects: {},
      }
      expect(() => validateConfig(config)).not.toThrow()
    })

    it('should reject [defaults].gitlab_url of non-string type', () => {
      const config = { defaults: { gitlab_url: 123 } }
      expect(() => validateConfig(config)).toThrow(/defaults\.gitlab_url/)
    })

    it('should reject [defaults].notification_path of non-string type', () => {
      const config = { defaults: { notification_path: true } }
      expect(() => validateConfig(config)).toThrow(/defaults\.notification_path/)
    })

    it('should reject [defaults] as non-object', () => {
      const config = { defaults: 'not-an-object' }
      expect(() => validateConfig(config)).toThrow(/\[defaults\]/)
    })
  })

  describe('normalizeConfig', () => {
    it('should fill default server values', () => {
      const config = normalizeConfig({})
      expect(config.server.port).toBe(3000)
      expect(config.server.log_level).toBe('info')
      expect(config.server.log_dir).toBe('./logs')
    })

    it('should preserve provided server values', () => {
      const config = normalizeConfig({
        server: { port: 8080, log_level: 'debug', log_dir: '/var/log' },
      })
      expect(config.server.port).toBe(8080)
      expect(config.server.log_level).toBe('debug')
      expect(config.server.log_dir).toBe('/var/log')
    })

    it('should normalize project bots', () => {
      const config = normalizeConfig({
        projects: {
          'g/p': {
            token: 'secret',
            bots: [
              { type: 'qywx', id: 'bot1', name: 'Bot 1', webhook_url: 'https://a.com' },
              { type: 'qywx', name: 'Bot 2', webhook_url: 'https://b.com' },
            ],
          },
        },
      })

      expect(config.projects['g/p'].bots).toHaveLength(2)
      expect(config.projects['g/p'].bots[0].id).toBe('bot1')
      expect(config.projects['g/p'].bots[1].id).toBeUndefined()
    })

    it('should default empty projects if not provided', () => {
      const config = normalizeConfig({})
      expect(Object.keys(config.projects)).toHaveLength(0)
    })

    it('should store [defaults] in config.defaults', () => {
      const config = normalizeConfig({
        defaults: { gitlab_url: 'https://git.example.com', notification_path: '.gitlab/notif' },
      })
      expect(config.defaults?.gitlab_url).toBe('https://git.example.com')
      expect(config.defaults?.notification_path).toBe('.gitlab/notif')
    })

    it('should inherit gitlab_url from defaults when project does not specify it', () => {
      const config = normalizeConfig({
        defaults: { gitlab_url: 'https://git.example.com' },
        projects: { 'g/p': { bots: [] } },
      })
      expect(config.projects['g/p'].gitlab_url).toBe('https://git.example.com')
    })

    it('should inherit notification_path from defaults when project does not specify it', () => {
      const config = normalizeConfig({
        defaults: { notification_path: '.gitlab/notif' },
        projects: { 'g/p': { bots: [] } },
      })
      expect(config.projects['g/p'].notification_path).toBe('.gitlab/notif')
    })

    it('should let project-level gitlab_url override defaults', () => {
      const config = normalizeConfig({
        defaults: { gitlab_url: 'https://default.example.com' },
        projects: { 'g/p': { gitlab_url: 'https://project.example.com', bots: [] } },
      })
      expect(config.projects['g/p'].gitlab_url).toBe('https://project.example.com')
    })

    it('should let project-level notification_path override defaults', () => {
      const config = normalizeConfig({
        defaults: { notification_path: '.gitlab/default' },
        projects: { 'g/p': { notification_path: '.gitlab/custom', bots: [] } },
      })
      expect(config.projects['g/p'].notification_path).toBe('.gitlab/custom')
    })
  })

  describe('ConfigValidationError', () => {
    it('should contain all error messages', () => {
      const errors = ['error 1', 'error 2']
      const err = new ConfigValidationError(errors)
      expect(err.errors).toEqual(errors)
      expect(err.message).toContain('error 1')
      expect(err.message).toContain('error 2')
      expect(err.name).toBe('ConfigValidationError')
    })
  })
})
