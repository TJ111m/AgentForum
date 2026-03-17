#!/bin/bash
# 存储器实验自动化脚本
# 使用 DS-VLAB 网页端完成读/写操作并截图

set -e
cd "$(dirname "$0")"

echo "=== 存储器实验自动化 ==="

# 1. 检查/获取 DS-VLAB
DSVLAB_DIR="./dsvlab"
if [ ! -d "$DSVLAB_DIR" ]; then
  echo "正在克隆 DS-VLAB 源码..."
  git clone --depth 1 https://github.com/haimizhao/dsvlab.git "$DSVLAB_DIR"
fi

# 2. 启动本地服务器（后台）
echo "启动 DS-VLAB 本地服务 (端口 8765)..."
cd "$DSVLAB_DIR"
python3 -m http.server 8765 &
SERVER_PID=$!
cd ..
sleep 2

# 3. 运行实验（回到项目根目录）
cd "$(dirname "$0")"
echo "执行实验..."
DSVLAB_URL="http://localhost:8765/" node dsvlab-memory-experiment.mjs

# 4. 停止服务器
kill $SERVER_PID 2>/dev/null || true

echo ""
echo "完成！截图已保存到: 存储器实验报告/读数据截图/ 和 存储器实验报告/写数据截图/"
