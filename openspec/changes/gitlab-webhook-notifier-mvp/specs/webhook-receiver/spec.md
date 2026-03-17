## ADDED Requirements

### Requirement: Webhook 端点接收 GitLab 事件
系统 SHALL 提供 HTTP POST 端点 `/api/webhook/gitlab` 接收 GitLab 发来的 Webhook 事件。端点 SHALL 接受 `application/json` 格式的请求体。

#### Scenario: 成功接收 Pipeline 事件
- **WHEN** GitLab 发送 Pipeline Hook 事件到 `/api/webhook/gitlab`
- **THEN** 系统返回 HTTP 200，并开始异步处理该事件

#### Scenario: 请求体格式不合法
- **WHEN** 收到非 JSON 格式的请求体
- **THEN** 系统返回 HTTP 400 并包含错误描述

#### Scenario: 未知项目的 Webhook
- **WHEN** 收到的 Webhook 事件对应的项目未在系统配置中注册
- **THEN** 系统返回 HTTP 200，记录 WARN 级别日志，不做进一步处理

### Requirement: 开放式 Webhook 事件类型解析
系统 SHALL 根据 Webhook 请求体中的 `object_kind` 字段识别事件类型。系统 MUST 采用开放式架构，不硬编码事件类型列表——任何 `object_kind` 值都能被接受并路由处理。系统 SHALL 维护事件路由映射表（子类型字段映射、状态/动作字段映射、别名映射、值转换器），用于从 payload 中提取路由所需数据。对于映射表中未列出的未知事件类型，系统 MUST 使用回退链（依次尝试 `object_attributes.action` → `object_attributes.status` → `status` → `action`）提取状态/动作。

#### Scenario: 识别 Pipeline 事件
- **WHEN** 收到 `object_kind` 为 `pipeline` 的 Webhook 请求
- **THEN** 系统从映射表获知状态字段为 `object_attributes.status`，提取状态值（如 `success`），路由到对应的模板文件匹配

#### Scenario: 识别 Job 事件（别名映射）
- **WHEN** 收到 `object_kind` 为 `build` 的 Webhook 请求
- **THEN** 系统通过别名映射表将文件名前缀映射为 `pipeline.job`，从 `build_name` 提取子类型（Job 名称），从 `build_status` 提取状态

#### Scenario: 识别带子类型的 Note 事件
- **WHEN** 收到 `object_kind` 为 `note` 的 Webhook 请求，且 `object_attributes.noteable_type` 为 `MergeRequest`
- **THEN** 系统提取子类型为 `merge_request`（CamelCase 转 snake_case），从 `object_attributes.action` 提取动作（如 `create`）

#### Scenario: Feature Flag 事件（值转换器）
- **WHEN** 收到 `object_kind` 为 `feature_flag` 的 Webhook 请求，且 `object_attributes.active` 为 `true`
- **THEN** 系统通过值转换器将布尔值转换为字符串状态 `activated`，路由匹配 `feature_flag.activated.*` 模板

#### Scenario: 未知的新事件类型
- **WHEN** 收到映射表中未列出的 `object_kind`（如 GitLab 未来新增的事件类型）
- **THEN** 系统使用回退链尝试提取状态/动作，按通用规则 `<object_kind>[.<action>]` 匹配模板文件。若无匹配模板则记录 DEBUG 日志，跳过通知

### Requirement: 根据事件路由到通知配置文件
系统 SHALL 根据事件的 `object_kind`（或别名）、子类型（sub_type）和状态/动作（action），在项目通知目录下匹配模板文件。文件命名通用规则 MUST 为：

```
<object_kind>[.<sub_type>][.<action_or_status>][.<bot>][.<msg_format>].<engine>
```

所有部分全小写，单词使用 `_` 分隔。匹配时从最精确到最宽泛逐级回退。纯约定模式：有匹配的模板文件就发送通知，没有匹配的模板就跳过，不需要额外的配置文件声明事件订阅。

#### Scenario: Pipeline 成功事件匹配
- **WHEN** 收到 `default` 分支上项目 `mygroup/myproject` 的 pipeline `success` 事件
- **THEN** 系统按优先级在 `.gitlab/notifications/` 目录下依次查找 `pipeline.success.{qywx.markdown,markdown,...}.{j2,js}` 等文件

