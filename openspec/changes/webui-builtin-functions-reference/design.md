## Context

项目 Web UI 目前有两个页面：

- `/` — 系统状态看板（Dashboard）
- `/debug` — 模板调试器，支持输入 Webhook JSON + Jinja2/JS 模板进行渲染测试

模板引擎在 `src/lib/template/builtin-functions.ts` 中定义了 5 个内置函数（`duration_format`、`date_format`、`truncate`、`url_encode`、`json_dumps`），通过 `getBuiltinFunctions()` 统一注入。目前这些函数没有任何用户可见的文档页面，用户需要查看源码才能了解可用函数。

现有页面均为 Next.js App Router 的 `'use client'` 页面，采用 Tailwind CSS 做样式，整体风格为 zinc 色系的明暗主题。

## Goals / Non-Goals

**Goals:**
- 提供一个专门的内置函数参考页面（`/debug/functions`），方便模板作者快速查阅
- 左侧 sticky 目录、右侧详情的双栏布局，支持点击目录项平滑滚动至对应函数
- 函数元数据通过 API 端点动态获取，新增函数时无需手动维护前端页面
- 模板调试器页面增加跳转链接，方便在调试过程中查看可用函数

**Non-Goals:**
- 不提供在线执行/试用函数的交互功能（这属于调试器本身的职责）
- 不修改现有 `builtin-functions.ts` 的导出接口或运行时行为
- 不为 Nunjucks 原生过滤器（如 `upper`、`lower`）提供文档

## Decisions

### 1. 函数元数据采用静态 registry 而非 AST 解析

**选择**: 在 `builtin-functions.ts` 中新增 `getBuiltinFunctionsMeta()` 函数，返回每个内置函数的结构化元数据（名称、描述、参数列表、示例）。

**替代方案**: 通过 TypeScript AST / JSDoc 解析自动提取文档。

**理由**: 项目内置函数数量少（5 个），手动维护 registry 简单可靠，不引入额外依赖（如 `ts-morph`），且能精确控制输出格式。

### 2. 页面路由选择 `/debug/functions`

**选择**: 作为 `/debug` 路由下的子页面。

**替代方案**: 独立路由如 `/functions` 或 `/docs/functions`。

**理由**: 内置函数参考与模板调试器紧密相关，放在 `/debug` 下便于用户在调试时快速切换。Next.js App Router 下只需创建 `src/app/debug/functions/page.tsx`。

### 3. 页面布局采用 CSS scroll-margin + smooth scroll

**选择**: 每个函数详情区域设置 `id` 和 `scroll-margin-top`，左侧目录使用原生 `<a href="#fn-name">` + CSS `scroll-behavior: smooth`。

**替代方案**: 使用 `scrollIntoView()` API。

**理由**: 原生锚点链接更简洁，且可直接通过 URL hash 分享指向特定函数的链接。`scroll-margin-top` 防止固定头部遮挡。

### 4. API 路由 `/api/debug/functions`

**选择**: 新增 GET 端点返回函数元数据 JSON 数组。

**理由**: 与现有 `/api/debug/samples` 和 `/api/debug/render` 风格一致，前端通过 `fetch` 获取数据。

## Risks / Trade-offs

- **[元数据与实现不同步]** → 新增或修改内置函数时需同步更新 `getBuiltinFunctionsMeta()`。通过将 registry 和 `getBuiltinFunctions()` 放在同一文件来降低遗忘风险。
- **[函数数量增长]** → 当前 5 个函数，双栏布局完全足够。若未来大幅增加，可考虑分组/搜索，但目前不需要过度设计。
