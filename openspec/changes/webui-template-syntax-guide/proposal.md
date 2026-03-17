## Why

当前 WebUI 的 `/debug/functions` 页面仅展示内置函数参考，缺少 Jinja2（Nunjucks）模板的常见语法指南。用户编写 webhook 通知模板时，需要频繁查阅变量输出、数组取值、条件判断、循环、过滤器等基础语法，但目前没有一个集中的、基于真实 GitLab webhook 数据的语法参考页面。

## What Changes

- 将 `/debug/functions`（内置函数参考）页面改造为 `/debug/syntax`（模板语法手册）
- 新增"常见语法"板块，包含 5 个语法条目：变量输出、数组取值、条件判断、数组循环、过滤器管道
- 所有语法示例使用真实的 GitLab 17.5 webhook 数据字段路径
- 仅展示 Jinja2（Nunjucks）模板语法，不展示 JS 模板语法
- "内置函数"板块保留，作为手册的第二个分区
- 左侧目录按"常见语法 / 内置函数"两个分组展示
- 调试器页面入口按钮从"内置函数"改为"语法手册"，链接更新为 `/debug/syntax`
- 删除旧的 `/debug/functions` 路由

## Capabilities

### New Capabilities
- `template-syntax-guide`: 模板语法手册页面，包含常见语法（静态数据）与内置函数（动态加载）的双分区展示

### Modified Capabilities

## Impact

- `src/app/debug/functions/page.tsx` — 删除，用新页面替代
- `src/app/debug/syntax/page.tsx` — 新建，模板语法手册页面
- `src/app/debug/page.tsx` — 修改入口链接文案和 href
- `src/app/api/debug/functions/route.ts` — 保持不变（新页面继续消费此 API）
