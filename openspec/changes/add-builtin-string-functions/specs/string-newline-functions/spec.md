## ADDED Requirements

### Requirement: strip_newlines 函数

模板引擎 SHALL 提供 `strip_newlines(str, replacement?)` 内置函数，将字符串中的所有换行符替换为指定字符并合并连续空白。

- 参数 `str`：输入字符串，支持 `null`/`undefined`（返回空字符串）
- 参数 `replacement`：可选，替换字符，默认为单个空格 `' '`
- 函数 SHALL 处理 `\n`、`\r`、`\r\n` 三种换行格式
- 替换后 SHALL 合并连续空白字符为单个空格，并 trim 首尾空白

#### Scenario: 替换多行 commit message 中的换行符
- **WHEN** 调用 `strip_newlines("feat: add feature\n\nDetailed description")`
- **THEN** 返回 `"feat: add feature Detailed description"`

#### Scenario: 使用自定义替换字符
- **WHEN** 调用 `strip_newlines("line1\nline2\nline3", " | ")`
- **THEN** 返回 `"line1 | line2 | line3"`

#### Scenario: 处理 null/undefined 输入
- **WHEN** 调用 `strip_newlines(null)` 或 `strip_newlines(undefined)`
- **THEN** 返回空字符串 `""`

#### Scenario: 处理 Windows 换行符
- **WHEN** 调用 `strip_newlines("line1\r\nline2\rline3")`
- **THEN** 返回 `"line1 line2 line3"`

### Requirement: first_line 函数

模板引擎 SHALL 提供 `first_line(str)` 内置函数，提取字符串的第一行内容。

- 参数 `str`：输入字符串，支持 `null`/`undefined`（返回空字符串）
- 函数 SHALL 返回第一个换行符（`\n` 或 `\r`）之前的内容，trim 首尾空白

#### Scenario: 提取 commit message 的 subject 行
- **WHEN** 调用 `first_line("feat: add feature\n\nDetailed description")`
- **THEN** 返回 `"feat: add feature"`

#### Scenario: 无换行符的字符串
- **WHEN** 调用 `first_line("single line")`
- **THEN** 返回 `"single line"`

#### Scenario: 处理 null/undefined 输入
- **WHEN** 调用 `first_line(null)` 或 `first_line(undefined)`
- **THEN** 返回空字符串 `""`

#### Scenario: 空行开头的字符串
- **WHEN** 调用 `first_line("\nactual content")`
- **THEN** 返回空字符串 `""`

### Requirement: 函数注册

`strip_newlines` 和 `first_line` SHALL 通过 `getBuiltinFunctions()` 注册，在 Nunjucks 引擎中同时作为全局函数和过滤器可用，在 JS 沙箱中作为上下文变量可用。

#### Scenario: Nunjucks 模板中使用 strip_newlines
- **WHEN** Nunjucks 模板包含 `{{ strip_newlines(message) }}` 或 `{{ message | strip_newlines }}`
- **THEN** 模板引擎正确调用函数并输出处理后的字符串

#### Scenario: JS 模板中使用 first_line
- **WHEN** JS 模板包含 `first_line(message)`
- **THEN** 沙箱中可正确调用函数并返回处理后的字符串
