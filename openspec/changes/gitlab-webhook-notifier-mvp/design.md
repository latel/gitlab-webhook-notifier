## Context

本项目是一个全新的 GitLab Webhook 通知中间件服务。目前不存在任何已有代码（仅有 LICENSE 文件）。系统需要接收 GitLab 发来的 Webhook 事件，根据事件类型和项目配置，从对应 GitLab 仓库动态加载通知模板，渲染后投递到企业微信等机器人渠道。

核心约束：
- 技术栈限定 Next.js（App Router）
- 无持久化状态，所有缓存仅存于内存
- 通知模板存放在各 GitLab 项目仓库中，按分支隔离
- 系统配置采用 TOML 文件，支持热重载
- 需兼容不同 GitLab 版本的 Webhook 数据格式

## Goals / Non-Goals

**Goals:**
- 实现完整的 Webhook 接收 → 模板加载 → 模板渲染 → 消息投递流程
- 支持企业微信机器人渠道（text、markdown 消息类型），架构上支持扩展更多渠道
- 支持 Jinja2（通过 Nunjucks 兼容）和 JavaScript 双模板引擎
- 提供 Web UI 展示系统状态和模板调试功能
- 支持 Docker 部署和 CI/CD 自动化
- 兼容多个 GitLab 版本的 Webhook 数据格式

**Non-Goals:**
- 不实现飞书、钉钉、Slack、Telegram、邮件等渠道（仅预留接口）
- 不实现用户认证和权限管理（系统级服务，通过网络隔离保护）
- 不实现 Webhook 事件的持久化存储或回放
- 不实现 Web UI 上的配置编辑功能（配置仅通过 TOML 文件管理）
- 不支持集群部署或分布式缓存

## Decisions

### D1: 使用 Next.js App Router 作为全栈框架

**选择**: Next.js 15+ App Router（React Server Components）

**理由**: 用户明确要求使用 Next.js。App Router 提供：
- API Route Handlers 处理 Webhook 接收
- Server Components 实现 SSR 看板页面
- Client Components 实现交互式模板调试器
- 内置的 TypeScript 支持

**替代方案**:
- Express + 独立前端：需要维护两套项目，增加复杂度
- Fastify：性能更好但缺少前端能力，不符合需求

### D2: 模板引擎选择 Nunjucks + vm2/isolated-vm

**选择**:
- Jinja2 模板：使用 Nunjucks（JavaScript 实现的 Jinja2 兼容模板引擎）
- JS 模板：使用 Node.js `vm` 模块在沙箱中执行

**理由**: Nunjucks 是 Mozilla 维护的成熟库，语法高度兼容 Jinja2，且原生运行在 Node.js 环境中。JS 模板使用 `vm` 模块提供安全的沙箱执行环境。

**替代方案**:
- 纯 Jinja2（通过 Python 子进程）：引入 Python 依赖，增加部署复杂度
- Handlebars/EJS：功能不如 Jinja2 强大，不支持复杂的模板逻辑

### D3: 文件扩展名修饰符系统（通用事件路由）

**选择**: 采用通用的分层扩展名约定，不硬编码事件类型列表：

```
通用格式：
<object_kind>[.<sub_type>][.<action_or_status>][.<bot>][.<msg_format>].<engine>
```

所有部分**全小写**，单词使用 `_` 分隔。子类型和动作值在提取后做 lowercase + CamelCase → snake_case 转换（如 `MergeRequest` → `merge_request`）。

