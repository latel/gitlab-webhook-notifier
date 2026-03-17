## Why

配置错误横幅对所有失败场景（文件不存在、TOML 语法错误、字段校验失败）均显示同一个红色报错，导致首次部署或开发环境中"尚未配置文件"这一正常情况被错误地呈现为系统故障。此外，整个配置加载链路缺少初始化入口（`instrumentation.ts`），导致 `currentConfig` 始终为 `null`，配置状态从未真正更新。

## What Changes

- **新增 `src/instrumentation.ts`**：Next.js 服务器端初始化入口，服务启动时调用 `startConfigWatcher`
- **重构 `loader.ts`**：新增 `tryLoadConfigDetailed()` 返回结构化 `ConfigLoadResult`，区分 4 种状态
- **重构 `watcher.ts`**：用 `ConfigState` 替换 `currentConfig: AppConfig | null`，新增 `getConfigState()`；热重载失败时记录 `stale` 状态而非静默保留
- **更新 `/api/stats` route**：`config.status` 替换 `config.loaded`，附带错误类型和消息
- **重构 `ConfigErrorBanner`（改名 `ConfigStatusBanner`）**：按状态渲染 4 种不同 UI（info tip / error / warning / 无）
- **更新 `page.tsx`（看板）**：传递完整配置状态给横幅组件
- **更新相关测试**：覆盖新的状态类型和行为

## Capabilities

### New Capabilities

- `config-status`：完整的结构化配置状态系统，区分"未找到文件"、"TOML 语法错误"、"字段校验失败"、"已加载"、"热重载失败（stale）"五种状态，并将状态从服务器端传递到前端 UI

### Modified Capabilities

（无现有 spec 级别的行为变更）

## Impact

- `src/instrumentation.ts`（新建）
- `src/lib/config/loader.ts`
- `src/lib/config/watcher.ts`
- `src/app/api/stats/route.ts`
- `src/app/page.tsx`
- `src/components/dashboard/config-error-banner.tsx`（改名/重写）
- `src/components/dashboard/index.ts`（导出更新）
- `__tests__/lib/config/loader.test.ts`
- 前端 `DashboardData` 类型定义
