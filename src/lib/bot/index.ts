/**
 * 机器人模块入口
 *
 * 统一初始化所有机器人工厂的注册。
 */

import { registerBotFactory } from './registry'
import { createQywxBot } from './qywx'

/** 注册所有内置机器人工厂 */
export function initBotFactories(): void {
  registerBotFactory('qywx', createQywxBot)
  // 后续扩展其他机器人类型:
  // registerBotFactory('feishu', createFeishuBot)
  // registerBotFactory('dingtalk', createDingtalkBot)
  // registerBotFactory('slack', createSlackBot)
}

export { createBot, hasBotFactory, getRegisteredBotTypes, clearBotFactories } from './registry'
export type { Bot, BotSendResult, BotFactory } from './base'
