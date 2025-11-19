@echo off
chcp 65001 >nul
echo ========================================
echo AOCR 项目发布脚本
echo ========================================
echo.

REM 检查Git状态
echo 📝 检查Git状态...
git status
echo.

set /p continue="是否继续发布？(y/n): "
if /i not "%continue%"=="y" (
    echo ❌ 已取消发布
    pause
    exit /b 0
)

echo.
echo ========================================
echo 📝 重新开始 Git 历史
echo ========================================
echo 🗑️  删除旧的 Git 历史...
rd /s /q .git
git init
echo ✅ Git 已重新初始化

echo.
echo 📝 提交修改并创建标签
git add .
git commit -m "feat: 首次发布 aocr v1.0.0"
if %errorlevel% neq 0 (
    echo ❌ 提交失败
    pause
    exit /b 1
) else (
    echo ✅ 修改已提交
)

git tag -a v1.0.0 -m "Release v1.0.0"
echo ✅ 标签 v1.0.0 已创建

echo.
echo 📝 添加远程仓库...
git remote add origin https://github.com/anohanafes/aocr.git
git remote add gitee https://gitee.com/wang-qiuning/aocr.git
echo ✅ 远程仓库已添加

echo.
echo ========================================
echo 1️⃣  配置GitHub代理
echo ========================================
git config --global http.proxy http://127.0.0.1:7897
git config --global https.proxy http://127.0.0.1:7897
echo ✅ 代理已配置

echo.
echo ========================================
echo 2️⃣  推送到 GitHub
echo ========================================
git branch -M main
git push -f origin main
if %errorlevel% neq 0 (
    echo ❌ GitHub 推送失败
    pause
    exit /b 1
) else (
    echo ✅ 已推送到 GitHub
    git push -f origin --tags
    echo ✅ Tags 已推送到 GitHub
)

echo.
echo ========================================
echo 3️⃣  取消代理配置
echo ========================================
git config --global --unset http.proxy
git config --global --unset https.proxy
echo ✅ 代理已取消

echo.
echo ========================================
echo 4️⃣  推送到 Gitee
echo ========================================
git push -f gitee main
if %errorlevel% neq 0 (
    echo ⚠️  Gitee 推送失败
) else (
    echo ✅ 已推送到 Gitee
    git push -f gitee --tags
    echo ✅ Tags 已推送到 Gitee
)

echo.
echo ========================================
echo 5️⃣  发布到 npm
echo ========================================
set /p publish_npm="是否发布到 npm？(y/n): "
if /i "%publish_npm%"=="y" (
    npm config set registry https://registry.npmjs.org/
    echo 开始发布...
    npm publish --access public
    if %errorlevel% neq 0 (
        echo ❌ npm 发布失败
    ) else (
        echo ✅ 已发布到 npm
    )
) else (
    echo ⏭️  跳过 npm 发布
)

echo.
echo ========================================
echo ✅ 发布完成！
echo ========================================
echo.
echo 📦 发布信息：
echo - GitHub: https://github.com/anohanafes/aocr
echo - Gitee: https://gitee.com/wang-qiuning/aocr
echo - npm: https://www.npmjs.com/package/@anohanafes/aocr
echo.

pause
