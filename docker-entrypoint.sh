#!/bin/sh
set -e

# ── basePath 占位符替换 ──
# 从 .next.orig/（只读模板，含占位符）复制到 .next/（可写工作区）
# 确保每次启动都从干净的占位符版本开始，避免重复替换
echo "Preparing .next directory from template..."
rm -rf .next
cp -a .next.orig/. .next/

# 将占位符替换为运行时 BASE_PATH 值
# BASE_PATH 为空时替换为空字符串，即部署在根路径
if [ -n "${BASE_PATH:-}" ]; then
  echo "Replacing basePath placeholder with: ${BASE_PATH}"
else
  echo "No BASE_PATH set, deploying at root path"
fi

find .next -type f \( -name '*.js' -o -name '*.html' -o -name '*.json' \) -print0 | \
  xargs -0 sed -i "s|__GWHN_BASE_PATH__|${BASE_PATH:-}|g" 2>/dev/null || true

echo "Starting server..."
exec node server.js
