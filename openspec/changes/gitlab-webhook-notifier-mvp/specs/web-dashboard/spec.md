## ADDED Requirements

### Requirement: 系统状态看板
系统 SHALL 在 Web UI 首页展示系统运行状态和统计数据。MUST 包含以下信息：
- 服务运行时长
- 已处理的 Webhook 事件总数（按事件类型分类）
- 已发送的通知消息总数（按机器人和项目分类）
- 消息发送成功率
- 已注册的项目列表和对应的机器人配置状态
- 配置文件加载状态（正常/错误）
- 当前活跃的速率限制队列状态

#### Scenario: 首页展示状态信息
- **WHEN** 用户访问系统首页 `/`
- **THEN** 页面显示所有统计数据和系统状态，数据自动刷新

#### Scenario: 服务刚启动
- **WHEN** 服务刚启动，无任何事件处理记录
- **THEN** 所有计数器显示为 0，运行时长从 0 开始计时

#### Scenario: 配置文件错误时的提示
- **WHEN** 配置文件热重载失败
- **THEN** 看板页面顶部显示醒目的配置错误提示，包含错误详情

### Requirement: 模板调试器
系统 SHALL 在 `/debug` 路径提供交互式模板调试器。调试器 MUST 提供：
- GitLab 版本选择器（仅列出系统当前支持的版本列表）
- Webhook 示例数据选择器（根据选中的 GitLab 版本加载对应示例）
- 模板输入框（支持 Jinja2 语法高亮）
- 实时渲染输出展示区
- 错误信息展示区

调试器的渲染流程 MUST 与真实 Webhook 处理走相同的 version-adapter 路径，确保调试结果与生产行为一致。

#### Scenario: 选择 GitLab 版本并加载示例数据
- **WHEN** 用户从 GitLab 版本下拉框选择 `17.0`，然后从事件类型下拉框选择 "Pipeline Success"
- **THEN** JSON 编辑器加载 `webhook-samples/17.0/pipeline.success.json` 示例数据

#### Scenario: 选择示例数据并渲染模板
- **WHEN** 用户已选择 GitLab 版本 `17.0` 和 "Pipeline Success" 示例数据，并在模板输入框中输入 `Pipeline {{ pipeline.status }}`
- **THEN** 系统先用 17.0 适配器将示例数据归一化到 Canonical Schema，再用模板引擎渲染，输出区域显示结果

#### Scenario: 模板语法错误提示
- **WHEN** 用户输入包含语法错误的模板 `{{ pipeline.status`
- **THEN** 错误信息区域显示具体的语法错误描述和行号

#### Scenario: 自定义 Webhook 数据
- **WHEN** 用户在示例数据区域手动编辑 JSON 数据
- **THEN** 模板使用编辑后的数据重新渲染

#### Scenario: 选择模板引擎类型
- **WHEN** 用户切换模板引擎类型为 JavaScript
- **THEN** 模板输入框切换为 JavaScript 语法模式，并使用 JS 引擎渲染

### Requirement: 内置 Webhook 示例数据
系统 SHALL 内置多种 GitLab Webhook 事件的示例 JSON 数据供调试器使用。示例数据 MUST 按 GitLab 版本隔离，每个支持版本维护一套完整的示例集。示例数据目录结构为 `webhook-samples/<version>/<event>.json`。每个版本的示例集 MUST 至少包含：
- Pipeline Hook（success、failed、running 状态）
- Job Hook（success、failed 状态）
- Push Hook
- Merge Request Hook（open、merge、close 状态）
- Tag Push Hook
- Note Hook

#### Scenario: 示例数据列表展示
- **WHEN** 用户打开调试器页面并选择了某个 GitLab 版本
- **THEN** 事件类型下拉框列出该版本下所有可用的示例事件类型

#### Scenario: 示例数据内容完整
- **WHEN** 用户选择某个示例数据
- **THEN** JSON 编辑器中显示完整的、符合真实 GitLab Webhook 格式的示例数据
