## ADDED Requirements

### Requirement: 结构化日志输出
系统 SHALL 使用结构化日志格式输出日志。每条日志 MUST 包含：
- 时间戳（ISO 8601 格式）
- 日志等级（TRACE/DEBUG/INFO/WARN/ERROR）
- 模块名称
- 消息文本（英文）
- 可选的上下文数据（JSON 格式）

#### Scenario: 标准日志输出
- **WHEN** 系统处理一个 Webhook 事件
- **THEN** 输出包含时间戳、等级、模块名和消息的结构化日志

#### Scenario: 附带上下文数据
- **WHEN** 系统记录 Webhook 事件处理日志
- **THEN** 日志包含 `{ projectId, eventType, branch }` 等上下文信息

### Requirement: 日志等级配置
系统 SHALL 支持通过配置文件设置日志等级。有效等级从低到高为：TRACE < DEBUG < INFO < WARN < ERROR。设置某等级后，只输出该等级及以上的日志。

#### Scenario: 设置 INFO 等级
- **WHEN** 配置 `log_level = "info"`
- **THEN** 系统输出 INFO、WARN、ERROR 级别的日志，不输出 TRACE 和 DEBUG

#### Scenario: 默认日志等级
- **WHEN** 配置中未设置 `log_level`
- **THEN** 系统使用默认的 `info` 等级

### Requirement: 日志按日轮转
系统 SHALL 支持日志文件按日轮转。日志文件 MUST 写入配置指定的目录（默认 `./logs`）。

#### Scenario: 日志文件创建
- **WHEN** 系统启动并产生日志
- **THEN** 日志写入 `<log_dir>/app-YYYY-MM-DD.log` 格式的文件

#### Scenario: 日期变更时轮转
- **WHEN** 日期从 2026-03-14 变更到 2026-03-15
- **THEN** 新日志写入 `app-2026-03-15.log`，旧文件保留

#### Scenario: 同时输出到控制台
- **WHEN** 系统运行在 Docker 容器中
- **THEN** 日志同时输出到 stdout 和日志文件

### Requirement: 日志目录配置
系统 SHALL 支持通过配置文件指定日志输出目录。

#### Scenario: 自定义日志目录
- **WHEN** 配置 `log_dir = "/var/log/notifier"`
- **THEN** 日志文件写入 `/var/log/notifier/` 目录

#### Scenario: 日志目录不存在
- **WHEN** 配置的日志目录不存在
- **THEN** 系统自动创建目录
