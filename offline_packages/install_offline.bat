@echo off
chcp 65001 >nul
echo ========================================
echo 离线安装 OCR 项目依赖 (Windows x64)
echo ========================================
echo.

REM 检查Python是否安装
python --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ❌ 错误: 未找到Python，请先安装Python 3.9
    pause
    exit /b 1
)

echo ✅ 检测到Python环境
python --version
echo.
echo ⚠️  注意: 离线包仅支持 Python 3.9
echo    如果你的Python版本不是3.9，请使用在线安装:
echo    pip install -r backend/requirements.txt
echo.

REM 升级pip（可选）
echo 📦 升级pip...
python -m pip install --upgrade pip --no-index --find-links="%~dp0"
echo.

REM 安装所有依赖
echo 📦 开始安装依赖包...
python -m pip install --no-index --find-links="%~dp0" -r "%~dp0\..\backend\requirements.txt"

if %errorlevel% equ 0 (
    echo.
    echo ========================================
    echo ✅ 安装完成！
    echo ========================================
    echo.
    echo 下一步：
    echo 1. cd backend
    echo 2. python app.py
    echo.
) else (
    echo.
    echo ========================================
    echo ❌ 安装失败，请检查错误信息
    echo ========================================
    echo.
)

pause
