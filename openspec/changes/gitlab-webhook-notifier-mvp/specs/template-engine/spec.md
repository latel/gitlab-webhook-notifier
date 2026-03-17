## ADDED Requirements

### Requirement: Nunjucks 模板引擎支持
系统 SHALL 支持使用 Nunjucks（Jinja2 兼容）语法的模板文件。模板文件以 `.j2` 为后缀名。系统 MUST 自动注入 Webhook 事件数据和 GitLab API 补充数据到模板上下文中。

#### Scenario: 渲染简单文本模板
- **WHEN** 模板文件内容为 `Pipeline {{ pipeline.status }} on {{ project.name }}`，且上下文包含对应数据
- **THEN** 模板引擎返回渲染后的字符串 `Pipeline success on myproject`

#### Scenario: 使用 Jinja2 控制结构
- **WHEN** 模板使用 `{% if %}` / `{% for %}` 等 Jinja2 控制结构
- **THEN** 模板引擎正确解析并渲染

#### Scenario: 模板语法错误
- **WHEN** 模板文件包含语法错误
- **THEN** 系统记录 ERROR 级别日志，包含模板文件路径和错误详情，跳过消息发送

### Requirement: JavaScript 模板引擎支持
系统 SHALL 支持使用 JavaScript 编写的模板文件。模板文件以 `.js` 为后缀名。JS 模板 MUST 在沙箱环境中执行，执行超时上限为 5 秒。

#### Scenario: JS 模板返回字符串
- **WHEN** JS 模板文件导出函数返回字符串
- **THEN** 系统将返回值作为消息内容

#### Scenario: JS 模板返回 JSON 对象
- **WHEN** JS 模板文件导出函数返回 JSON 对象
- **THEN** 系统将 JSON 对象原样透传给消息机器人

#### Scenario: JS 模板执行超时
- **WHEN** JS 模板执行时间超过 5 秒
- **THEN** 系统终止执行，记录 ERROR 级别日志，跳过消息发送

#### Scenario: JS 模板运行时错误
- **WHEN** JS 模板执行过程中抛出异常
- **THEN** 系统捕获异常，记录 ERROR 级别日志（含堆栈信息），跳过消息发送

### Requirement: 文件扩展名修饰符解析
系统 SHALL 通过文件扩展名修饰符来确定消息类型和目标机器人。文件名全小写，单词使用 `_` 分隔。修饰符规则 MUST 如下：
- 消息格式修饰符：`.markdown` 表示 Markdown 消息，`.json` 表示 JSON 透传，无修饰符表示纯文本
- 机器人修饰符支持两层匹配：
  - **bot_id 级别**（实例）：匹配系统配置中机器人的 `id` 字段，如 `.qywxbot_md`
  - **bot_type 级别**（类型）：匹配预定义的机器人类型，如 `.qywx`、`.feishu`、`.dingtalk`、`.slack`、`.telegram`、`.discord`、`.email`、`.webhook`
  - 匹配优先级：bot_id 专用模板 → bot_type 通用模板 → 无修饰符模板
  - 解析器采用排除法：去掉 object_kind/sub_type/action/format/engine 后剩余部分即为机器人修饰符，不区分 ID 和类型
- 修饰符可组合：如 `pipeline.success.qywxbot_md.markdown.j2`
- 别名前缀：系统 MUST 支持别名映射（如 `pipeline.job` 对应 `object_kind="build"`），采用最长前缀匹配策略解析文件名

#### Scenario: 解析 Markdown 消息类型
- **WHEN** 模板文件名为 `pipeline.success.markdown.j2`
- **THEN** 系统识别消息格式为 `markdown`，无特定机器人限定

#### Scenario: 解析企业微信类型模板
- **WHEN** 模板文件名为 `pipeline.success.qywx.markdown.j2`
- **THEN** 系统识别消息格式为 `markdown`，机器人修饰符为 `qywx`（匹配 type=qywx 的所有机器人）

#### Scenario: 解析机器人实例 ID 模板
- **WHEN** 模板文件名为 `pipeline.success.qywxbot_md.markdown.j2`，且系统配置中存在 `id="qywxbot_md"` 的机器人
- **THEN** 系统识别消息格式为 `markdown`，机器人修饰符为 `qywxbot_md`（仅匹配该特定机器人实例）

#### Scenario: 解析别名前缀模板
- **WHEN** 模板文件名为 `pipeline.job.deploy.success.markdown.j2`
- **THEN** 系统通过最长前缀匹配识别 `pipeline.job` 为别名（对应 `object_kind="build"`），`deploy` 为子类型，`success` 为状态，`markdown` 为消息格式

#### Scenario: 解析带子类型的 Note 模板
- **WHEN** 模板文件名为 `note.merge_request.create.markdown.j2`
- **THEN** 系统识别 `note` 为事件类型，`merge_request` 为子类型，`create` 为动作，`markdown` 为消息格式

#### Scenario: 三层优先级匹配
- **WHEN** 同时存在 `pipeline.success.qywxbot_md.markdown.j2`、`pipeline.success.qywx.markdown.j2`、`pipeline.success.markdown.j2`，需要向 `id=qywxbot_md, type=qywx` 的机器人发送
- **THEN** 系统使用 `qywxbot_md` bot_id 专用模板；若同项目有另一个 `id=qywxbot_text, type=qywx` 机器人无 bot_id 专用模板，则回退到 `qywx` 类型通用模板

#### Scenario: 无匹配的修饰符组合
- **WHEN** 仅存在 `pipeline.success.qywx.markdown.j2`，但需要向飞书机器人发送
- **THEN** 系统在优先级链中逐级回退（bot_id 专用 → bot_type 专用 → 通用 markdown → 通用纯文本），所有候选均未匹配则跳过通知发送

### Requirement: 模板上下文数据自动注入
系统 SHALL 自动向模板上下文注入以下数据：
- `webhook`: 完整的 Webhook 原始数据（`Record<string, unknown>`）
- `event`: 通用事件信封（包含 `object_kind`、`action_or_status`、`sub_type`、`project`、`ref`、`user`、`timestamp` 等归一化字段）
- `project`: 通过 GitLab API 获取的项目详细信息
- `env`: 系统环境信息（服务名、版本等）

模板既可以通过 `event.object_kind` 等通用字段访问归一化数据，也可以通过 `webhook.object_attributes.xxx` 直接访问原始数据。这对未知事件类型尤其重要，因为模板作者比系统更懂每种事件的结构。

#### Scenario: 模板访问 Webhook 数据
- **WHEN** 模板中引用 `{{ webhook.object_attributes.status }}`
- **THEN** 系统正确返回 Webhook 原始数据中的对应字段值

#### Scenario: 模板访问 GitLab API 补充数据
- **WHEN** 模板中引用 `{{ project.description }}`
- **THEN** 系统通过 GitLab API 获取项目信息并注入到上下文

### Requirement: 内置模板函数
系统 SHALL 在模板上下文中提供以下内置函数：
- `duration_format(seconds)`: 将秒数格式化为可读的时长字符串
- `date_format(timestamp, format)`: 日期时间格式化
- `truncate(text, length)`: 截断文本
- `url_encode(text)`: URL 编码
- `json_dumps(obj)`: JSON 序列化

#### Scenario: 使用 duration_format 函数
- **WHEN** 模板中使用 `{{ duration_format(125) }}`
- **THEN** 返回 `2m 5s`

#### Scenario: 使用 date_format 函数
- **WHEN** 模板中使用 `{{ date_format("2026-03-14T10:00:00Z", "YYYY-MM-DD") }}`
- **THEN** 返回 `2026-03-14`
