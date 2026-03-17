## Context

调试器页面（`src/app/debug/page.tsx`）当前有两个输入区域：左侧 Webhook JSON 数据、右侧模板编辑框。切换 Webhook 示例时左侧自动填充对应 JSON，但右侧模板始终为固定默认值 `{{ object_kind }} {{ action_or_status }} by {{ user.name }}`。

现有 13 个 Webhook 示例按文件粒度组织（`pipeline.success.json`、`pipeline.failed.json` 等），去重后覆盖 7 种 `object_kind`：`pipeline`、`build`（别名 `pipeline.job`）、`push`、`tag_push`、`merge_request`、`issue`、`note`。

## Goals / Non-Goals

**Goals:**
- 为每种 object_kind 提供 j2 和 js 两种引擎的示例模板文件
- 切换 Webhook 示例或模板引擎时自动加载并覆盖模板输入框
- 示例模板内容采用纯文本格式（非 Markdown / news），展示常用字段和内置函数用法

**Non-Goals:**
- 不支持按 action/status 细分模板（`pipeline.success` 和 `pipeline.failed` 共用同一模板）
- 不实现 dirty flag 或防覆盖机制，任何切换都直接覆盖
- 不支持用户自定义/上传示例模板

## Decisions

### D1: 模板按 object_kind 粒度组织

**选择**: 按 `object_kind`（经别名映射后）组织，7 种 × 2 引擎 = 14 个文件。

**理由**: 同类事件模板结构相似（如 `pipeline.success` 和 `pipeline.failed`），区别仅在于渲染时的变量值。这也符合通知模板的设计哲学 — 一个模板服务多种状态。

**替代方案**: 按 sample 文件粒度（13 × 2 = 26 个），维护量大且大量重复。

### D2: 独立文件存储

**选择**: `webhook-template-sample/` 目录下每个模板独立文件，命名规则 `<prefix>.<engine>`。

```
webhook-template-sample/
├── pipeline.j2
├── pipeline.js
├── pipeline.job.j2
├── pipeline.job.js
├── push.j2
├── push.js
├── tag_push.j2
├── tag_push.js
├── merge_request.j2
├── merge_request.js
├── issue.j2
├── issue.js
├── note.j2
└── note.js
```

**理由**: 独立文件可在编辑器中获得语法高亮，便于维护和审查。

**替代方案**:
- 前端 Map 硬编码：多行字符串在 TSX 中不够直观
- JSON 文件：多行模板需要转义，编辑体验差

### D3: index.json 增加 templateKey 字段

**选择**: 在 `webhook-samples/index.json` 每个 sample 中增加 `templateKey` 字段，值为别名映射后的 object_kind 前缀。

```json
{ "file": "pipeline.success.json", "label": "Pipeline Success", "templateKey": "pipeline" }
{ "file": "job.success.json", "label": "Job Success", "templateKey": "pipeline.job" }
```

**理由**: `build` → `pipeline.job` 的别名映射无法从文件名直接推导，需要显式声明。将映射关系放在 index 中而非前端，避免前端重复维护映射逻辑。

### D4: 复用 samples API 加载模板

**选择**: 扩展现有 `/api/debug/samples` 端点，增加 `template` 和 `engine` 查询参数。

```
GET /api/debug/samples?template=pipeline&engine=j2
→ 读取 webhook-template-sample/pipeline.j2，返回纯文本
```

**理由**: 复用现有 API 路由，避免新增端点。模板文件在项目根目录（非 `public/`），需要 API route 读取。

### D5: 切换时始终覆盖模板

**选择**: 切换 Webhook 示例或模板引擎时，无条件覆盖模板输入框内容。

**理由**: 用户明确要求不实现 dirty flag，保持交互简单。调试器定位是快速试验，不是编辑器。

## Risks / Trade-offs

- **[模板内容质量]** 示例模板需要覆盖各事件类型的常用字段和内置函数，编写质量直接影响用户体验 → 在模板中注释说明关键字段含义
- **[切换覆盖丢失]** 用户编辑的模板在切换时被覆盖 → 这是已确认的设计决策，调试器定位为快速试验工具
