## 1. 示例模板文件

- [x] 1.1 创建 `webhook-template-sample/` 目录，编写 7 个 Jinja2 示例模板（`pipeline.j2`、`pipeline.job.j2`、`push.j2`、`tag_push.j2`、`merge_request.j2`、`issue.j2`、`note.j2`），每个模板使用该事件类型的常用字段和至少一个内置函数，渲染输出为纯文本
- [x] 1.2 编写 7 个 JavaScript 示例模板（`pipeline.js`、`pipeline.job.js`、`push.js`、`tag_push.js`、`merge_request.js`、`issue.js`、`note.js`），功能与 j2 对应版本等价

## 2. 数据索引更新

- [x] 2.1 修改 `webhook-samples/index.json`，为每个 sample 增加 `templateKey` 字段（如 `"pipeline"`、`"pipeline.job"` 等）

## 3. API 扩展

- [x] 3.1 扩展 `src/app/api/debug/samples/route.ts`，支持 `template` + `engine` 查询参数，从 `webhook-template-sample/` 目录读取并返回模板文件内容（text/plain），不存在时返回 404

## 4. 前端联动

- [x] 4.1 修改 `src/app/debug/page.tsx`：切换 Webhook 示例时，根据 sample 的 `templateKey` 和当前引擎自动加载示例模板并覆盖模板输入框
- [x] 4.2 修改 `src/app/debug/page.tsx`：切换模板引擎时，若已选中 sample，根据其 `templateKey` 加载对应引擎的示例模板并覆盖模板输入框

## 5. 测试

- [x] 5.1 编写 API 端点测试：验证模板加载成功和 404 场景
- [x] 5.2 运行全量测试确保无回归
