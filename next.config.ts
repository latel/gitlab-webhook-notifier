import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactCompiler: true,
  // basePath 支持运行时环境变量替换
  // 构建时使用占位符 __GWHN_BASE_PATH__，容器启动时 entrypoint 脚本会替换为实际值
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || '',
  output: 'standalone',
};

export default nextConfig;