文件命名规则示例：
```
# Pipeline 事件（无子类型）
pipeline.success.j2                         # 流水线成功，纯文本
pipeline.success.markdown.j2                # 流水线成功，Markdown
pipeline.failed.qywx.markdown.j2            # 流水线失败，企业微信专用 Markdown

# Job 事件（object_kind="build"，别名为 pipeline.job，子类型 = job 名称）
pipeline.job.deploy.success.markdown.j2     # deploy job 成功
pipeline.job.lint.failed.j2                 # lint job 失败
pipeline.job.success.j2                     # 任意 job 成功（忽略子类型）

# Push / Tag Push 事件（无子类型、无状态）
push.j2
push.markdown.j2
tag_push.markdown.j2

# Merge Request 事件
merge_request.open.markdown.j2
merge_request.merge.qywx.markdown.j2
merge_request.update.j2

# Issue 事件
issue.open.markdown.j2
issue.close.j2

# 评论事件（子类型 = noteable_type: issue / merge_request / commit / snippet）
note.issue.create.markdown.j2               # Issue 新评论
note.merge_request.create.markdown.j2       # MR 新评论
note.commit.create.j2                       # Commit 评论
note.create.markdown.j2                     # 任意类型新评论（忽略子类型）
note.j2                                     # 所有评论兜底

# 部署事件
deployment.success.markdown.j2
deployment.failed.j2

# Release 事件
release.create.markdown.j2

# Wiki 事件
wiki_page.create.j2
wiki_page.update.markdown.j2

# Emoji 事件（子类型 = awardable_type: issue / merge_request / snippet）
emoji.issue.award.j2
emoji.merge_request.award.markdown.j2

# Feature Flag 事件（active 布尔值转换为 activated/deactivated）
feature_flag.activated.markdown.j2
feature_flag.deactivated.j2

# 成员事件（状态 = event_name）
member.user_add_to_team.markdown.j2
member.user_remove_from_team.j2

# 机器人修饰符（支持两层：bot_id 实例级 > bot_type 类型级）
# 预定义类型修饰符: qywx, feishu, dingtalk, slack, telegram, discord, email, webhook
pipeline.success.qywx.markdown.j2           # 企业微信类型通用
pipeline.success.feishu.markdown.j2         # 飞书类型通用（预留）
pipeline.success.qywxbot_md.markdown.j2     # 特定机器人实例（id=qywxbot_md）
pipeline.success.qywxbot_text.j2            # 特定机器人实例（id=qywxbot_text），纯文本

# JS 引擎
pipeline.success.js                         # JS 模板返回字符串
pipeline.success.json.js                    # JS 模板返回 JSON（直接透传）
```

**匹配优先级**：从最精确到最宽泛逐级回退。以 note 事件（noteable_type=MergeRequest, action=create, 目标机器人=qywx, 消息格式=markdown）为例：

```
对于某个机器人（id=qywxbot_md, type=qywx）：

 1. note.merge_request.create.qywxbot_md.markdown.j2   ← 全匹配 + bot_id
 2. note.merge_request.create.qywx.markdown.j2         ← 全匹配 + bot_type
 3. note.merge_request.create.markdown.j2               ← 全匹配，通用
 4. note.merge_request.create.j2                        ← 全匹配，纯文本
 5. note.merge_request.qywxbot_md.markdown.j2           ← 子类型 + bot_id
 6. note.merge_request.qywx.markdown.j2                 ← 子类型 + bot_type
 7. note.merge_request.markdown.j2
 8. note.merge_request.j2
 9. note.create.qywxbot_md.markdown.j2                  ← 动作 + bot_id
10. note.create.qywx.markdown.j2                        ← 动作 + bot_type
11. note.create.markdown.j2
12. note.create.j2
13. note.qywxbot_md.markdown.j2                         ← 仅类型 + bot_id
14. note.qywx.markdown.j2                               ← 仅类型 + bot_type
15. note.markdown.j2
16. note.j2
未匹配 → 不发送通知（无兜底模板）
```

对 `.js` 引擎的模板，按相同优先级链独立匹配。

Per-project 通知配置采用**纯约定模式**：有匹配的模板文件就发送通知，没有就跳过，不需要额外的配置文件声明事件订阅。

**理由**: 通过文件名约定实现灵活的路由，无需额外配置文件。扩展名修饰符可组合使用，语义清晰。开放式设计使系统无需改代码即可支持 GitLab 未来新增的事件类型。

### D4: 配置管理方案

