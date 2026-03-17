## ADDED Requirements

### Requirement: 结构化配置加载结果
loader.ts 中 `tryLoadConfigDetailed()` SHALL 返回包含具体状态信息的 `ConfigLoadResult` 联合类型，而非仅返回 `AppConfig | null`。结果类型区分：`loaded`（成功）、`not_found`（文件不存在）、`parse_error`（TOML 语法错误）、`validation_error`（字段校验失败）。

#### Scenario: 配置文件不存在
- **WHEN** `tryLoadConfigDetailed()` 被调用且配置文件路径不存在
- **THEN** 返回 `{ status: 'not_found', path: '<路径>' }`

#### Scenario: TOML 语法错误
- **WHEN** `tryLoadConfigDetailed()` 被调用且配置文件存在但 TOML 格式无效
- **THEN** 返回 `{ status: 'parse_error', message: '<具体错误信息>' }`

#### Scenario: 字段校验失败
- **WHEN** `tryLoadConfigDetailed()` 被调用且配置文件 TOML 格式正确但字段不合规
- **THEN** 返回 `{ status: 'validation_error', errors: ['<错误1>', '<错误2>', ...] }`

#### Scenario: 成功加载
- **WHEN** `tryLoadConfigDetailed()` 被调用且配置文件存在、格式正确、字段合规
- **THEN** 返回 `{ status: 'loaded', config: <AppConfig 对象> }`

---

### Requirement: 服务器启动时自动初始化配置
服务器启动时 SHALL 自动调用配置加载和 watcher 初始化，无需手动触发。通过 Next.js `instrumentation.ts` 的 `register()` 函数实现，在 Node.js Runtime 下执行。

#### Scenario: 首次启动加载配置
- **WHEN** Next.js 服务器在 Node.js 环境启动
- **THEN** `register()` 被调用，`startConfigWatcher()` 被执行，配置状态被初始化

#### Scenario: Edge Runtime 不执行文件系统操作
- **WHEN** Next.js 在 Edge Runtime 环境中运行
- **THEN** `register()` 不执行任何配置加载逻辑

---

### Requirement: 配置 watcher 内聚状态管理
watcher.ts SHALL 使用 `ConfigState` 关联类型替换 `AppConfig | null`，记录完整配置状态（含错误信息）。新增 `getConfigState()` 供外部读取完整状态。`getCurrentConfig()` 保持原有签名以兼容现有调用。

#### Scenario: 初始状态为 uninitialized
- **WHEN** watcher 模块刚加载但 `startConfigWatcher()` 尚未被调用
- **THEN** `getConfigState()` 返回 `{ status: 'uninitialized' }` 且 `getCurrentConfig()` 返回 `null`

#### Scenario: 热重载成功时更新为 loaded
- **WHEN** 文件系统检测到配置文件变更且新配置有效
- **THEN** `getConfigState()` 返回 `{ status: 'loaded', config: <新配置> }`

#### Scenario: 热重载失败时记录 stale 状态
- **WHEN** 文件系统检测到配置文件变更但新配置无效（解析失败或校验失败）
- **THEN** `getConfigState()` 返回 `{ status: 'stale', config: <旧配置>, errorType: '<类型>', message: '<错误摘要>' }`，`getCurrentConfig()` 仍返回旧配置

---

### Requirement: 统计 API 返回结构化配置状态
`/api/stats` SHALL 在 `config` 字段中返回枚举状态值，而非单一布尔值，同时附带错误消息（如适用）。

#### Scenario: 配置已成功加载
- **WHEN** GET /api/stats 被请求且当前配置状态为 loaded
- **THEN** 响应中 `config.status` 为 `"loaded"`，不包含 `errorMessage` 字段

#### Scenario: 配置未找到
- **WHEN** GET /api/stats 被请求且配置文件不存在
- **THEN** 响应中 `config.status` 为 `"not_found"`

#### Scenario: 配置有错误时附带错误消息
- **WHEN** GET /api/stats 被请求且配置状态为 parse_error / validation_error / stale
- **THEN** 响应中 `config.status` 为对应状态，`config.errorMessage` 包含可读的错误描述

---

### Requirement: 看板配置状态横幅按状态区分显示
看板页的配置状态横幅（ConfigStatusBanner）SHALL 根据配置状态渲染不同视觉样式：友好提示（未找到文件）、红色错误（语法/校验错误）、黄色警告（stale），已加载时不显示。所有非空横幅底部 SHALL 有间距（`mb-4`）。

#### Scenario: 配置文件不存在时显示 info tip
- **WHEN** 配置状态为 `not_found`
- **THEN** 显示蓝/灰色 info 样式横幅，提示用户参考 config.example.toml 创建配置文件，不使用红色/报错措辞

#### Scenario: TOML 语法错误时显示红色错误
- **WHEN** 配置状态为 `parse_error`
- **THEN** 显示红色错误横幅，包含标题"配置文件语法错误"和具体错误消息

#### Scenario: 字段校验失败时显示红色错误并列出错误
- **WHEN** 配置状态为 `validation_error`
- **THEN** 显示红色错误横幅，包含标题"配置文件校验失败"和具体错误消息

#### Scenario: stale 状态时显示黄色警告
- **WHEN** 配置状态为 `stale`（热重载失败，使用旧配置）
- **THEN** 显示黄色警告横幅，说明配置重载失败且当前使用上次有效配置，附带错误摘要

#### Scenario: 配置成功加载时无横幅
- **WHEN** 配置状态为 `loaded`
- **THEN** 横幅组件不渲染任何内容

#### Scenario: 横幅有底部间距
- **WHEN** 横幅为可见状态（非 loaded）
- **THEN** 横幅底部有 `mb-4` 间距，与下方内容分隔
