## ADDED Requirements

### Requirement: 示例模板文件存储
系统 SHALL 在 `webhook-template-sample/` 目录下为每种 object_kind 和模板引擎提供独立的示例模板文件。文件命名格式 MUST 为 `<prefix>.<engine>`，其中 prefix 为别名映射后的 object_kind（如 `pipeline`、`pipeline.job`），engine 为 `j2` 或 `js`。

#### Scenario: 模板文件完整覆盖所有事件类型
- **WHEN** 检查 `webhook-template-sample/` 目录
- **THEN** 存在以下 14 个文件：`pipeline.j2`、`pipeline.js`、`pipeline.job.j2`、`pipeline.job.js`、`push.j2`、`push.js`、`tag_push.j2`、`tag_push.js`、`merge_request.j2`、`merge_request.js`、`issue.j2`、`issue.js`、`note.j2`、`note.js`

#### Scenario: 模板内容为纯文本格式
- **WHEN** 查看任意示例模板文件内容
- **THEN** 渲染输出为纯文本格式（非 Markdown、非 news、非 JSON），且 MUST 使用该事件类型的常用上下文变量和至少一个内置函数

### Requirement: index.json templateKey 映射
系统 SHALL 在 `webhook-samples/index.json` 的每个 sample 条目中包含 `templateKey` 字段，值为该 sample 对应的别名映射后的 object_kind 前缀。

#### Scenario: pipeline 类事件 templateKey
- **WHEN** 查看 `pipeline.success.json` 的 sample 条目
- **THEN** `templateKey` 值为 `"pipeline"`

#### Scenario: job 类事件 templateKey
- **WHEN** 查看 `job.success.json` 的 sample 条目
- **THEN** `templateKey` 值为 `"pipeline.job"`

### Requirement: 示例模板 API 加载
系统 SHALL 通过 `/api/debug/samples` 端点支持加载示例模板文件。请求 MUST 包含 `template` 和 `engine` 查询参数。

#### Scenario: 加载 Jinja2 模板
- **WHEN** 请求 `GET /api/debug/samples?template=pipeline&engine=j2`
- **THEN** 返回 `webhook-template-sample/pipeline.j2` 的文件内容，Content-Type 为 text/plain

#### Scenario: 加载不存在的模板
- **WHEN** 请求 `GET /api/debug/samples?template=nonexistent&engine=j2`
- **THEN** 返回 404 状态码

### Requirement: 切换 Webhook 示例时自动填充模板
系统 SHALL 在用户切换 Webhook 示例时，根据 sample 的 `templateKey` 和当前选中的模板引擎，自动加载对应示例模板并覆盖模板输入框内容。

#### Scenario: 选择 Pipeline Success 示例
- **WHEN** 用户从下拉框选择 "Pipeline Success" 示例
- **THEN** 左侧 Webhook JSON 填充为 pipeline.success.json 内容，右侧模板输入框填充为 `pipeline.j2`（或 `.js`，取决于当前引擎选择）的内容

#### Scenario: 选择 Job 类示例
- **WHEN** 用户选择 "Job Success" 示例
- **THEN** 模板输入框填充为 `pipeline.job.j2`（或 `.js`）的内容

### Requirement: 切换模板引擎时自动填充模板
系统 SHALL 在用户切换模板引擎时，根据当前选中 sample 的 `templateKey`，加载对应引擎的示例模板并覆盖模板输入框。

#### Scenario: 从 j2 切换到 js
- **WHEN** 当前选中 Pipeline 示例，模板引擎从 Jinja2 切换为 JavaScript
- **THEN** 模板输入框内容从 `pipeline.j2` 的内容替换为 `pipeline.js` 的内容

#### Scenario: 无选中示例时切换引擎
- **WHEN** 未选择任何 Webhook 示例，用户切换模板引擎
- **THEN** 模板输入框内容不变
