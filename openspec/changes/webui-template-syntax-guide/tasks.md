## 1. 常见语法数据定义

- [x] 1.1 在 `src/app/debug/syntax/page.tsx` 中定义 `SyntaxItem` 接口和 5 条常见语法静态数据（变量输出、数组取值、条件判断、数组循环、过滤器管道），所有示例使用 GitLab 17.5 webhook 真实字段路径和预期输出

## 2. 页面组件实现

- [x] 2.1 创建 `src/app/debug/syntax/page.tsx`，实现双栏布局（左侧固定导航 + 右侧内容区），页面标题为"模板语法手册"
- [x] 2.2 左侧目录按"常见语法"和"内置函数"两个分组渲染，带分组标题
- [x] 2.3 实现目录点击平滑滚动和 IntersectionObserver 滚动高亮（同时监听语法条目和函数条目）
- [x] 2.4 实现常见语法卡片渲染：标题 + 描述 + 多个代码示例（代码块 + 可选输出 + 可选注释）
- [x] 2.5 保留内置函数板块渲染逻辑（从 `/api/debug/functions` 加载，展示签名、参数表、返回值、示例）

## 3. 路由迁移与入口更新

- [x] 3.1 删除旧页面 `src/app/debug/functions/page.tsx`
- [x] 3.2 修改调试器页面 `src/app/debug/page.tsx` 入口按钮：文案从"内置函数"改为"语法手册"，href 从 `/debug/functions` 改为 `/debug/syntax`

## 4. 验证

- [x] 4.1 启动 dev server，验证 `/debug/syntax` 页面正常渲染，目录导航和滚动高亮正常工作
- [x] 4.2 验证 `/debug/functions` 返回 404，调试器页面入口按钮跳转正确
