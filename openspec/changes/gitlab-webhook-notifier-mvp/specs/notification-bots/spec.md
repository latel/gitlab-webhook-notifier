## ADDED Requirements

### Requirement: 机器人抽象接口
系统 SHALL 定义统一的机器人抽象接口 `Bot`，所有机器人实现 MUST 遵循此接口。接口 MUST 包含：
- `type`: 机器人类型标识符（如 `qywx`、`feishu`），用于 bot_type 级别模板匹配
- `id`: 可选的机器人实例 ID（如 `qywxbot_md`），用于 bot_id 级别模板匹配。全小写，仅允许 `a-z`、`0-9`、`_`，不能与预定义类型修饰符（`qywx`、`feishu`、`dingtalk`、`slack`、`telegram`、`discord`、`email`、`webhook`）和消息格式修饰符（`markdown`、`json`）重名
- `name`: 机器人名称（用于日志和 UI 展示）
- `send(message)`: 发送消息方法，返回发送结果

#### Scenario: 机器人类型注册
- **WHEN** 系统启动时
- **THEN** 所有支持的机器人类型 MUST 注册到机器人注册中心

#### Scenario: 获取机器人实例
- **WHEN** 需要向某个项目的机器人发送消息
- **THEN** 系统通过项目配置中的机器人定义创建对应类型的机器人实例

### Requirement: 企业微信机器人实现
系统 SHALL 实现企业微信群机器人消息推送。MUST 支持以下消息类型：
- `text`: 纯文本，`content` 最长 2048 字节
- `markdown`: Markdown 消息，`content` 最长 4096 字节
- `news`: 图文消息
- JSON 透传: 将模板返回的 JSON 对象直接 POST 到企业微信 Webhook URL

#### Scenario: 发送纯文本消息
- **WHEN** 模板渲染结果为普通文本字符串
- **THEN** 系统以 `{"msgtype": "text", "text": {"content": "..."}}` 格式发送到企业微信 Webhook URL

#### Scenario: 发送 Markdown 消息
- **WHEN** 模板文件名含 `.markdown` 修饰符且渲染结果为字符串
- **THEN** 系统以 `{"msgtype": "markdown", "markdown": {"content": "..."}}` 格式发送

#### Scenario: JSON 透传
- **WHEN** 模板返回 JSON 对象
- **THEN** 系统将 JSON 对象直接 POST 到企业微信 Webhook URL，不做额外封装

#### Scenario: 发送失败重试
- **WHEN** 企业微信 API 返回非 0 的 `errcode`
- **THEN** 系统记录 ERROR 日志，根据错误类型决定是否重试（网络错误重试，业务错误不重试）

### Requirement: 消息频率限制
系统 SHALL 对每个机器人实施消息频率限制。企业微信机器人的限制为每分钟 20 条消息。超出限制的消息 MUST 排队等待。

#### Scenario: 正常发送
- **WHEN** 当前分钟内向某机器人已发送不到 20 条消息
- **THEN** 消息立即发送

#### Scenario: 触发限流
- **WHEN** 当前分钟内向某机器人已发送达到 20 条消息
- **THEN** 新消息进入等待队列，在下一个可用窗口自动发送

#### Scenario: 队列溢出
- **WHEN** 等待队列中的消息超过 100 条
- **THEN** 系统丢弃最旧的消息，记录 WARN 日志

### Requirement: 多机器人投递
系统 SHALL 支持每个项目配置多个机器人。当事件触发通知时，系统 MUST 向项目下所有适用的机器人发送消息。

#### Scenario: 向所有机器人发送
- **WHEN** 项目配置了 2 个企业微信机器人，且通知模板无机器人修饰符
- **THEN** 系统向两个机器人都发送渲染后的消息

#### Scenario: 机器人类型修饰符过滤
- **WHEN** 通知模板带有 `.qywx` 修饰符，项目配置了企业微信和飞书两种机器人
- **THEN** 系统仅向企业微信类型的机器人发送消息

#### Scenario: 机器人实例 ID 修饰符匹配
- **WHEN** 项目配置了两个企业微信机器人（id=qywxbot_text 和 id=qywxbot_md），模板文件名为 `pipeline.success.qywxbot_md.markdown.j2`
- **THEN** 系统仅向 id=qywxbot_md 的机器人发送该模板渲染的消息

#### Scenario: 两层修饰符匹配优先级
- **WHEN** 同时存在 `pipeline.success.qywxbot_md.markdown.j2` 和 `pipeline.success.qywx.markdown.j2`，项目有两个企业微信机器人（id=qywxbot_md 和 id=qywxbot_text）
- **THEN** qywxbot_md 机器人使用 bot_id 专用模板，qywxbot_text 机器人回退到 bot_type 通用模板

#### Scenario: 未配置 id 的机器人
- **WHEN** 机器人配置中未设置 `id` 字段
- **THEN** 该机器人仅匹配 bot_type 级别和无修饰符模板，不参与 bot_id 级别匹配
