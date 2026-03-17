# API 文档

## Webhook 端点

### POST `/api/webhook/gitlab`

接收 GitLab Webhook 事件。

**请求头：**

| Header | 必填 | 说明 |
|--------|------|------|
| `Content-Type` | 是 | `application/json` |
| `X-Gitlab-Token` | 是 | Webhook Secret Token（与项目配置中的 `token` 匹配） |
| `User-Agent` | 否 | GitLab 自动发送，包含版本信息（如 `GitLab/17.5.0-pre`），用于版本适配 |

**请求体：** GitLab Webhook 原始 JSON payload。

**响应：**

| 状态码 | 说明 |
|--------|------|
| 200 | `{ "status": "ok" }` — 事件已接受并异步处理 |
| 200 | `{ "status": "ignored", "reason": "unknown project" }` — 未配置的项目 |
| 400 | `{ "error": "Invalid JSON body" }` — 请求体不是有效 JSON |
| 400 | `{ "error": "Missing object_kind field" }` — 缺少事件类型字段 |
| 401 | `{ "error": "Invalid token" }` — Token 验证失败 |
| 503 | `{ "error": "Service not configured" }` — 服务尚未加载配置 |

**示例：**

```bash
curl -X POST http://localhost:3000/api/webhook/gitlab \
  -H "Content-Type: application/json" \
  -H "X-Gitlab-Token: your-secret-token" \
  -d '{"object_kind": "pipeline", "object_attributes": {"status": "success"}, "project": {"path_with_namespace": "mygroup/myproject", "id": 1}}'
```

---

## 统计数据 API

### GET `/api/stats`

返回服务运行统计数据。

**响应体：**

```json
{
  "stats": {
    "eventsReceived": 100,
    "eventsProcessed": 95,
    "eventsFailed": 3,
    "eventsNoTemplate": 2,
    "messagesSent": 190,
    "messagesSuccess": 185,
    "messagesFailed": 5,
    "byProject": {
      "mygroup/myproject": {
        "eventsReceived": 50,
        "messagesSent": 100
      }
    }
  },
  "config": {
    "loaded": true,
    "projectCount": 2,
    "projects": ["mygroup/myproject", "team-b/backend"]
  },
  "cache": {
    "entries": 2,
    "lastRefresh": "2026-01-01T00:00:00.000Z"
  }
}
```

---

## 调试 API

### POST `/api/debug/render`

渲染模板并返回结果。用于模板调试器。

**请求体：**

```json
{
  "template": "流水线 {{ action_or_status }}",
  "webhookData": { "object_kind": "pipeline", "object_attributes": { "status": "success" } },
  "engine": "j2",
  "gitlabVersion": "17.5"
}
```

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `template` | string | 是 | 模板内容 |
| `webhookData` | object | 是 | Webhook JSON 数据 |
| `engine` | string | 否 | 模板引擎：`j2`（默认）或 `js` |
| `gitlabVersion` | string | 否 | GitLab 版本号，用于适配 |

**响应：**

成功：
```json
{
  "result": "流水线 success",
  "envelope": {
    "object_kind": "pipeline",
    "action_or_status": "success",
    "sub_type": ""
  }
}
```

失败：
```json
{
  "error": "Template render error: ..."
}
```

---

### GET `/api/debug/samples`

获取 Webhook 示例数据索引。

**响应体：**

```json
{
  "versions": [
    {
      "version": "17.5",
      "samples": [
        { "name": "Pipeline Success", "file": "pipeline.success.json" },
        { "name": "Pipeline Failed", "file": "pipeline.failed.json" }
      ]
    }
  ]
}
```

---

### GET `/api/debug/samples?version=17.5&file=pipeline.success.json`

获取指定版本的示例 Webhook JSON 数据。

**查询参数：**

| 参数 | 说明 |
|------|------|
| `version` | GitLab 版本号 |
| `file` | 示例文件名 |

**响应：** 示例 Webhook JSON 数据原文。