**选择**: TOML 配置文件 + chokidar 文件监听热重载

系统配置结构：
```toml
[server]
port = 3000
log_level = "info"
log_dir = "./logs"

[projects.mygroup/myproject]
token = "glpat-xxxx"
notification_path = ".gitlab/notifications"  # 可选，默认值

[[projects.mygroup/myproject.bots]]
type = "qywx"
id = "qywxbot_text"          # 可选，自定义 ID，用于模板文件名 bot_id 级别匹配
name = "CI通知-文本"
webhook_url = "https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=xxx"

[[projects.mygroup/myproject.bots]]
type = "qywx"
id = "qywxbot_md"            # 可选，自定义 ID
name = "CI通知-Markdown"
webhook_url = "https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=yyy"
```

**理由**: TOML 语法简洁、可读性高，适合配置文件。chokidar 提供跨平台的文件监听能力。

**替代方案**:
- YAML：缩进敏感容易出错
- JSON：不支持注释，可读性差
- 环境变量：无法表达嵌套的复杂配置

### D5: 通知配置文件加载策略

**选择**: 通过 GitLab Repository Files API 按需加载 + 内存缓存

流程：
1. 收到 Webhook → 解析项目和分支信息
2. 以 `项目ID + 分支名` 为 key 查缓存
3. 缓存未命中或需要刷新 → 调用 GitLab API `GET /api/v4/projects/:id/repository/tree` 列出通知目录文件
4. 逐一调用 `GET /api/v4/projects/:id/repository/files/:file_path/raw?ref=:branch` 获取文件内容
5. 解析并缓存模板，记录最后加载时间
6. 每次 Webhook 触发时尝试刷新缓存（异步，失败则使用上次缓存）

**理由**: 通过 API 获取比 git clone 更轻量。缓存策略平衡了实时性和性能。

### D6: Webhook 版本兼容方案

**选择**: 从请求 User-Agent 头解析 GitLab 版本号，按版本隔离 Schema，Floor-Match 匹配最近的支持版本

**版本粒度**: Major.Minor（忽略 patch），如 `GitLab/17.5.2` 提取为 `17.5`。

**支持版本列表**: 系统维护一个有序的已支持 GitLab 版本列表（如 `[15.0, 16.0, 16.5, 17.0, 17.5]`），每个版本对应一个独立的 Schema 适配器。

**Floor-Match 匹配策略**: 从支持版本列表中找到 **≤ 来源版本且版本差距最小** 的版本。

四种场景：

| 场景 | 来源版本 | 匹配结果 | 日志 |
|------|----------|----------|------|
| 精确命中或区间内 floor-match | `17.2` | 命中 `17.0` | DEBUG |
| 低于最低支持版本 | `14.2` | fallback → 最低版本 `15.0` | **WARN**: `GitLab 14.2 below minimum supported 15.0, using 15.0 adapter` |
| 高于最高支持版本 | `18.2` | fallback → 最高版本 `17.5` | **WARN**: `GitLab 18.2 above maximum supported 17.5, using 17.5 adapter` |
| User-Agent 无法解析 | N/A | fallback → 最高版本 `17.5` | **WARN**: `Cannot parse GitLab version from User-Agent, using latest 17.5 adapter` |

**Canonical Schema**: 归一化的目标 Schema 固定为当前最高支持版本的 Schema。所有版本适配器的职责是将旧版本数据归一化到最新版本格式：

```
adapter[15.0]:  15.0 → 补齐/映射字段 → latest (如 17.5)
adapter[16.0]:  16.0 → 补齐/映射字段 → latest
adapter[17.0]:  17.0 → 补齐/映射字段 → latest
adapter[17.5]:  identity（直通，无需转换）
              ↑ latest 版本的 adapter 永远是 no-op
```

**示例数据**: 每个支持版本维护一套**完整**的 Webhook 示例 JSON 数据（用于调试器），不做增量继承。调试器的版本下拉框仅列出系统支持的版本列表。

