## Why

模板引擎的内置函数缺少字符串换行处理能力。GitLab Webhook 中 commit message 常包含多行文本（`subject\n\nbody`），在通知消息中直接展示会导致排版混乱。用户需要在模板中方便地去除或提取关键行，而现有的 `truncate` 只能截断长度，无法处理换行问题。

## What Changes

- 新增内置函数 `strip_newlines(str, replacement?)`：将字符串中的换行符替换为指定字符（默认空格），并合并连续空白
- 新增内置函数 `first_line(str)`：提取字符串的第一行（第一个换行符之前的内容）
- 两个函数同时注册到 Nunjucks 引擎（作为过滤器 + 全局函数）和 JS 模板沙箱

## Capabilities

### New Capabilities
- `string-newline-functions`: 提供 `strip_newlines` 和 `first_line` 两个内置模板函数，用于处理字符串中的换行符

### Modified Capabilities

（无）

## Impact

- **修改文件**：`src/lib/template/builtin-functions.ts`（新增函数实现 + 注册到 `getBuiltinFunctions()`）
- **测试文件**：`__tests__/lib/template/engine.test.ts`（新增函数的单元测试）
- **无 breaking change**，不影响现有模板行为
