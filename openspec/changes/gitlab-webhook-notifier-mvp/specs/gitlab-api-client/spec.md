## ADDED Requirements

### Requirement: GitLab REST API 客户端
系统 SHALL 提供封装的 GitLab REST API 客户端，使用项目配置中的 `token` 进行认证。客户端 MUST 支持以下操作：
- 获取项目详细信息：`GET /api/v4/projects/:id`
- 列出仓库目录文件：`GET /api/v4/projects/:id/repository/tree`
- 获取文件原始内容：`GET /api/v4/projects/:id/repository/files/:file_path/raw`

#### Scenario: 获取项目信息
- **WHEN** 系统需要获取项目 `mygroup/myproject` 的详细信息
- **THEN** 客户端使用项目 token 调用 `GET /api/v4/projects/mygroup%2Fmyproject` 并返回解析后的 JSON

#### Scenario: 列出通知配置目录
- **WHEN** 系统需要获取分支 `main` 上 `.gitlab/notifications` 目录的文件列表
- **THEN** 客户端调用 `GET /api/v4/projects/:id/repository/tree?path=.gitlab/notifications&ref=main` 返回文件列表

#### Scenario: 获取模板文件内容
- **WHEN** 系统需要获取特定模板文件的内容
- **THEN** 客户端调用 `GET /api/v4/projects/:id/repository/files/:file_path/raw?ref=:branch` 返回文件原始内容

#### Scenario: API 认证失败
- **WHEN** 项目 token 无效或过期
- **THEN** 客户端记录 ERROR 日志，包含项目标识和 HTTP 状态码

### Requirement: GitLab API 基础 URL 配置
系统 SHALL 支持配置 GitLab 实例的基础 URL。每个项目 SHALL 可独立配置 `gitlab_url`，默认值为 `https://gitlab.com`。

#### Scenario: 使用自托管 GitLab
- **WHEN** 项目配置中设置 `gitlab_url = "https://git.example.com"`
- **THEN** API 客户端使用 `https://git.example.com/api/v4/` 作为基础 URL

#### Scenario: 使用默认 GitLab URL
- **WHEN** 项目配置中未设置 `gitlab_url`
- **THEN** API 客户端使用 `https://gitlab.com/api/v4/` 作为基础 URL

### Requirement: 通知配置文件从 GitLab 仓库加载
系统 SHALL 在收到 Webhook 事件时，通过 GitLab API 从对应项目和分支加载通知配置文件。系统 MUST 按以下流程工作：
1. 列出项目通知目录下的所有文件
2. 根据事件类型匹配文件名
3. 获取匹配文件的原始内容
4. 解析并缓存模板

#### Scenario: 首次加载成功
- **WHEN** 首次收到项目 `mygroup/myproject` 的 `main` 分支 Webhook 事件
- **THEN** 系统调用 GitLab API 加载通知目录文件列表和匹配的模板内容

#### Scenario: 加载失败回退到缓存
- **WHEN** GitLab API 调用失败（网络错误或 API 限流）
- **THEN** 系统使用上次成功缓存的模板内容，记录 WARN 日志

#### Scenario: 分支隔离
- **WHEN** 项目 `mygroup/myproject` 的 `feature-x` 分支和 `main` 分支有不同的通知模板
- **THEN** 系统分别为两个分支加载和缓存各自的通知模板

### Requirement: 模板缓存管理
系统 SHALL 以 `项目ID + 分支名` 为 key 缓存通知模板配置。缓存 MUST 满足以下要求：
- 缓存仅存于内存，服务重启后自动清空
- 每次 Webhook 触发时尝试异步刷新缓存
- 刷新失败时继续使用已缓存版本

#### Scenario: 缓存命中
- **WHEN** 同一项目同一分支连续触发 Webhook
- **THEN** 第二次及之后使用缓存的模板，同时在后台尝试刷新

#### Scenario: 缓存未命中
- **WHEN** 首次收到某项目某分支的 Webhook
- **THEN** 同步从 GitLab API 加载模板，加载完成后缓存并继续处理

#### Scenario: 服务重启
- **WHEN** 服务重启后收到 Webhook
- **THEN** 系统当作缓存未命中处理，重新从 GitLab API 加载模板
