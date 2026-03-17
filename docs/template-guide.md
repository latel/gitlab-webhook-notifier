# 模板编写指南

通知模板存放在 GitLab 项目仓库中（默认路径 `.gitlab/notifications`），系统通过 GitLab API 动态加载。

## 模板引擎

系统支持两种模板引擎：

### Jinja2（Nunjucks）— `.j2` 扩展名

使用 [Nunjucks](https://mozilla.github.io/nunjucks/) 渲染，语法兼容 Jinja2。

```jinja2
流水线 {{ object_kind }} {{ action_or_status }}
项目: {{ project_name }}
分支: {{ branch }}
耗时: {{ duration_format(raw.object_attributes.duration) }}
```

配置说明：
- `autoescape`: 关闭（通知消息非 HTML）
- `throwOnUndefined`: 关闭（未定义变量输出空字符串）
- `trimBlocks`: 开启
- `lstripBlocks`: 开启

### JavaScript 沙箱 — `.js` 扩展名

使用 Node.js `vm` 模块在沙箱中执行，支持复杂逻辑。

```javascript
// 模板代码会被包裹在 IIFE 中执行
const status = raw.object_attributes?.status || 'unknown'
const emoji = status === 'success' ? '✅' : '❌'

// 返回字符串作为渲染结果
return `${emoji} 流水线 ${action_or_status}\n项目: ${project_name}\n分支: ${branch}`
```

- 超时限制：5 秒
- 返回值：字符串直接使用，对象会 JSON 序列化
- 沙箱内可用 API：`JSON`、`Math`、`Date`、`String`、`Number`、`Array`、`Object`、`RegExp`、`Map`、`Set`

## 文件命名规则

文件名决定了模板的匹配规则：

```
<object_kind>[.<sub_type>][.<action_or_status>][.<bot_modifier>][.<msg_format>].<engine>
```

### 各部分说明

| 部分 | 说明 | 示例 |
|------|------|------|
| `object_kind` | 事件类型（经别名映射后） | `pipeline`、`push`、`merge_request` |
| `sub_type` | 子类型 | `job`（pipeline 的 job 事件） |
| `action_or_status` | 动作或状态 | `success`、`failed`、`open`、`merge` |
| `bot_modifier` | 机器人匹配修饰符（`bot_id` 或 `bot_type`） | `my_bot`、`qywx` |
| `msg_format` | 消息格式 | `markdown`、`text`、`news` |
| `engine` | 模板引擎 | `j2`、`js` |

### 命名示例

```
# 基础模板
pipeline.success.j2                         # 流水线成功
pipeline.failed.markdown.j2                 # 流水线失败，Markdown 格式
merge_request.open.j2                       # MR 打开
push.j2                                     # Push 事件

# 带机器人修饰符
pipeline.success.my_bot.markdown.j2         # 专用于 my_bot 实例
pipeline.success.qywx.markdown.j2           # 企业微信类型通用
pipeline.success.markdown.j2                # 所有机器人通用

# Job 事件（object_kind=build，别名为 pipeline.job）
pipeline.job.deploy.success.j2              # deploy job 成功
pipeline.job.success.j2                     # 任意 job 成功

# JS 模板
pipeline.success.js                         # JS 引擎渲染
```

## 匹配优先级

系统使用 16 步优先级链，从最精确到最宽泛匹配：

1. **全匹配 + bot_id** — `pipeline.job.deploy.success.my_bot.markdown.j2`
2. **全匹配 + bot_type** — `pipeline.job.deploy.success.qywx.markdown.j2`
3. **全匹配** — `pipeline.job.deploy.success.markdown.j2`
4. **省略动作 + bot_id** — `pipeline.job.deploy.my_bot.markdown.j2`
5. **省略动作 + bot_type** — `pipeline.job.deploy.qywx.markdown.j2`
6. **省略动作** — `pipeline.job.deploy.markdown.j2`
7. **省略子类型 + bot_id** — `pipeline.success.my_bot.markdown.j2`
8. **省略子类型 + bot_type** — `pipeline.success.qywx.markdown.j2`
9. **省略子类型** — `pipeline.success.markdown.j2`
10. **仅事件类型 + bot_id** — `pipeline.my_bot.markdown.j2`
11. **仅事件类型 + bot_type** — `pipeline.qywx.markdown.j2`
12. **仅事件类型** — `pipeline.markdown.j2`

每步还会尝试无消息格式修饰符的版本，以及 `.js` 引擎后缀。

## 模板上下文

模板渲染时可用的变量：

### 事件信封字段（顶层）

| 变量 | 类型 | 说明 |
|------|------|------|
| `object_kind` | string | 事件类型 |
| `sub_type` | string | 子类型 |
| `action_or_status` | string | 动作/状态 |
| `project_id` | number | 项目 ID |
| `project_name` | string | 项目名称 |
| `project_path` | string | 项目完整路径 |
| `project_url` | string | 项目 URL |
| `ref` | string | 分支/标签引用 |
| `branch` | string | 分支名（从 ref 提取，去除 `refs/heads/` 前缀） |
| `user_name` | string | 触发用户名 |
| `user_username` | string | 触发用户登录名 |
| `timestamp` | string | 事件时间戳 |

### 原始数据

| 变量 | 类型 | 说明 |
|------|------|------|
| `raw` | object | 完整的 Webhook 原始 payload |

原始 payload 的字段同时会展开到顶层（与信封字段合并，信封字段优先）。

### 内置函数

| 函数 | 说明 | 示例 |
|------|------|------|
| `duration_format(seconds)` | 格式化持续时间 | `duration_format(125)` → `"2m 5s"` |
| `date_format(dateStr, format?)` | 格式化日期时间 | `date_format(ts, 'YYYY-MM-DD')` → `"2026-03-14"` |
| `truncate(str, length?, suffix?)` | 截断字符串 | `truncate(msg, 50)` → `"Hello..."` |
| `url_encode(str)` | URL 编码 | `url_encode('a b')` → `"a%20b"` |
| `json_dumps(obj, indent?)` | JSON 序列化 | `json_dumps(data, 2)` |

在 Jinja2 模板中，内置函数可以作为过滤器或全局函数使用：

```jinja2
{# 作为过滤器 #}
耗时: {{ raw.object_attributes.duration | duration_format }}
时间: {{ timestamp | date_format('YYYY-MM-DD') }}

{# 作为全局函数 #}
耗时: {{ duration_format(raw.object_attributes.duration) }}
```

在 JS 模板中直接调用：

```javascript
const dur = duration_format(raw.object_attributes.duration)
return `耗时: ${dur}`
```

## 别名映射

部分 `object_kind` 有别名映射，模板文件名使用映射后的名称：

| 原始 object_kind | 映射后 | 说明 |
|----------------|--------|------|
| `build` | `pipeline.job` | GitLab Job 事件的 object_kind 为 `build` |

## 模板调试

系统提供 Web UI 调试器，访问 `<base_url>/debug`：

1. 选择 GitLab 版本
2. 选择或粘贴 Webhook 示例数据
3. 编写模板代码
4. 选择模板引擎（Jinja2 / JS）
5. 点击渲染查看结果

调试器会走完整的 version-adapter 归一化 → 事件解析 → 模板渲染流程，确保结果与实际一致。
