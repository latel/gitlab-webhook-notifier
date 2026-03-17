## Context

当前 `/debug/functions` 页面是一个纯"内置函数参考"页面，采用双栏布局（左侧函数目录 + 右侧函数详情卡片），通过 `/api/debug/functions` 动态加载函数元数据。

现在需要将其扩展为"模板语法手册"，在内置函数之前新增"常见语法"板块，覆盖 Jinja2 基础语法。页面路由从 `/debug/functions` 迁移到 `/debug/syntax`。

技术栈：Next.js App Router + Tailwind CSS + TypeScript，页面为 `'use client'` 组件。

## Goals / Non-Goals

**Goals:**
- 提供一个仅面向 Jinja2（Nunjucks）语法的完整参考页面
- 覆盖 5 个常见语法：变量输出、数组取值、条件判断、数组循环、过滤器管道
- 所有示例使用 GitLab 17.5 真实 webhook 字段路径
- 保留现有内置函数展示，作为手册的第二分区
- 左侧目录按"常见语法 / 内置函数"两个分组导航

**Non-Goals:**
- 不展示 JS 模板引擎语法
- 不做全面的 Nunjucks 语法教程（只覆盖 webhook 模板场景最常用的语法）
- 不修改 `/api/debug/functions` API
- 不修改内置函数的元数据结构

## Decisions

### 1. 常见语法数据：静态写在页面组件内

**选择**: 将 5 条语法条目定义为 TypeScript 常量数组，直接写在 `page.tsx` 中。

**理由**: 常见语法都是 Nunjucks 语言层面固定不变的，不需要动态加载。条目数量少（5 条），不值得为此创建 API 端点或独立数据文件。

**备选**: 抽到独立 `.ts` 数据文件 → 过度工程化，当前规模不需要。

### 2. 语法条目结构

每条语法条目的类型：

```typescript
interface SyntaxItem {
  id: string           // 锚点 ID，如 "variable-output"
  title: string        // 显示标题，如 "变量输出"
  description: string  // 简要说明
  examples: Array<{
    title: string      // 示例小标题
    code: string       // Jinja2 代码（可多行）
    output?: string    // 预期输出（可选）
    note?: string      // 注释说明（可选）
  }>
}
```

与函数元数据（`FunctionMeta`）的区别：没有参数表格和返回值，改为多个带注释的代码片段。

### 3. 路由变更：`/debug/syntax` 替代 `/debug/functions`

**选择**: 创建 `src/app/debug/syntax/page.tsx` 作为新页面，删除旧的 `src/app/debug/functions/page.tsx`。

**理由**: 语法手册是内置函数页面的超集，不需要保留两个页面，也不需要永久重定向（这是内部调试工具，没有外部链接）。

### 4. 左侧目录分组展示

目录按两个分组渲染：
- **常见语法**（静态条目，`SyntaxItem[]`）
- **内置函数**（动态加载，`FunctionMeta[]`）

两组之间用分组标题（如 `text-xs uppercase tracking-wider`）视觉区分。IntersectionObserver 同时监听两组的 section 元素。

### 5. 页面 UI 样式

复用现有 functions 页面的双栏布局和暗色主题样式。语法条目的卡片样式与函数卡片保持一致（`rounded-lg border bg-white dark:bg-zinc-900`），但内部结构不同：语法卡片展示多个代码块 + 注释，函数卡片展示签名 + 参数表 + 示例。

## Risks / Trade-offs

- **[内容维护]** 常见语法条目硬编码在组件中，后续新增/修改需要改代码 → 当前只有 5 条，维护成本极低，可接受
- **[路由断裂]** 删除 `/debug/functions` 后旧书签失效 → 内部调试工具，无外部流量，可接受
