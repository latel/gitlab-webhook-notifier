## ADDED Requirements

### Requirement: TOML 系统配置文件
系统 SHALL 使用根目录下的 `config.toml` 作为系统配置文件。配置文件 MUST 包含以下部分：
- `[server]`: 服务配置（端口、日志等级、日志目录）
- `[projects.<项目标识>]`: 项目配置（token、通知目录路径、Webhook Secret）
- `[[projects.<项目标识>.bots]]`: 机器人配置数组（类型、可选实例 ID、名称、Webhook URL）

#### Scenario: 加载有效配置
- **WHEN** 系统启动时根目录存在有效的 `config.toml`
- **THEN** 系统成功加载配置并初始化所有项目和机器人

#### Scenario: 配置文件不存在
- **WHEN** 系统启动时根目录不存在 `config.toml`
- **THEN** 系统启动失败，输出 ERROR 日志提示配置文件缺失

#### Scenario: 配置文件语法错误
- **WHEN** `config.toml` 包含 TOML 语法错误
- **THEN** 系统启动失败，输出 ERROR 日志包含解析错误的行号和描述

### Requirement: 配置文件校验
系统 SHALL 对加载的配置进行结构和值校验。校验规则 MUST 包含：
- 每个项目 MUST 有 `token` 字段
- 每个机器人 MUST 有 `type` 和 `webhook_url` 字段
- `type` 的值 MUST 是支持的机器人类型之一
- `server.port` MUST 是有效的端口号（1-65535）
- 机器人 `id` 字段（可选）如果提供，MUST 符合命名规则：全小写，仅允许 `a-z`、`0-9`、`_`，不能与预定义类型修饰符（`qywx`、`feishu`、`dingtalk`、`slack`、`telegram`、`discord`、`email`、`webhook`）和消息格式修饰符（`markdown`、`json`）重名
- 同一项目下机器人的 `id` MUST 唯一（不同项目可重复）

#### Scenario: 缺少必填字段
- **WHEN** 某项目配置缺少 `token` 字段
- **THEN** 系统拒绝加载配置，输出 ERROR 日志指出缺失的字段和项目名

#### Scenario: 无效的机器人类型
- **WHEN** 机器人的 `type` 字段值不在支持列表中
- **THEN** 系统拒绝加载配置，输出 ERROR 日志指出不支持的类型

#### Scenario: 机器人 ID 与预定义修饰符冲突
- **WHEN** 机器人配置了 `id = "qywx"` 或 `id = "markdown"`
- **THEN** 系统拒绝加载配置，输出 ERROR 日志指出 ID 与预定义修饰符冲突

#### Scenario: 同项目下机器人 ID 重复
- **WHEN** 同一项目下两个机器人配置了相同的 `id`
- **THEN** 系统拒绝加载配置，输出 ERROR 日志指出重复的 ID

### Requirement: 配置文件热重载
系统 SHALL 监听 `config.toml` 文件变更。当文件被修改时，系统 MUST 自动重新加载配置。如果新配置校验失败，系统 MUST 拒绝更新并保持使用上一次的有效配置。

#### Scenario: 配置文件修改后自动重载
- **WHEN** 运行中修改 `config.toml` 的内容（如添加新项目）
- **THEN** 系统在检测到文件变更后自动加载新配置，并更新内部状态

#### Scenario: 热重载时新配置无效
- **WHEN** 运行中将 `config.toml` 修改为包含错误的内容
- **THEN** 系统拒绝更新配置，继续使用上次的有效配置，输出 ERROR 日志并在 Web UI 显示错误提示

#### Scenario: 配置文件被删除
- **WHEN** 运行中 `config.toml` 被删除
- **THEN** 系统继续使用最后加载的有效配置，输出 WARN 日志

### Requirement: 项目标识支持多种格式
项目标识 SHALL 支持两种格式：
- 语义化路径：`组名/项目名`（如 `mygroup/myproject`）
- 项目 ID：纯数字（如 `42`）

系统收到 Webhook 时 MUST 能根据 Webhook 数据中的项目信息匹配到对应的配置。

#### Scenario: 通过路径匹配项目
- **WHEN** Webhook 数据中 `project.path_with_namespace` 为 `mygroup/myproject`
- **THEN** 系统匹配到配置中的 `[projects."mygroup/myproject"]`

#### Scenario: 通过 ID 匹配项目
- **WHEN** Webhook 数据中 `project.id` 为 `42`
- **THEN** 系统匹配到配置中的 `[projects.42]`

### Requirement: 自定义通知目录路径
每个项目的通知配置文件路径 SHALL 可自定义。默认路径为 `.gitlab/notifications`。

#### Scenario: 使用默认路径
- **WHEN** 项目配置中未设置 `notification_path`
- **THEN** 系统从 `.gitlab/notifications` 目录加载通知模板

#### Scenario: 使用自定义路径
- **WHEN** 项目配置中设置 `notification_path = "ci/templates"`
- **THEN** 系统从 `ci/templates` 目录加载通知模板