**理由**: 不需要用户手动配置版本，自动从请求 User-Agent 中获取。Floor-Match 保证版本间的最佳兼容——即使来源版本不在支持列表中，也能找到最接近的适配器。Canonical Schema 固定为最新版本，使模板只需面向一种数据结构编写。

### D7: 企业微信消息投递

**选择**: 直接 HTTP POST 到企业微信 Webhook URL

支持的消息类型：
- `text`: 纯文本消息，`content` 最长 2048 字节
- `markdown`: Markdown 消息，`content` 最长 4096 字节
- `news`: 图文消息
- JSON 透传: 模板直接返回完整的消息 JSON 体

频率限制：每个机器人 20 条/分钟。系统需要实现消息队列和限流。

### D8: 开放式事件架构与路由数据提取

**选择**: 系统不硬编码事件类型列表。任何 `object_kind` 值都能被路由处理。事件路由所需的子类型（sub_type）和状态/动作（action）通过两张映射表从 payload 中提取。

**子类型字段映射表**：
| object_kind | sub_type 字段路径 |
|---|---|
| `build` | `build_name` |
| `note` | `object_attributes.noteable_type` |
| `confidential_note` | `object_attributes.noteable_type` |
| `emoji` | `object_attributes.awardable_type` |
| 其他 | 无子类型 |

**状态/动作字段映射表**：
| object_kind | action/status 字段路径 |
|---|---|
| `pipeline` | `object_attributes.status` |
| `build` | `build_status` |
| `merge_request` | `object_attributes.action` |
| `issue` | `object_attributes.action` |
| `confidential_issue` | `object_attributes.action` |
| `note` | `object_attributes.action` |
| `confidential_note` | `object_attributes.action` |
| `wiki_page` | `object_attributes.action` |
| `deployment` | `status` |
| `release` | `action` |
| `feature_flag` | `object_attributes.active`（经值转换器处理） |
| `emoji` | `object_attributes.action` |
| `member` | `event_name` |
| `resource_access_token` | `object_attributes.action` |
| 未知事件 | 回退链：`object_attributes.action` → `object_attributes.status` → `status` → `action` |

**值转换器**（对特殊字段值做语义化转换）：
| object_kind | 转换规则 |
|---|---|
| `feature_flag` | `active: true` → `"activated"`，`active: false` → `"deactivated"` |

提取的 sub_type 值统一做 lowercase + CamelCase → snake_case 转换（如 `MergeRequest` → `merge_request`）。

**理由**: 已知事件精准提取保证正确性，未知事件通过回退链也能工作（GitLab 新事件大概率使用 `object_attributes.action` 或 `object_attributes.status`）。映射表本身是纯数据配置，未来扩展只需加行。

### D9: 事件类型别名映射

**选择**: 支持 `object_kind` 值到文件名前缀的别名映射。当前仅定义一条别名：

| object_kind 值 | 文件名前缀别名 |
|---|---|
| `build` | `pipeline.job` |

**解析策略**: 最长前缀匹配。解析模板文件名时，系统从左到右用别名表做最长前缀匹配。例如文件名 `pipeline.job.build.failed.markdown.j2`，系统匹配到 `pipeline.job` 别名后，将剩余 `build.failed.markdown` 继续解析为子类型、状态和修饰符。

**理由**: `build` 这个 `object_kind` 值对用户不直觉，`pipeline.job` 更符合语义。别名表可扩展，不影响通用的路由机制。

### D10: 项目目录结构

