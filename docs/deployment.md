# 部署指南

## Docker 部署

### 构建镜像

```bash
docker build -t gitlab-webhook-notifier .
```

### Docker Compose（推荐）

```bash
# 准备配置文件
cp config.example.toml config.toml
# 编辑 config.toml 填入实际配置

# 启动
docker compose up -d

# 查看日志
docker compose logs -f

# 停止
docker compose down
```

### 直接运行

```bash
docker run -d \
  --name gitlab-webhook-notifier \
  -p 3000:3000 \
  -v $(pwd)/config.toml:/app/config.toml:ro \
  -v $(pwd)/logs:/app/logs \
  gitlab-webhook-notifier
```

## 环境变量

| 变量 | 默认值 | 说明 |
|------|--------|------|
| `PORT` | `3000` | 服务监听端口 |
| `BASE_PATH` | (空) | 二级路径前缀（如 `/gitlab-notifier`） |
| `HOSTNAME` | `0.0.0.0` | 服务监听地址 |

## 二级路径部署

当需要将服务部署在反向代理的二级路径下时（如 `https://example.com/gitlab-notifier`），通过 `BASE_PATH` 环境变量配置：

```bash
docker run -d \
  -e BASE_PATH=/gitlab-notifier \
  -p 3000:3000 \
  -v $(pwd)/config.toml:/app/config.toml:ro \
  gitlab-webhook-notifier
```

Or in `docker-compose.yml`:

```yaml
services:
  gitlab-webhook-notifier:
    environment:
      - BASE_PATH=/gitlab-notifier
```

### 工作原理

1. 构建阶段使用 `__GWHN_BASE_PATH__` 占位符编译 Next.js 项目
2. 构建产物保存为只读模板 `.next.orig/`
3. 每次容器启动时，`docker-entrypoint.sh` 执行：
   - 从 `.next.orig/` 复制到 `.next/`
   - 使用 `sed` 将占位符替换为实际 `BASE_PATH` 值
   - 启动 Node.js 服务
4. 容器重启时重新执行上述流程，确保幂等性

### Nginx 反向代理示例

```nginx
location /gitlab-notifier/ {
    proxy_pass http://127.0.0.1:3000/gitlab-notifier/;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}
```

## 挂载说明

### 配置文件

以只读方式挂载 `config.toml`：

```bash
-v $(pwd)/config.toml:/app/config.toml:ro
```

系统支持配置热重载。需要修改配置时，直接编辑宿主机上的文件即可。

> 注意：以只读方式（`:ro`）挂载时，chokidar 仍能监听到文件变更（inode 替换），热重载正常工作。

### 日志目录

```bash
-v $(pwd)/logs:/app/logs
```

日志按日轮转，文件名格式 `app-YYYY-MM-DD.log`。同时输出到 stdout 和文件。

## GitLab Webhook 配置

1. 进入 GitLab 项目 → Settings → Webhooks
2. 填入 URL：`http://<your-host>:3000/api/webhook/gitlab`（有 BASE_PATH 时加上前缀）
3. 填入 Secret Token（与 `config.toml` 中的 `token` 一致）
4. 选择需要的触发事件（Push events、Pipeline events、Merge request events 等）
5. 保存后点击 Test 验证
