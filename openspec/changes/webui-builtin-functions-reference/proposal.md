## Why

模板调试器页面 (`/debug`) 支持用户使用 Jinja2/JS 模板编写通知内容，但目前没有任何地方展示可用的内置函数（`duration_format`、`date_format`、`truncate` 等）。用户只能查阅源码才能知道有哪些工具函数和它们的参数签名，这对模板开发体验造成障碍。

## What Changes

- 新增 `/debug/functions` 页面，以左右双栏布局展示所有内置模板函数的文档和用法示例
  - 左侧：函数名目录（sticky），点击后页面自动滚动至对应函数详情
  - 右侧：每个函数的签名、描述、参数说明、示例代码和输出
- 模板调试器页面 (`/debug`) 页头区域增加链接跳转至内置函数参考页面
- 新增 API 路由 `/api/debug/functions`，从 `builtin-functions.ts` 动态提取函数元数据返回 JSON

## Capabilities

### New Capabilities
- `builtin-functions-page`: Web UI 内置函数参考页面，含目录导航、函数详情展示和 API 数据源

### Modified Capabilities

（无）

## Impact

- **新增文件**：`src/app/debug/functions/page.tsx`（页面组件）、`src/app/api/debug/functions/route.ts`（API 路由）
- **修改文件**：`src/app/debug/page.tsx`（增加跳转链接）
- **数据源**：`src/lib/template/builtin-functions.ts`（读取函数元数据，可能需要补充结构化元数据）
- **无 breaking change**，不影响现有 webhook 处理流程
