# GitLab Webhook Notifier

GitLab Webhook 通知中间件服务。接收 GitLab Webhook 事件，从项目仓库动态加载通知模板，渲染后投递到企业微信等机器人渠道。

## 核心功能

- **Webhook 接收** — 接收 GitLab Webhook 事件，支持多项目配置和 Token 验证
- **模板驱动** — 通知模板存放在各 GitLab 仓库中，支持 Jinja2（Nunjucks）和 JavaScript 双引擎
- **智能路由** — 文件名修饰符系统实现 16 步优先级链，从最精确到最宽泛匹配模板
- **多机器人** — 支持企业微信，架构可扩展飞书、钉钉、Slack 等渠道
- **版本兼容** — GitLab 版本适配层，Floor-Match 策略兼容不同版本 Webhook 格式
- **Web UI** — 运行状态看板 + 交互式模板调试器
- **热重载** — TOML 配置文件变更自动生效，无需重启
- **Docker 部署** — 多阶段构建，支持自定义二级路径

## 快速开始

### 前置条件

- Node.js 22+
- npm 10+

### 本地开发

```bash
# 安装依赖
npm install

# 创建配置文件
cp config.example.toml config.toml
# 编辑 config.toml，填入 GitLab Token 和机器人 Webhook 地址

# 启动开发服务器
npm run dev
```

### Docker 部署

```bash
# 构建镜像
docker build -t gitlab-webhook-notifier .

# 使用 docker compose 启动
docker compose up -d
```

详细部署指南请参考 [docs/deployment.md](docs/deployment.md)。

## 架构概要

```
GitLab Webhook POST
       │
       ▼
  Webhook API Route
  (Token 验证 → 版本归一化 → 事件解析)
       │
       ▼
  通知流水线
  (项目配置 → 模板缓存 → 候选文件名生成 → 模板匹配 → 渲染)
       │
       ▼
  机器人投递
  (创建 Bot 实例 → 限流 → HTTP POST)
```

### 目录结构

```
src/
├── app/                        # Next.js App Router
│   ├── page.tsx                # 状态看板
│   ├── debug/page.tsx          # 模板调试器
│   └── api/
│       ├── webhook/gitlab/     # Webhook 接收端点
│       ├── stats/              # 统计数据 API
│       └── debug/              # 调试渲染 API + 示例数据 API
├── components/dashboard/       # 看板 UI 组件
└── lib/
    ├── logger/                 # 日志模块（pino + 按日轮转）
    ├── config/                 # TOML 配置加载 + 热重载
    ├── gitlab/                 # GitLab REST API 客户端
    ├── webhook/                # 事件解析、版本适配、路由
    ├── template/               # 模板引擎（Nunjucks + JS 沙箱）
    ├── notification/           # 模板缓存、配置加载、通知流水线
    ├── bot/                    # 机器人抽象、注册中心、限流器
    └── stats/                  # 运行统计收集
```

## 文档

- [配置说明](docs/configuration.md) — 配置文件详细说明和示例
- [模板编写指南](docs/template-guide.md) — 模板语法、文件命名规则、内置函数
- [部署指南](docs/deployment.md) — Docker 部署、环境变量、二级路径配置
- [API 文档](docs/api.md) — Webhook 端点、调试器 API

## 开发

```bash
# 运行测试
npm test

# 监听模式
npm run test:watch

# 测试覆盖率
npm run test:coverage

# 代码检查
npm run lint

# 类型检查
npx tsc --noEmit

# 构建
npm run build
```

### 版本管理

项目使用 [Changesets](https://github.com/changesets/changesets) 管理版本。提交功能变更时：

```bash
npx changeset         # 创建变更描述
npx changeset version # 更新版本号和 CHANGELOG（CI 自动执行）
```

## License

[MIT](LICENSE)
