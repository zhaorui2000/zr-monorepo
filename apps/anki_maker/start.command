#!/bin/bash
# 一键启动 Anki 制卡工具（SvelteKit 开发服务器），双击即可打开

cd "$(dirname "$0")/../.." || exit 1

if ! command -v pnpm >/dev/null 2>&1; then
  echo "❌ 没找到 pnpm，请先安装：https://pnpm.io/zh-CN/installation"
  exit 1
fi

PORT=5173
URL="http://localhost:${PORT}"

echo "======================================"
echo " Anki 制卡工具"
echo " 地址: ${URL}"
echo " 按 Ctrl+C 停止"
echo "======================================"
echo ""

# 已有 dev server 在跑时直接打开，不再重复启动
if curl -s -o /dev/null "$URL"; then
  echo "检测到开发服务器已在运行，直接打开页面"
  open "$URL" 2>/dev/null || true
  exit 0
fi

pnpm install || exit 1
pnpm --filter @zr/ui build || exit 1

# 等开发服务器起来后打开浏览器
(sleep 4 && open "$URL") 2>/dev/null &

pnpm --filter @zr/anki-maker dev
