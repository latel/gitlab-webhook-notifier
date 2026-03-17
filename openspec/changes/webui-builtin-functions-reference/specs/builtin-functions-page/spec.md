## ADDED Requirements

### Requirement: 函数元数据 API

系统 SHALL 提供 `GET /api/debug/functions` 端点，返回所有内置模板函数的元数据 JSON 数组。每个函数元数据 SHALL 包含：`name`（函数名）、`description`（简要说明）、`params`（参数列表，每项含 `name`、`type`、`description`、`optional`、`default`）、`returns`（返回类型描述）、`examples`（示例数组，每项含 `code` 和 `output`）。

#### Scenario: 成功获取函数列表
- **WHEN** 客户端发送 `GET /api/debug/functions`
- **THEN** 响应状态码为 200，Content-Type 为 `application/json`，响应体为包含至少 5 个函数元数据的数组

#### Scenario: 函数元数据结构完整
- **WHEN** 客户端获取函数列表
- **THEN** 每个函数对象 MUST 包含 `name`、`description`、`params`、`returns`、`examples` 字段，且 `examples` 至少有 1 个条目

### Requirement: 内置函数参考页面

系统 SHALL 在 `/debug/functions` 路径下提供内置函数参考页面，包含左右两栏布局：
- 左栏为函数名目录，固定在可视区域（sticky）
- 右栏展示所有函数的详细信息，包括签名、描述、参数表格、示例代码和示例输出

#### Scenario: 页面显示所有内置函数
- **WHEN** 用户访问 `/debug/functions`
- **THEN** 页面左栏列出所有内置函数名称，右栏展示每个函数的完整详情

#### Scenario: 点击目录项跳转到对应函数
- **WHEN** 用户点击左栏中的某个函数名
- **THEN** 页面平滑滚动至右栏中该函数的详情区域

#### Scenario: URL hash 直接定位函数
- **WHEN** 用户通过 URL hash（如 `/debug/functions#duration_format`）访问页面
- **THEN** 页面自动滚动至对应函数的详情区域

### Requirement: 调试器页面增加跳转链接

模板调试器页面 (`/debug`) SHALL 在页头区域提供一个链接，跳转至内置函数参考页面 (`/debug/functions`)。

#### Scenario: 从调试器导航到函数参考
- **WHEN** 用户在模板调试器页面点击"内置函数"链接
- **THEN** 浏览器跳转至 `/debug/functions` 页面

### Requirement: 视觉风格一致

内置函数参考页面 SHALL 使用与现有页面（Dashboard、模板调试器）一致的 zinc 色系明暗主题样式。

#### Scenario: 暗色模式下正常显示
- **WHEN** 用户在暗色模式下访问 `/debug/functions`
- **THEN** 所有元素使用 dark 变体样式，文本可读性良好，无裸白背景
