## ADDED Requirements

### Requirement: 页面路由与基础布局
页面 SHALL 挂载在 `/debug/syntax` 路由下，使用 `'use client'` 客户端组件。页面 SHALL 采用双栏布局：左侧固定导航目录、右侧滚动内容区。页面标题 SHALL 为"模板语法手册"。

#### Scenario: 访问页面
- **WHEN** 用户访问 `/debug/syntax`
- **THEN** 页面渲染双栏布局，标题为"模板语法手册"

#### Scenario: 旧路由删除
- **WHEN** 用户访问 `/debug/functions`
- **THEN** 返回 404（旧页面已删除）

### Requirement: 左侧目录按分组导航
左侧导航 SHALL 按两个分组展示条目："常见语法"和"内置函数"。每个分组 SHALL 有分组标题。点击目录条目 SHALL 平滑滚动到对应的内容区域。当前可见区域对应的目录条目 SHALL 被高亮。

#### Scenario: 目录分组展示
- **WHEN** 页面加载完成
- **THEN** 左侧目录展示"常见语法"分组（5 个条目：变量输出、数组取值、条件判断、数组循环、过滤器管道）和"内置函数"分组（7 个条目）

#### Scenario: 点击目录条目
- **WHEN** 用户点击目录中的"条件判断"
- **THEN** 右侧内容区平滑滚动到"条件判断"章节

#### Scenario: 滚动高亮
- **WHEN** 用户滚动到"数组循环"章节区域
- **THEN** 左侧目录中"数组循环"条目被高亮

### Requirement: 常见语法板块内容
常见语法板块 SHALL 包含以下 5 个语法条目，每个条目以卡片形式展示标题、简要描述和多个代码示例。

#### Scenario: 变量输出
- **WHEN** 用户查看"变量输出"条目
- **THEN** 展示基础变量输出（`{{ object_kind }}`）、嵌套属性（`{{ user.name }}`、`{{ project.path_with_namespace }}`）、深层嵌套（`{{ commit.author.name }}`）等示例，所有字段路径来自 GitLab 17.5 webhook 数据

#### Scenario: 数组取值
- **WHEN** 用户查看"数组取值"条目
- **THEN** 展示按索引取值（`{{ builds[0].name }}`）、first/last 过滤器（`{{ object_attributes.stages | first }}`）等示例

#### Scenario: 条件判断
- **WHEN** 用户查看"条件判断"条目
- **THEN** 展示 if/elif/else 条件（`{% if object_attributes.status == "failed" %}`）、存在性检查（`{% if object_attributes.description %}`）、布尔值判断等示例

#### Scenario: 数组循环
- **WHEN** 用户查看"数组循环"条目
- **THEN** 展示 for 循环（`{% for build in builds %}`）、loop.index 用法、嵌套属性循环等示例

#### Scenario: 过滤器管道
- **WHEN** 用户查看"过滤器管道"条目
- **THEN** 展示 join（`{{ stages | join(', ') }}`）、default、upper/lower、truncate、链式过滤器等示例

### Requirement: 内置函数板块保留
内置函数板块 SHALL 继续通过 `/api/debug/functions` 动态加载函数元数据，展示方式保持与原 `/debug/functions` 页面一致（签名、参数表格、返回值、示例）。

#### Scenario: 内置函数加载
- **WHEN** 页面加载完成
- **THEN** 从 API 加载 7 个内置函数的元数据并渲染

### Requirement: 仅展示 Jinja2 语法
页面 SHALL 仅展示 Jinja2（Nunjucks）模板语法。页面中 SHALL NOT 出现 JavaScript 模板引擎相关的语法说明。

#### Scenario: 无 JS 语法
- **WHEN** 用户浏览整个模板语法手册
- **THEN** 所有示例和说明均为 Jinja2 语法，无 JS 模板内容

### Requirement: 调试器页面入口更新
调试器页面（`/debug`）的入口按钮 SHALL 从"内置函数"改为"语法手册"，链接 href SHALL 从 `/debug/functions` 改为 `/debug/syntax`。

#### Scenario: 调试器入口
- **WHEN** 用户在模板调试器页面查看右上角导航
- **THEN** 显示"语法手册"按钮，点击后跳转到 `/debug/syntax`

### Requirement: 语法示例使用真实数据
所有语法示例中的字段路径 SHALL 来自 GitLab 17.5 版本的真实 webhook 数据结构（`webhook-samples/17.5/` 目录下的样本）。示例输出 SHALL 与这些样本数据中的实际值一致。

#### Scenario: 示例数据真实性
- **WHEN** 用户查看代码示例中的 `{{ user.name }}`
- **THEN** 预期输出显示 `Zhang San`（与 pipeline.success.json 中的 user.name 一致）