```
gitlab-webhook-notifier/
├── src/
│   ├── app/                          # Next.js App Router
│   │   ├── api/
│   │   │   └── webhook/
│   │   │       └── gitlab/
│   │   │           └── route.ts      # Webhook 接收端点
│   │   ├── page.tsx                  # 状态看板
│   │   └── debug/
│   │       └── page.tsx              # 模板调试器
│   ├── lib/
│   │   ├── config/
│   │   │   ├── loader.ts             # TOML 配置加载
│   │   │   ├── watcher.ts            # 配置文件监听
│   │   │   ├── schema.ts             # 配置校验 schema
│   │   │   └── types.ts              # 配置类型定义
│   │   ├── webhook/
│   │   │   ├── parser.ts             # Webhook 数据解析（通用事件信封提取）
│   │   │   ├── router.ts             # 事件路由（映射表驱动）
│   │   │   ├── event-maps.ts         # 事件路由映射表（子类型、状态、别名、值转换）
│   │   │   ├── types.ts              # Webhook 类型定义（通用事件信封 + 原始数据）
│   │   │   └── version-adapter.ts    # GitLab 版本适配
│   │   ├── template/
│   │   │   ├── engine.ts             # 模板引擎统一接口
│   │   │   ├── nunjucks-engine.ts    # Nunjucks 引擎实现
│   │   │   ├── js-engine.ts          # JS 沙箱引擎实现
│   │   │   ├── file-resolver.ts      # 模板文件名解析和匹配
│   │   │   └── builtin-functions.ts  # 内置模板函数
│   │   ├── notification/
│   │   │   ├── config-loader.ts      # 从 GitLab 加载通知配置
│   │   │   ├── cache.ts              # 模板缓存管理
│   │   │   └── types.ts              # 通知配置类型
│   │   ├── bot/
│   │   │   ├── base.ts               # 机器人抽象基类
│   │   │   ├── qywx.ts               # 企业微信实现
│   │   │   ├── registry.ts           # 机器人注册中心
│   │   │   └── rate-limiter.ts       # 消息限流
│   │   ├── gitlab/
│   │   │   ├── client.ts             # GitLab API 客户端
│   │   │   └── types.ts              # GitLab API 类型
│   │   ├── logger/
│   │   │   ├── index.ts              # 日志模块
│   │   │   └── rotation.ts           # 日志轮转
│   │   └── stats/
│   │       └── index.ts              # 运行统计收集
│   └── components/
│       ├── dashboard/                # 看板组件
│       └── debugger/                 # 模板调试器组件
├── config.example.toml               # 配置文件示例
├── docker-compose.yml
├── Dockerfile
├── docker-entrypoint.sh              # 容器启动脚本（basePath 占位符替换）
├── docs/
│   ├── configuration.md
│   ├── template-guide.md
│   ├── deployment.md
│   └── api.md
├── __tests__/                        # 测试目录
└── webhook-samples/                  # Webhook 示例数据（按 GitLab 版本隔离）
    ├── 15.0/                         # GitLab 15.0 完整示例集
    │   ├── pipeline.success.json
    │   ├── pipeline.failed.json
    │   ├── push.json
    │   └── ...                       # 所有事件类型
    ├── 16.0/
    ├── 17.0/
    └── 17.5/
```

### D11: 自定义二级路径部署（basePath）

**选择**: 启动时占位符替换方案——构建时使用唯一占位符编译 Next.js `basePath`，容器启动时通过 entrypoint 脚本将占位符替换为运行时环境变量 `BASE_PATH` 的值。

**背景**: 本系统可能与其他系统共用域名，通过二级路径区分（如 `https://internal.company.com/gitlab-notifier/`）。Next.js 的 `basePath` 是构建时参数，会被编译进 JS bundle 和 HTML 中，无法运行时动态切换。为了实现"一个镜像，多环境部署"的目标，采用启动时文本替换方案。

**构建阶段**：
```js
// next.config.js
module.exports = {
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || '',
}
```
构建时设置 `NEXT_PUBLIC_BASE_PATH="__GWHN_BASE_PATH__"`，占位符被编译进所有产物中。

**启动阶段**：
```bash
# docker-entrypoint.sh
# 从 .next.orig/（只读模板）复制到 .next/（可写工作区）
cp -a .next.orig/. .next/
# 将占位符替换为运行时 BASE_PATH 值
find .next -type f \( -name '*.js' -o -name '*.html' -o -name '*.json' \) | \
  xargs sed -i "s|__GWHN_BASE_PATH__|${BASE_PATH:-}|g"
exec node server.js
```

