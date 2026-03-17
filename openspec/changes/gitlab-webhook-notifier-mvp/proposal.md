## Why

GitLab 的 CI/CD 和项目事件缺少灵活的消息通知机制。现有的 GitLab 内置通知功能模板固定、渠道有限，无法满足团队对自定义通知内容和多渠道投递（企业微信、飞书、钉钉、Slack 等）的需求。需要一个基于 Webhook 的通知中间件，支持按项目、按分支、按事件类型自定义消息模板，并将消息投递到多种机器人渠道。

## What Changes

- 使用 Next.js 搭建完整的 Webhook 通知服务
- 实现 GitLab Webhook 接收端点，解析和路由各类 Webhook 事件
- 实现 Jinja2 和 JavaScript 双模板引擎，支持文件扩展名修饰符区分消息类型和目标机器人
- 实现企业微信机器人通知渠道，架构预留飞书、钉钉、Slack、Telegram、邮件等扩展能力
- 实现从 GitLab 项目仓库动态加载分支级别的消息通知配置文件（`.gitlab/notifications/`）
- TOML 系统配置文件，支持热重载和配置校验
- Web UI 提供系统运行状态看板和模板调试器（参考 Home Assistant 模板调试）
- GitLab API 客户端用于补充 Webhook 数据中缺失的信息
- 按项目+分支缓存通知模板配置，无持久化状态
- 支持多 GitLab 版本 Webhook 数据格式（通过 User-Agent 识别版本）
- Docker 镜像构建和 docker-compose 部署支持
- CI/CD 流水线（GitHub Actions + GitLab CI），通过 Changesets 管理版本发布
- 日志系统支持日志等级配置和按日轮转
- 完整的测试用例和覆盖率统计

## Capabilities

### New Capabilities

- `webhook-receiver`: GitLab Webhook 接收、验证、解析和事件路由。采用开放式事件架构——不硬编码事件类型列表，任何 `object_kind` 都能通过映射表驱动的路由机制（子类型提取、状态提取、别名映射、值转换）匹配模板文件。支持多 GitLab 版本 Webhook 数据格式（通过 User-Agent 请求头识别版本），对未知事件类型使用回退链自动提取路由数据
- `template-engine`: 双模板引擎（Jinja2 + JavaScript），支持扩展名修饰符系统（消息类型修饰符如 `.markdown`，机器人修饰符如 `.qywx`），自动注入 Webhook 数据和 GitLab API 补充数据
- `notification-bots`: 消息机器人抽象层和企业微信实现，预留飞书/钉钉/Slack/Telegram/邮件扩展接口
- `config-management`: TOML 系统配置（项目定义、机器人配置、日志设置），支持热重载和校验；从 GitLab 仓库按分支动态加载 per-project 通知模板配置文件
- `web-dashboard`: Next.js Web UI，包含系统运行状态/统计看板和交互式模板调试器（内置 Webhook 示例数据）
- `gitlab-api-client`: GitLab REST API 客户端，用于获取项目配置信息和从仓库读取通知配置文件，支持按项目+分支缓存
- `cicd-and-deployment`: GitHub Actions 和 GitLab CI/CD 流水线（Changesets 版本管理、自动 PR 发布流程），Docker 镜像构建和 docker-compose 部署
- `logging`: 结构化日志系统，支持日志等级配置和按日轮转

### Modified Capabilities

（无已有能力需要修改，这是全新项目）

## Impact

- **新增代码**: 完整的 Next.js 应用，包含 API 路由、Web UI 页面、模板引擎、配置管理等模块
- **外部依赖**: Next.js、Nunjucks（Jinja2 兼容）、TOML 解析库、日志库等 npm 包
- **外部 API**: GitLab REST API（读取项目配置和仓库文件）、企业微信 Webhook API
- **基础设施**: Docker 镜像、CI/CD 流水线配置（GitHub Actions + GitLab CI）
- **配置文件**: 项目根目录 `config.toml`、各 GitLab 项目仓库中的 `.gitlab/notifications/` 目录
