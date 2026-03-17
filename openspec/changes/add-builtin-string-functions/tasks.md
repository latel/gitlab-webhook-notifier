## 1. 函数实现

- [x] 1.1 在 `src/lib/template/builtin-functions.ts` 中实现 `strip_newlines(str, replacement?)` 函数
- [x] 1.2 在 `src/lib/template/builtin-functions.ts` 中实现 `first_line(str)` 函数
- [x] 1.3 将 `strip_newlines` 和 `first_line` 添加到 `getBuiltinFunctions()` 返回值中

## 2. 单元测试

- [x] 2.1 在 `__tests__/lib/template/engine.test.ts` 中为 `strip_newlines` 添加测试（覆盖默认替换、自定义替换、null/undefined、Windows 换行）
- [x] 2.2 在 `__tests__/lib/template/engine.test.ts` 中为 `first_line` 添加测试（覆盖多行提取、无换行、null/undefined、空行开头）

## 3. 验证

- [x] 3.1 运行测试套件确认所有测试通过
