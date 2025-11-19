# Changelog

所有重要的项目更改都将记录在此文件中。

本项目遵循 [语义化版本](https://semver.org/lang/zh-CN/)。

---

## [1.0.0] - 2025-11-19

### ✨ 新增功能

- 🎉 首次发布
- 🚀 支持 PP-OCRv4/v5 双模型
- 📄 支持图片和 PDF 文件识别
- 🔄 一键切换 v4/v5 模型
- 🌐 完全离线运行，保护隐私
- 📦 提供 Windows/Linux 离线安装包
- 🎯 支持进度回调
- 💾 自动缓存优化
- 🔧 智能并发控制

### 📊 性能

- v4 模型：6-8秒/页，准确率 96-98%
- v5 模型：10-12秒/页，准确率 99%+
- 支持 PDF 批量处理
- 智能动态并发调整

### 🛠️ 技术栈

- 后端：Flask + RapidOCR + ONNX Runtime
- 前端：原生 JavaScript
- OCR引擎：PP-OCRv4/v5
- PDF处理：PDF.js + pdf2image
- Python版本：3.7-3.11（在线），3.9（离线包）

### 📦 发布平台

- npm: [@anohanafes/aocr](https://www.npmjs.com/package/@anohanafes/aocr)
- GitHub: [anohanafes/aocr](https://github.com/anohanafes/aocr)
- Gitee: [wang-qiuning/aocr](https://gitee.com/wang-qiuning/aocr)

---

## [Unreleased]

### 计划功能

- [ ] 支持更多语言（英文、日文等）
- [ ] GPU 加速支持
- [ ] 批量文件处理 API
- [ ] 自定义训练模型支持
- [ ] Docker 镜像
- [ ] Web UI 管理界面

---

## 版本规范

- **主版本号（Major）**: 不兼容的 API 修改
- **次版本号（Minor）**: 向下兼容的功能性新增
- **修订号（Patch）**: 向下兼容的问题修正

---

## 贡献指南

如果你想为本项目做出贡献，请：

1. 查看 [Issues](https://github.com/anohanafes/aocr/issues)
2. Fork 本仓库
3. 创建特性分支
4. 提交 Pull Request

---

[1.0.0]: https://github.com/anohanafes/aocr/releases/tag/v1.0.0
[Unreleased]: https://github.com/anohanafes/aocr/compare/v1.0.0...HEAD