**Docker 镜像结构**：
```
/app/
├── .next.orig/     # 构建产物（只读模板，含占位符）
├── .next/          # 运行时工作区（entrypoint 每次启动时从 .next.orig 拷贝并替换）
└── docker-entrypoint.sh
```

**环境变量**：
| 变量 | 阶段 | 默认值 | 说明 |
|------|------|--------|------|
| `BASE_PATH` | 运行时 | `""`（空字符串，根路径） | 部署的二级路径，如 `/gitlab-notifier`，必须以 `/` 开头且不以 `/` 结尾 |

**反向代理配合**：代理保留路径前缀（不剥离），让 Next.js 感知完整路径。

**防护措施**：
1. 占位符使用项目专属前缀 `__GWHN_BASE_PATH__`（GWHN = GitLab Webhook Handler Notifier），避免误替换
2. 每次启动从 `.next.orig/` 复制到 `.next/`，确保容器重启安全（从干净的占位符版本重新替换）
3. `BASE_PATH` 为空时默认跑在根路径，sed 替换为空字符串，功能不受影响

**理由**: 牺牲约 1-2 秒启动时间换取部署灵活性。一个镜像可以通过 `docker run -e BASE_PATH=/xxx` 或 K8s env 配置部署到任意二级路径。此 pattern 在 React 生态中广泛使用。

## Risks / Trade-offs

### R1: Nunjucks 与 Jinja2 的语法差异
**风险**: Nunjucks 虽然兼容 Jinja2 大部分语法，但存在细微差异（如某些过滤器名称不同）。
**缓解**: 文档中明确列出差异点，提供自定义过滤器桥接常用的 Jinja2 过滤器。模板调试器可以即时验证模板语法。

### R2: GitLab API 频率限制
**风险**: 高频 Webhook 触发时，大量调用 GitLab Repository Files API 可能触发限流。
**缓解**: 实现基于项目+分支的智能缓存。同一个 commit 的多个 Webhook 事件只加载一次配置。加载失败时回退到已缓存的版本。

### R3: 企业微信消息频率限制（20条/分钟/机器人）
**风险**: 批量流水线触发时可能超过限制。
**缓解**: 实现消息队列和令牌桶限流器。超限消息排队等待。支持消息合并（可选配置）。

### R4: JS 模板沙箱安全性
**风险**: 用户编写的 JS 模板可能存在安全隐患。
**缓解**: 使用 Node.js `vm` 模块隔离执行环境，设置执行超时（默认 5 秒），限制可访问的 API。

### R5: 无持久化状态的可靠性
**风险**: 服务重启后丢失所有缓存和未发送的消息。
**缓解**: 模板缓存在首次 Webhook 触发时重建，延迟可接受。消息发送是同步操作，只有排队中的限流消息可能丢失。文档中说明这一限制。

### R6: 不同 GitLab 版本的 Webhook 字段差异
**风险**: 不同版本的 GitLab 发出的 Webhook 数据结构可能存在字段缺失或命名变化。
**缓解**: 按版本隔离 Schema，每个支持版本有独立适配器将数据归一化到 Canonical Schema（= 最新支持版本）。Floor-Match 策略保证即使来源版本不在支持列表中也能找到最近的适配器。版本低于最低支持或高于最高支持时 fallback 并 WARN 日志，User-Agent 不可解析时 fallback 到最高支持版本。

### R7: basePath 启动时替换的脆弱性
**风险**: 启动时 `sed` 文本替换是非标准方案，Next.js 升级后产物结构变化可能导致替换失效或遗漏。
**缓解**: 占位符使用足够独特的字符串 `__GWHN_BASE_PATH__` 降低误替换风险。每次启动从只读模板 `.next.orig/` 复制确保幂等。CI 中增加 basePath 部署集成测试验证启动脚本的正确性。
