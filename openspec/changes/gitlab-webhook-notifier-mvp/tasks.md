## 1. 项目初始化

- [ ] 1.1 使用 `create-next-app` 初始化 Next.js 项目（App Router、TypeScript、ESLint、Tailwind CSS）
- [ ] 1.2 配置 `tsconfig.json` 路径别名（`@/` 映射到 `src/`）
- [ ] 1.3 安装核心依赖：`nunjucks`、`@iarna/toml`、`chokidar`、`pino`、`pino-pretty`、`rotating-file-stream`
- [ ] 1.4 安装开发依赖：`@types/nunjucks`、`vitest`、`@vitest/coverage-v8`、`@changesets/cli`
- [ ] 1.5 创建 `config.example.toml` 配置文件示例
- [ ] 1.6 配置 `.gitignore`（添加 `config.toml`、`logs/`、`.temp/`）
- [ ] 1.7 初始化 Changesets：`npx changeset init`

## 2. 日志模块

- [ ] 2.1 实现日志模块 `src/lib/logger/index.ts`：支持 TRACE/DEBUG/INFO/WARN/ERROR 等级，结构化输出（时间戳、等级、模块名、消息、上下文数据）
- [ ] 2.2 实现日志按日轮转 `src/lib/logger/rotation.ts`：日志文件名格式 `app-YYYY-MM-DD.log`，同时输出到 stdout 和文件
- [ ] 2.3 编写日志模块单元测试

## 3. 配置管理

- [ ] 3.1 定义配置类型 `src/lib/config/types.ts`：`ServerConfig`、`ProjectConfig`、`BotConfig`（含可选 `id` 字段）等 TypeScript 接口
- [ ] 3.2 实现配置 Schema 校验 `src/lib/config/schema.ts`：必填字段检查、类型验证、端口范围验证、机器人 `id` 命名规则校验（全小写+下划线、不与预定义修饰符冲突、项目内唯一）
- [ ] 3.3 实现 TOML 配置加载器 `src/lib/config/loader.ts`：解析 `config.toml`，校验并返回类型安全的配置对象
- [ ] 3.4 实现配置文件监听与热重载 `src/lib/config/watcher.ts`：使用 chokidar 监听 `config.toml` 变更，校验失败时保持旧配置并记录错误
- [ ] 3.5 编写配置模块单元测试

## 4. GitLab API 客户端

- [ ] 4.1 定义 GitLab API 类型 `src/lib/gitlab/types.ts`：项目信息、仓库文件、树节点等
- [ ] 4.2 实现 GitLab REST API 客户端 `src/lib/gitlab/client.ts`：支持获取项目信息、列出目录、获取文件内容，支持自定义 `gitlab_url`
- [ ] 4.3 编写 GitLab API 客户端单元测试（使用 mock）

## 5. Webhook 接收与解析

- [ ] 5.1 定义 Webhook 类型 `src/lib/webhook/types.ts`：通用事件信封接口（`object_kind`、`sub_type`、`action_or_status`、`project`、`ref`、`user`、`timestamp` 等归一化字段）+ 原始 Webhook 数据类型（`Record<string, unknown>`）
- [ ] 5.2 实现事件路由映射表 `src/lib/webhook/event-maps.ts`：子类型字段映射表、状态/动作字段映射表、别名映射表（`build` → `pipeline.job`）、值转换器（`feature_flag.active` → `activated`/`deactivated`）、未知事件回退链
- [ ] 5.3 实现 Webhook 数据解析器 `src/lib/webhook/parser.ts`：提取通用事件信封（`object_kind`、项目信息、分支信息），利用映射表提取子类型和状态，CamelCase → snake_case 转换
- [ ] 5.4 实现 GitLab 版本适配层 `src/lib/webhook/version-adapter.ts`：从 User-Agent 解析版本号（Major.Minor 粒度，忽略 patch），维护有序的支持版本列表和每版本独立的 Schema 适配器，实现 Floor-Match 策略（找 ≤ 来源版本且最近的），处理四种场景（精确/区间命中、低于最低 fallback+WARN、高于最高 fallback+WARN、无法解析 fallback 最高+WARN），Canonical Schema 固定为最高支持版本
- [ ] 5.5 实现事件路由器 `src/lib/webhook/router.ts`：根据 object_kind（或别名）、子类型、状态生成候选文件名列表（从最精确到最宽泛的优先级链）
- [ ] 5.6 实现 Webhook API 路由 `src/app/api/webhook/gitlab/route.ts`：接收 POST 请求，验证 `X-Gitlab-Token`，解析事件并触发通知流程
- [ ] 5.7 编写 Webhook 模块单元测试（覆盖各种事件类型的路由映射，含别名、子类型、值转换、未知事件回退）

## 6. 通知模板配置加载

- [ ] 6.1 定义通知配置类型 `src/lib/notification/types.ts`：模板元数据（引擎类型、消息格式、机器人修饰符）
- [ ] 6.2 实现模板文件名解析器 `src/lib/template/file-resolver.ts`：解析扩展名修饰符（消息格式、机器人修饰符、引擎后缀），支持别名前缀最长匹配，实现从最精确到最宽泛的优先级匹配逻辑（bot_id 专用 → bot_type 通用 → 无修饰符）
- [ ] 6.3 实现通知配置加载器 `src/lib/notification/config-loader.ts`：通过 GitLab API 从项目仓库加载指定分支的通知模板文件
- [ ] 6.4 实现模板缓存管理 `src/lib/notification/cache.ts`：以 `项目ID+分支名` 为 key 的内存缓存，支持异步刷新和回退
- [ ] 6.5 编写通知配置加载模块单元测试

