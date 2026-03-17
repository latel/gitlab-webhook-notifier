## Why

模板调试器页面当前模板输入框使用固定的默认值，用户切换不同 Webhook 事件类型时模板内容不变，无法直观看到有意义的渲染结果。需要为每种事件类型和模板引擎提供示例模板，切换时自动填充，降低使用门槛，同时作为模板编写的参考范例。

## What Changes

- 新增 `webhook-template-sample/` 目录，按 `object_kind × engine` 存放示例模板文件（纯文本格式）
- 修改 `webhook-samples/index.json`，为每个 sample 增加 `templateKey` 字段，映射到示例模板的文件名前缀
- 新增或扩展 API 端点，支持加载示例模板文件内容
- 修改调试器页面 `src/app/debug/page.tsx`：切换 Webhook 示例或模板引擎时自动加载并覆盖模板输入框内容

## Capabilities

### New Capabilities
- `debug-template-samples`: 调试器示例模板管理，包括模板文件存储、API 加载、前端自动填充逻辑

### Modified Capabilities

## Impact

- `src/app/debug/page.tsx` — 调试器页面交互逻辑变更
- `src/app/api/debug/samples/route.ts` — API 扩展（新增模板加载参数）
- `webhook-samples/index.json` — 数据结构变更（增加 templateKey 字段）
- 新增 `webhook-template-sample/` 目录（14 个模板文件：7 种 object_kind × 2 引擎）
