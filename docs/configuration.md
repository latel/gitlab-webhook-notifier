# 配置说明

GitLab Webhook Notifier 使用 TOML 格式的配置文件。默认读取项目根目录下的 `config.toml`。

## 配置结构

```toml
[server]
port = 3000
log_level = "info"
log_dir = "./logs"

[projects."<project_path>"]
token = "webhook-secret"
gitlab_url = "https://gitlab.com"
gitlab_token = "glpat-xxxx"
notification_path = ".gitlab/notifications"

[[projects."<project_path>".bots]]
type = "qywx"
id = "my_bot"
name = "通知机器人"
webhook_url = "https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=xxx"
```

## `[server]` 服务配置

| 字段 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| `port` | number | `3000` | HTTP 服务端口（1-65535） |
| `log_level` | string | `"info"` | 日志等级：`trace` / `debug` / `info` / `warn` / `error` |
| `log_dir` | string | `"./logs"` | 日志文件目录路径 |

## `[projects.<key>]` 项目配置

键名为 GitLab 项目的 `path_with_namespace`（如 `mygroup/myproject`）或项目 ID。

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `token` | string | 是 | GitLab Webhook Secret Token，用于验证请求来源 |
| `gitlab_url` | string | 否 | GitLab 实例地址，默认 `https://gitlab.com` |
| `gitlab_token` | string | 否 | GitLab Personal Access Token，用于加载仓库中的模板文件 |
| `notification_path` | string | 否 | 模板文件在仓库中的路径，默认 `.gitlab/notifications` |

## `[[projects.<key>.bots]]` 机器人配置

每个项目可以绑定多个机器人。

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `type` | string | 是 | 机器人类型（`qywx` / `feishu` / `dingtalk` / `slack` / `telegram` / `discord` / `email` / `webhook`） |
| `id` | string | 否 | 自定义实例 ID，用于模板文件名的 `bot_id` 级匹配 |
| `name` | string | 是 | 机器人显示名称 |
| `webhook_url` | string | 是 | 机器人 Webhook 地址 |

### `id` 命名规则

- 全小写字母和下划线
- 不能与预定义修饰符冲突（不能使用 `text`、`markdown`、`news`、`json` 等消息格式名）
- 同一项目内唯一

## 完整示例

```toml
# 服务配置
[server]
port = 3000
log_level = "info"
log_dir = "./logs"

# 项目 A
[projects."team-a/frontend"]
token = "secret-token-for-team-a"
gitlab_url = "https://gitlab.example.com"
gitlab_token = "glpat-xxxxxxxxx"
notification_path = ".gitlab/notifications"

# 项目 A - 企业微信文本机器人
[[projects."team-a/frontend".bots]]
type = "qywx"
id = "text_bot"
name = "前端通知-文本"
webhook_url = "https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=key-1"

# 项目 A - 企业微信 Markdown 机器人
[[projects."team-a/frontend".bots]]
type = "qywx"
id = "md_bot"
name = "前端通知-Markdown"
webhook_url = "https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=key-2"

# 项目 B
[projects."team-b/backend"]
token = "secret-token-for-team-b"
gitlab_url = "https://gitlab.example.com"
gitlab_token = "glpat-yyyyyyyyy"

[[projects."team-b/backend".bots]]
type = "qywx"
name = "后端通知"
webhook_url = "https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=key-3"
```

## 热重载

系统使用 [chokidar](https://github.com/paulmillr/chokidar) 监听 `config.toml` 文件变更。修改配置后自动重新加载，无需重启服务。

- 配置校验失败时保持旧配置不变，并记录错误日志
- 防抖间隔 300ms，避免频繁重载
