## ADDED Requirements

### Requirement: GitHub Actions CI/CD 流水线
系统 SHALL 配置 GitHub Actions 工作流，MUST 包含：
- PR 触发：运行 lint、类型检查、单元测试、构建
- 主分支推送：运行完整测试 + Docker 镜像构建推送
- Changesets 发布流程：自动创建 Release PR，合并后发布新版本

#### Scenario: PR 提交检查
- **WHEN** 开发者向默认分支提交 Pull Request
- **THEN** GitHub Actions 自动运行 lint、类型检查和测试，全部通过后 PR 显示绿色状态

#### Scenario: 测试失败阻塞合并
- **WHEN** PR 中的测试用例失败
- **THEN** GitHub Actions 报告失败状态，PR 不允许合并

#### Scenario: Changesets Release PR
- **WHEN** 默认分支上存在未消费的 changeset markdown 文件
- **THEN** GitHub Actions 自动创建或更新 Release PR，其中包含版本更新和 CHANGELOG 变更

#### Scenario: 发布新版本
- **WHEN** Release PR 被合并到默认分支
- **THEN** GitHub Actions 自动发布 npm 包（如适用）、创建 GitHub Release 和 Git Tag，并构建推送 Docker 镜像

### Requirement: GitLab CI/CD 流水线
系统 SHALL 提供 `.gitlab-ci.yml` 配置，MUST 支持在 GitLab 环境下运行同等的 CI/CD 流程。

#### Scenario: GitLab MR 检查
- **WHEN** 开发者在 GitLab 创建 Merge Request
- **THEN** GitLab CI 自动运行 lint、类型检查和测试

#### Scenario: GitLab 镜像构建
- **WHEN** 代码合并到默认分支
- **THEN** GitLab CI 自动构建 Docker 镜像

### Requirement: Docker 镜像构建
系统 SHALL 提供多阶段 Dockerfile，MUST 满足：
- 基于 Node.js Alpine 镜像（最小化体积）
- 多阶段构建：依赖安装 → 构建 → 生产镜像
- 生产镜像仅包含运行时必需的文件
- 支持 `config.toml` 挂载和日志目录挂载
- 构建阶段使用占位符 `__GWHN_BASE_PATH__` 作为 `basePath` 编译到产物中
- 生产镜像中将构建产物保留一份只读模板 `.next.orig/`，供 entrypoint 每次启动时复制使用

#### Scenario: 构建 Docker 镜像
- **WHEN** 执行 `docker build -t gitlab-webhook-notifier .`
- **THEN** 成功构建生产级镜像，产物中包含 `.next.orig/`（含占位符）和 `docker-entrypoint.sh`

#### Scenario: Docker Compose 启动
- **WHEN** 用户在项目根目录执行 `docker compose up`
- **THEN** 服务成功启动，可通过配置的端口访问

### Requirement: 自定义二级路径部署
系统 SHALL 支持通过运行时环境变量 `BASE_PATH` 配置部署的二级路径前缀。系统 MUST 在容器启动时自动将构建产物中的占位符替换为实际路径值。`BASE_PATH` 为空时系统部署在根路径。

#### Scenario: 部署到二级路径
- **WHEN** 使用 `docker run -e BASE_PATH=/gitlab-notifier` 启动容器
- **THEN** entrypoint 将 `.next.orig/` 复制到 `.next/` 并替换占位符为 `/gitlab-notifier`，所有页面路由和 API 端点自动加上 `/gitlab-notifier` 前缀

#### Scenario: 部署到根路径（默认）
- **WHEN** 启动容器时不设置 `BASE_PATH` 环境变量
- **THEN** 占位符被替换为空字符串，系统运行在根路径 `/` 下

#### Scenario: 容器重启保持幂等
- **WHEN** 容器被重启或 Pod 被重新调度
- **THEN** entrypoint 从只读模板 `.next.orig/` 重新复制并替换，确保每次启动结果一致

### Requirement: Changesets 版本管理
系统 SHALL 使用 Changesets 管理版本和 CHANGELOG。开发者 MUST 在提交功能变更时附带 changeset 文件。

#### Scenario: 添加 changeset
- **WHEN** 开发者完成功能开发
- **THEN** 通过 `npx changeset` 创建变更描述文件

#### Scenario: 自动更新版本号
- **WHEN** Release PR 合并时
- **THEN** Changesets 自动递增版本号并更新 CHANGELOG.md
