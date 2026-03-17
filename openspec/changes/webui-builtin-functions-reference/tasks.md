## 1. 函数元数据层

- [x] 1.1 在 `src/lib/template/builtin-functions.ts` 中新增 `BuiltinFunctionMeta` 类型定义和 `getBuiltinFunctionsMeta()` 函数，为每个内置函数提供结构化元数据（name、description、params、returns、examples）
- [x] 1.2 为现有 5 个内置函数（duration_format、date_format、truncate、url_encode、json_dumps）编写完整的元数据条目

## 2. API 路由

- [x] 2.1 创建 `src/app/api/debug/functions/route.ts`，实现 GET 端点，调用 `getBuiltinFunctionsMeta()` 返回 JSON 数组

## 3. 内置函数参考页面

- [x] 3.1 创建 `src/app/debug/functions/page.tsx`，实现左右双栏布局：左侧 sticky 函数目录、右侧函数详情列表
- [x] 3.2 实现左侧目录点击时平滑滚动至对应函数详情区域（使用锚点 + scroll-behavior: smooth + scroll-margin-top）
- [x] 3.3 实现右侧每个函数的展示卡片：函数签名、描述、参数表格、示例代码块和输出
- [x] 3.4 确保页面支持 URL hash 直接定位（如 `/debug/functions#duration_format`）
- [x] 3.5 适配明暗主题，使用与现有页面一致的 zinc 色系样式

## 4. 调试器页面集成

- [x] 4.1 在 `src/app/debug/page.tsx` 页头区域新增"内置函数"跳转链接至 `/debug/functions`

## 5. 验证

- [x] 5.1 手动验证页面渲染、目录滚动、hash 定位、明暗主题切换均正常
