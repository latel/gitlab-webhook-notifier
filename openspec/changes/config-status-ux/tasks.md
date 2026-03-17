## 1. loader.ts — 新增结构化加载函数

- [x] 1.1 在 `src/lib/config/loader.ts` 中定义并导出 `ConfigLoadResult` 联合类型
- [x] 1.2 实现 `tryLoadConfigDetailed()` 函数，复用 `loadConfig()` 逻辑，捕获 3 种错误并返回对应 `ConfigLoadResult`

## 2. watcher.ts — ConfigState 替换 currentConfig

- [x] 2.1 在 `src/lib/config/watcher.ts` 中定义 `ConfigState` 联合类型（含 uninitialized / loaded / not_found / parse_error / validation_error / stale）
- [x] 2.2 将 module-level `currentConfig: AppConfig | null` 替换为 `configState: ConfigState`（初始值 `{ status: 'uninitialized' }`）
- [x] 2.3 修改 `startConfigWatcher()` 签名：移除 `initialConfig: AppConfig` 参数，改为内部调用 `tryLoadConfigDetailed()` 初始化状态
- [x] 2.4 修改 watcher 的文件变更处理逻辑：使用 `tryLoadConfigDetailed()`，成功时置为 `loaded`，失败时置为 `stale`（保留旧配置）
- [x] 2.5 新增 `getConfigState(): ConfigState` 导出函数
- [x] 2.6 保持 `getCurrentConfig(): AppConfig | null` 兼容（从 configState 中提取 config 字段）

## 3. instrumentation.ts — 服务器启动初始化

- [x] 3.1 新建 `src/instrumentation.ts`，实现 `register()` 函数，在 `process.env.NEXT_RUNTIME === 'nodejs'` 时调用 `startConfigWatcher(configPath)`

## 4. /api/stats route — 返回结构化状态

- [x] 4.1 更新 `src/app/api/stats/route.ts`：导入 `getConfigState`，用 `configState.status` 替换 `!!config`，附带 `errorMessage` 字段（parse_error / validation_error / stale 时）
- [x] 4.2 更新 `DashboardData` 类型定义（在 `src/app/page.tsx` 中）：`config.loaded: boolean` 改为 `config.status: string` + 可选 `config.errorMessage?: string`

## 5. ConfigStatusBanner — 组件重写

- [x] 5.1 重写 `src/components/dashboard/config-error-banner.tsx`：改名为 `ConfigStatusBanner`，接收 `status` 和 `errorMessage` props，按状态渲染 info / error / warning / null，所有可见状态加 `mb-4`
- [x] 5.2 更新 `src/components/dashboard/index.ts`：导出 `ConfigStatusBanner`（同时为旧名 `ConfigErrorBanner` 保留兼容导出）
- [x] 5.3 更新 `src/app/page.tsx`：将 `<ConfigErrorBanner visible={...} />` 替换为 `<ConfigStatusBanner status={data?.config.status ?? 'uninitialized'} errorMessage={data?.config.errorMessage} />`

## 6. 测试更新

- [x] 6.1 更新 `__tests__/lib/config/loader.test.ts`：为 `tryLoadConfigDetailed()` 添加测试（4 种返回状态）