#### Scenario: Job 失败事件匹配（别名 + 子类型）
- **WHEN** 收到 Job 名称为 `build` 且状态为 `failed` 的 build 事件
- **THEN** 系统按优先级查找 `pipeline.job.build.failed.*` → `pipeline.job.build.*` → `pipeline.job.failed.*` → `pipeline.job.*` 文件

#### Scenario: Note 事件匹配（子类型路由）
- **WHEN** 收到 `note` 事件，`noteable_type` 为 `MergeRequest`，`action` 为 `create`
- **THEN** 系统按优先级查找 `note.merge_request.create.*` → `note.merge_request.*` → `note.create.*` → `note.*` 文件

#### Scenario: 无匹配的配置文件
- **WHEN** 事件路由后在通知目录中找不到任何匹配的模板文件
- **THEN** 系统记录 DEBUG 级别日志，跳过通知发送

### Requirement: GitLab 版本兼容
系统 SHALL 从 Webhook 请求的 `User-Agent` 头中解析 GitLab 版本号（格式为 `GitLab/<version>`），以 **Major.Minor** 粒度（忽略 patch）进行版本匹配。系统 MUST 维护有序的已支持 GitLab 版本列表，每个版本对应独立的 Schema 适配器。系统 MUST 使用 **Floor-Match** 策略：从支持版本列表中找到 ≤ 来源版本且版本差距最小的版本。所有适配器的归一化目标（Canonical Schema）固定为当前最高支持版本的 Schema。

#### Scenario: 精确命中支持版本
- **WHEN** 请求 User-Agent 为 `GitLab/17.5.2`
- **THEN** 系统提取版本 `17.5`，精确命中支持列表中的 `17.5`，使用 17.5 适配器（identity，无需转换），记录 DEBUG 日志

#### Scenario: 区间内 Floor-Match
- **WHEN** 请求 User-Agent 为 `GitLab/17.2.0`，支持版本列表为 `[15.0, 16.0, 16.5, 17.0, 17.5]`
- **THEN** 系统提取版本 `17.2`，floor-match 命中 `17.0`，使用 17.0 适配器将数据归一化到 17.5 Canonical Schema，记录 DEBUG 日志

#### Scenario: 来源版本低于最低支持版本
- **WHEN** 请求 User-Agent 为 `GitLab/14.2.0`，系统最低支持版本为 `15.0`
- **THEN** 系统 fallback 到最低支持版本 `15.0` 的适配器，记录 **WARN** 日志：`GitLab 14.2 below minimum supported 15.0, using 15.0 adapter`

#### Scenario: 来源版本高于最高支持版本
- **WHEN** 请求 User-Agent 为 `GitLab/18.2.0`，系统最高支持版本为 `17.5`
- **THEN** 系统 fallback 到最高支持版本 `17.5` 的适配器（identity），记录 **WARN** 日志：`GitLab 18.2 above maximum supported 17.5, using 17.5 adapter`

#### Scenario: User-Agent 无法解析 GitLab 版本
- **WHEN** User-Agent 不包含可识别的 GitLab 版本信息（如空值或非标准格式）
- **THEN** 系统 fallback 到最高支持版本的适配器，记录 **WARN** 日志：`Cannot parse GitLab version from User-Agent, using latest 17.5 adapter`

### Requirement: Webhook Secret Token 验证
系统 SHALL 支持通过 `X-Gitlab-Token` 请求头验证 Webhook 来源的合法性。验证 token 与系统配置中对应项目的 `webhook_secret` 字段匹配。

#### Scenario: Token 验证通过
- **WHEN** 请求头 `X-Gitlab-Token` 与项目配置的 `webhook_secret` 匹配
- **THEN** 系统继续处理该 Webhook 事件

#### Scenario: Token 验证失败
- **WHEN** 请求头 `X-Gitlab-Token` 与项目配置不匹配
- **THEN** 系统返回 HTTP 401，记录 WARN 级别日志

#### Scenario: 未配置 Webhook Secret
- **WHEN** 项目配置中未设置 `webhook_secret`
- **THEN** 系统跳过 Token 验证，记录 INFO 级别日志提示建议配置
