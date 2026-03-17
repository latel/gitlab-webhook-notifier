## Context

当前配置加载链路存在两个独立但相关的问题：

1. **配置从未初始化**：`startConfigWatcher()` 没有调用方，`currentConfig` 始终为 `null`，API stats 中 `config.loaded` 永远是 `false`
2. **错误信息在链路中被抹掉**：`tryLoadConfig()` 把 3 种不同错误（文件不存在、TOML 语法错误、字段校验失败）全部折叠成 `null`，导致前端横幅只能显示同一条硬编码的红色报错

关键链路：
```
loadConfig() → 3 种异常 → tryLoadConfig() → null → watcher.currentConfig → /api/stats (loaded: bool) → ConfigErrorBanner (visible: bool)
```

## Goals / Non-Goals

**Goals:**
- 服务器启动时自动加载配置（instrumentation.ts）
- 区分 5 种配置状态：`loaded` / `not_found` / `parse_error` / `validation_error` / `stale`
- 将状态和错误详情贯通从 loader 到前端 UI 的整个链路
- 前端按状态渲染不同样式：info tip（未找到） / error（语法/校验错误） / warning（stale） / 无（已加载）
- 热重载失败时改为 `stale` 状态（保留旧配置 + 显示警告）而非静默保留

**Non-Goals:**
- 不修改配置文件格式或验证逻辑
- 不自动修复配置错误
- 不支持多配置文件

## Decisions

### 决策 1：新增 `tryLoadConfigDetailed()` 而非修改 `tryLoadConfig()`

`tryLoadConfig()` 被测试和 watcher 直接使用，修改其签名会破坏现有合约。采用**新增函数**的方式：
- `tryLoadConfig()` 保留原有 `AppConfig | null` 签名（现有调用方不受影响）
- 新增 `tryLoadConfigDetailed()` 返回 `ConfigLoadResult` 联合类型

`ConfigLoadResult` 定义：
```typescript
type ConfigLoadResult =
  | { status: 'loaded'; config: AppConfig }
  | { status: 'not_found'; path: string }
  | { status: 'parse_error'; message: string }
  | { status: 'validation_error'; errors: string[] }
```

### 决策 2：`ConfigState` 替换 `currentConfig: AppConfig | null`

watcher.ts 中将 module-level 变量从 `AppConfig | null` 改为 `ConfigState`：

```typescript
type ConfigState =
  | { status: 'uninitialized' }
  | { status: 'loaded'; config: AppConfig }
  | { status: 'not_found' }
  | { status: 'parse_error'; message: string }
  | { status: 'validation_error'; errors: string[] }
  | { status: 'stale'; config: AppConfig; errorType: 'parse_error' | 'validation_error' | 'not_found'; message: string }
```

`getCurrentConfig()` 保留：仍返回 `AppConfig | null`（有配置时返回，无则返回 null）。
新增 `getConfigState()`：返回完整 `ConfigState`。

### 决策 3：`startConfigWatcher` 支持无初始配置启动

当前签名要求传入 `initialConfig: AppConfig`（已加载的配置），调用方必须先自行加载。
改为内部自己调用 `tryLoadConfigDetailed()`，调用方只需传配置文件路径。
同时移除对 `initialConfig` 参数的依赖。

### 决策 4：`/api/stats` 返回结构化 `config` 字段

```typescript
// 旧
config: { loaded: boolean, ... }

// 新
config: {
  status: 'loaded' | 'not_found' | 'parse_error' | 'validation_error' | 'stale' | 'uninitialized'
  errorMessage?: string   // parse_error / validation_error / stale 时有值
  ...
}
```

### 决策 5：`ConfigErrorBanner` 改名为 `ConfigStatusBanner`

组件已不局限于"显示错误"，命名需反映新职责。为了向后兼容导出，在 `index.ts` 中同时导出新旧名称（旧名称标记为 deprecated）。

## Risks / Trade-offs

- **[风险] `startConfigWatcher` 签名变更** → 通过让 watcher 内部负责初始化，移除 `initialConfig` 参数。由于这是项目内部函数（无外部调用），影响可控。
- **[风险] `instrumentation.ts` 在开发模式下可能多次执行** → 使用 `process.env.NEXT_RUNTIME === 'nodejs'` guard，避免在 Edge Runtime 下执行文件系统操作。
- **[Trade-off] 保留 `tryLoadConfig()`** → 现有测试无需修改，但代码中存在两个相似函数。接受这种冗余以减少变更范围。
