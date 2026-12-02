#!/bin/bash
# 一键启动本地 server，双击即可打开 Anki 制卡工具
# 目的：避开部分浏览器对 file:// 的限制

cd "$(dirname "$0")"

PORT=8766
URL="http://localhost:${PORT}/anki-maker.html"

echo "======================================"
echo " Anki 制卡工具 本地 Server"
echo " 地址: ${URL}"
echo " 按 Ctrl+C 停止"
echo "======================================"
echo ""

# 优先 Python3，其次 Python2，最后 Node
if command -v python3 >/dev/null 2>&1; then
  open "$URL" 2>/dev/null || true
  python3 -m http.server $PORT
elif command -v python >/dev/null 2>&1; then
  open "$URL" 2>/dev/null || true
  python -m SimpleHTTPServer $PORT
elif command -v npx >/dev/null 2>&1; then
  open "$URL" 2>/dev/null || true
  npx -y serve -l $PORT .
else
  echo "❌ 没找到 Python 或 Node"
  echo "直接双击 anki-maker.html 也能用（大多数浏览器允许 file:// 连接 AnkiConnect）"
  exit 1
fi
