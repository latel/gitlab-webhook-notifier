/**
 * 机器人注册中心
 *
 * 管理机器人类型 → 工厂函数的映射，用于根据配置创建机器人实例。
 */

import type { Bot, BotFactory } from './base'
import type { BotConfig } from '@/lib/config/types'
import { createLogger } from '@/lib/logger'

const logger = createLogger('bot-registry')

/** 已注册的机器人工厂映射 */
const factories = new Map<string, BotFactory>()

/**
 * 注册机器人工厂
 *
 * @param type - 机器人类型标识符
 * @param factory - 工厂函数
 */
export function registerBotFactory(type: string, factory: BotFactory): void {
  factories.set(type, factory)
  logger.debug(`Bot factory registered for type: ${type}`)
}

/**
 * 根据配置创建机器人实例
 *
 * @param config - 机器人配置
 * @returns 机器人实例
 * @throws 当类型未注册时抛错
 */
export function createBot(config: BotConfig): Bot {
  const factory = factories.get(config.type)
  if (!factory) {
    throw new Error(`Unknown bot type: ${config.type}. Registered types: ${[...factories.keys()].join(', ')}`)
  }
  return factory(config)
}

/**
 * 判断某类型是否已注册
 */
export function hasBotFactory(type: string): boolean {
  return factories.has(type)
}

/**
 * 获取已注册的所有机器人类型
 */
export function getRegisteredBotTypes(): string[] {
  return [...factories.keys()]
}

/**
 * 清空注册（测试用）
 */
export function clearBotFactories(): void {
  factories.clear()
}
