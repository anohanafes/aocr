#!/bin/bash

echo "========================================"
echo "离线安装 OCR 项目依赖 (Linux x64)"
echo "========================================"
echo ""

# 检查Python是否安装
if ! command -v python3 &> /dev/null; then
    echo "❌ 错误: 未找到Python3，请先安装Python 3.9"
    exit 1
fi

echo "✅ 检测到Python环境"
python3 --version
echo ""
echo "⚠️  注意: 离线包仅支持 Python 3.9"
echo "   如果你的Python版本不是3.9，请使用在线安装:"
echo "   pip3 install -r backend/requirements.txt"
echo ""

# 获取脚本所在目录
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
PROJECT_ROOT="$( cd "$SCRIPT_DIR/.." && pwd )"

# 检查是否安装了poppler-utils
echo "📦 检查系统依赖..."
if ! command -v pdfinfo &> /dev/null; then
    echo "⚠️  警告: 未找到 poppler-utils，PDF转换功能可能无法使用"
    echo "   请运行: sudo apt-get install poppler-utils  (Ubuntu/Debian)"
    echo "   或运行: sudo yum install poppler-utils  (CentOS/RHEL)"
    echo ""
fi

# 升级pip（可选）
echo "📦 升级pip..."
python3 -m pip install --upgrade pip --no-index --find-links="$SCRIPT_DIR" 2>/dev/null || echo "   (可选步骤，失败不影响安装)"
echo ""

# 安装所有依赖
echo "📦 开始安装依赖包..."
python3 -m pip install --no-index --find-links="$SCRIPT_DIR" -r "$PROJECT_ROOT/backend/requirements.txt"

if [ $? -eq 0 ]; then
    echo ""
    echo "========================================"
    echo "✅ 安装完成！"
    echo "========================================"
    echo ""
    echo "下一步："
    echo "1. cd backend"
    echo "2. python3 app.py"
    echo ""
    echo "或者使用systemd服务（生产环境）："
    echo "sudo systemctl start anoocr"
    echo ""
else
    echo ""
    echo "========================================"
    echo "❌ 安装失败，请检查错误信息"
    echo "========================================"
    echo ""
    exit 1
fi
