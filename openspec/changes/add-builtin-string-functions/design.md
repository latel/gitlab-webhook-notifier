## Context

`src/lib/template/builtin-functions.ts` 中已有 5 个内置函数（`duration_format`、`date_format`、`truncate`、`url_encode`、`json_dumps`），通过 `getBuiltinFunctions()` 统一导出，由 Nunjucks 引擎同时注册为全局函数和过滤器，JS 沙箱则作为上下文变量注入。

新增函数只需遵循同一模式：在该文件中实现函数 → 添加到 `getBuiltinFunctions()` 返回值 → 自动可用于所有模板引擎。

## Goals / Non-Goals

**Goals:**
- 新增 `strip_newlines` 和 `first_line` 两个纯函数，处理字符串中的换行符
- 遵循现有内置函数的健壮性模式（null/undefined 安全，返回空字符串）
- 补充对应的单元测试

**Non-Goals:**
- 不修改现有示例模板（用户按需使用新函数）
- 不修改引擎注册机制（已有的注册流程自动覆盖新函数）

## Decisions

### 1. `strip_newlines` 的替换策略

**选择**: 将所有换行符（`\r\n`、`\r`、`\n`）替换为 `replacement` 参数（默认空格），然后合并连续空白为单个空格并 trim。

**替代方案**: 仅替换 `\n`，不处理 `\r`。

**理由**: GitLab API 返回的 commit message 可能包含 `\r\n`（Windows 环境提交），统一处理更健壮。合并连续空白避免出现多个连续空格（例如 `\n\n` → `"  "`）。

### 2. `first_line` 的边界处理

**选择**: 取第一个 `\n` 或 `\r` 之前的内容，trim 后返回。空字符串和纯换行字符串返回空字符串。

**理由**: commit message 的 subject 行就是第一个换行之前的内容，这是 Git 惯例。trim 去除可能存在的前后空白。

### 3. 函数放置位置

**选择**: 直接添加到 `builtin-functions.ts`，与现有函数并列。

**替代方案**: 拆分为 `builtin-string-functions.ts` 单独文件。

**理由**: 目前总共只有 7 个函数，拆分文件增加不必要的复杂度。等函数数量显著增长时再拆分。

## Risks / Trade-offs

- **[命名风格]** → Nunjucks 原生有 `replace` 过滤器可实现类似功能，但 `strip_newlines` 和 `first_line` 语义更明确，且 JS 引擎中不可用 Nunjucks 原生过滤器，统一内置函数更一致。