## 7. 模板引擎

- [ ] 7.1 定义模板引擎统一接口 `src/lib/template/engine.ts`：`render(template, context)` 方法签名
- [ ] 7.2 实现内置模板函数 `src/lib/template/builtin-functions.ts`：`duration_format`、`date_format`、`truncate`、`url_encode`、`json_dumps`
- [ ] 7.3 实现 Nunjucks 模板引擎 `src/lib/template/nunjucks-engine.ts`：加载模板字符串、注入上下文和内置函数、渲染输出
- [ ] 7.4 实现 JS 沙箱模板引擎 `src/lib/template/js-engine.ts`：使用 Node.js `vm` 模块执行 JS 模板，5 秒超时限制
- [ ] 7.5 编写模板引擎单元测试

## 8. 消息机器人

- [ ] 8.1 定义机器人抽象接口 `src/lib/bot/base.ts`：`Bot` 接口（`type`、可选 `id`、`name`、`send(message)`）
- [ ] 8.2 实现机器人注册中心 `src/lib/bot/registry.ts`：按类型注册和获取机器人工厂
- [ ] 8.3 实现消息限流器 `src/lib/bot/rate-limiter.ts`：令牌桶算法，每分钟 20 条限制，支持消息排队，队列上限 100 条
- [ ] 8.4 实现企业微信机器人 `src/lib/bot/qywx.ts`：支持 text、markdown、news 消息类型和 JSON 透传，HTTP POST 到 Webhook URL
- [ ] 8.5 编写消息机器人模块单元测试

## 9. 核心流程串联

- [ ] 9.1 实现主流程编排：Webhook 接收 → 项目配置匹配 → GitLab API 数据补充 → 模板加载 → 模板渲染 → 消息投递
- [ ] 9.2 实现运行统计收集 `src/lib/stats/index.ts`：事件计数、消息计数、成功率统计
- [ ] 9.3 编写集成测试：模拟完整的 Webhook 到消息发送流程

## 10. Web UI - 状态看板

- [ ] 10.1 实现看板页面 `src/app/page.tsx`：显示服务运行时长、事件处理统计、消息发送统计、项目列表、配置状态
- [ ] 10.2 实现看板数据 API `src/app/api/stats/route.ts`：返回运行统计数据 JSON
- [ ] 10.3 实现看板前端组件 `src/components/dashboard/`：统计卡片、项目列表、配置错误提示横幅
- [ ] 10.4 实现数据自动刷新（轮询或 SSE）

## 11. Web UI - 模板调试器

- [ ] 11.1 创建 Webhook 示例数据目录 `webhook-samples/<version>/`：按 GitLab 版本隔离，每个支持版本维护一套完整的示例 JSON。含 Pipeline（success/failed/running）、Job（success/failed）、Push、Tag Push、MR（open/merge/close）、Issue（open/close）、Note（Issue 评论/MR 评论/Commit 评论）、Deployment（success/failed）、Release（create）、Wiki Page（update）、Emoji（award）、Feature Flag（activated/deactivated）、Member（add/remove）
- [ ] 11.2 实现调试器页面 `src/app/debug/page.tsx`：GitLab 版本选择器（仅列出系统支持版本）、Webhook 数据选择器（根据选中版本加载对应示例）、模板输入框、引擎类型切换、渲染输出区、错误展示区。渲染流程走 version-adapter 归一化后再入模板引擎
- [ ] 11.3 实现调试器渲染 API `src/app/api/debug/render/route.ts`：接收模板内容和 Webhook 数据，返回渲染结果或错误信息
- [ ] 11.4 编写模板调试器功能测试

## 12. Docker 与部署

- [ ] 12.1 编写多阶段 Dockerfile：Node.js Alpine 基础镜像，依赖安装 → 使用占位符 `__GWHN_BASE_PATH__` 构建 → 生产镜像保留 `.next.orig/`（含占位符的只读模板）
- [ ] 12.2 编写 `docker-entrypoint.sh`：从 `.next.orig/` 复制到 `.next/`，sed 替换占位符为运行时 `BASE_PATH` 环境变量值，exec 启动 node server
- [ ] 12.3 编写 `docker-compose.yml`：服务定义、端口映射、config.toml 挂载、logs 目录挂载、`BASE_PATH` 环境变量示例
- [ ] 12.4 编写 `.dockerignore`：排除 node_modules、.git、.temp 等

## 13. CI/CD 流水线

- [ ] 13.1 编写 GitHub Actions 工作流 `.github/workflows/ci.yml`：PR 检查（lint、类型检查、测试、构建）
- [ ] 13.2 编写 GitHub Actions 发布工作流 `.github/workflows/release.yml`：Changesets 自动创建 Release PR，合并后发布版本、创建 Release、推送 Docker 镜像
- [ ] 13.3 编写 `.gitlab-ci.yml`：MR 检查、Docker 镜像构建

## 14. 文档

- [ ] 14.1 编写 `README.md`：项目概述、快速开始、核心功能、架构概要、各模块文档链接
- [ ] 14.2 编写 `docs/configuration.md`：系统配置文件详细说明和示例
- [ ] 14.3 编写 `docs/template-guide.md`：模板编写指南（Jinja2/JS 语法、扩展名修饰符、内置函数、上下文数据结构）
- [ ] 14.4 编写 `docs/deployment.md`：Docker 部署指南、环境变量说明
- [ ] 14.5 编写 `docs/api.md`：Webhook 端点 API 文档、调试器 API 文档
