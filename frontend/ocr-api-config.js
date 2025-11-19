/**
 * OCR API 配置文件
 * 所有配置项都可以在这里统一管理
 */

const OCRConfig = {
    // ========== 后端服务配置 ==========
    backend: {
        // API 基础地址
        baseUrl: 'http://127.0.0.1:5001',
        // OCR 接口路径
        ocrEndpoint: '/api/ocr',
        // 请求超时时间（毫秒）
        timeout: 60000
    },

    // ========== 模型配置 ==========
    model: {
        // ⭐⭐⭐ 全局配置：只需修改这一个地方！⭐⭐⭐
        // 
        // OCR 模型版本选择：
        // 'v4': PP-OCRv4 (速度快，准确率 96-97%)  ⭐ 推荐日常使用
        // 'v5': PP-OCRv5 (准确率高 98-99%，但慢 3 倍)
        // version: 'v4',  // 🔥 全局配置！改这里会同步更新前端和后端
        version: 'v5',  // 🔥 全局配置！改这里会同步更新前端和后端
        
        // 说明：
        // v4: 6-8秒/页（首次15-18s），适合日常文档、批量处理 ⭐
        // v5: 10-12秒/页，适合极模糊文档、手写字、复杂背景
        
        // ⚠️ 重要：
        // 1. 修改此配置后，前端会自动应用新配置（刷新页面）
        // 2. 后端启动时会自动读取此配置，无需手动同步！
        // 3. 如果后端已启动，需要重启后端生效
    },

    // ========== 图像处理配置 ==========
    image: {
        // 图像质量/分辨率缩放比例
        // 1.0 = 原始大小（极速）⭐ 推荐 v4 清晰文档
        // 1.2 = 120%（推荐首次扫描）⭐ 推荐 v4 日常使用（防止"姗"→"珊"）
        // 1.5 = 150%（平衡）⭐ 推荐 v4 复杂文档
        // 1.6 = 160%（速度优先）- 推荐 v5 日常使用
        // 1.8 = 180%（精度优先）- 推荐 v5 复杂文档
        // 2.0 = 200%（极高精度，慢 30%）
        // 3.0 = 300%（超清精度，慢 2-3 倍）
        quality: 1.6,  // 🔥 精度优先：1.6倍（16核可以处理，准确率99%+）
        
        // 对比度增强
        enhanceContrast: true,  // 🔥 精度优先：开启（提升低对比度图像识别）
        contrastFactor: 1.4,    // 🔥 精度优先：1.4（更强对比度）
        
        // 锐化处理
        sharpen: true,  // 🔥 精度优先：开启（区分相似字，如"姗"vs"珊"）
        
        // 输出格式（v5 建议使用 PNG，保留所有细节）
        format: 'image/png',  // 🔥 精度优先：PNG无损格式
        // format: 'image/jpeg',
        
        // JPEG 质量（0.95 高质量，确保文字清晰）
        jpegQuality: 0.95
    },

    // ========== PDF 处理配置 ==========
    pdf: {
        // 是否启用流水线并发模式（推荐）
        // true = 流水线模式（边转换边识别，快30-50%）
        // false = 分批模式（先转换所有页面，再分批识别）
        pipelineMode: true,
        
        // 并发数（同时处理的页面数）
        // 🔥 精度优先 + 16核：降到3（避免CPU过载导致精度下降）
        concurrency: 3,
        
        // PDF 渲染质量（精度优先：4.0倍渲染）
        // 🔥 关键修复：PDF需要更高的渲染倍数才能达到和图片一样的清晰度
        // PDF默认72 DPI，需要×4才能达到300 DPI（相当于图片的1.6倍）
        renderScale: 4.0  // 4.0倍 = 300 DPI，确保相似字识别准确
    },

    // ========== 性能优化配置 ==========
    performance: {
        // 是否启用模型预热
        // 启动时会发送一个测试图片来预热模型，让首次识别更快
        preheatModel: true,
        
        // 预热超时时间（毫秒）
        preheatTimeout: 10000,
        
        // 是否在识别前自动预热（如果还未预热）
        // 建议关闭，让后端启动时预热即可，避免前端每次都要等 20-30 秒
        autoPreheartBeforeRecognize: false
    },

    // ========== UI 配置 ==========
    ui: {
        // 是否显示详细日志
        verbose: true,
        
        // 进度更新频率（毫秒）
        progressUpdateInterval: 100
    },

    // ========== 预设配置 ==========
    presets: {
        // 极速模式（清晰电子文档）
        fast: {
            'image.quality': 1.0,
            'image.enhanceContrast': false,
            'image.sharpen': false,
            'pdf.concurrency': 5
        },
        
        // 快速模式（推荐，日常文档）⭐
        quick: {
            'image.quality': 1.2,
            'image.enhanceContrast': true,
            'image.sharpen': false,  // 🔥 改为 false，1.2 倍已足够清晰
            'pdf.concurrency': 3
        },
        
        // 平衡模式（小字文档）⭐ 适合 v5 日常使用
        balanced: {
            'image.quality': 1.5,
            'image.enhanceContrast': true,
            'image.sharpen': true,   // 🔥 v5 开启锐化
            'image.format': 'image/png',  // 🔥 v5 使用 PNG
            'pdf.concurrency': 3
        },
        
        // 精度模式（重要文档、防丢字）- 适合 v5 复杂文档
        accurate: {
            'image.quality': 2.0,
            'image.enhanceContrast': true,
            'image.sharpen': true,   // 🔥 v5 开启锐化
            'image.format': 'image/png',  // 🔥 v5 使用 PNG
            'pdf.concurrency': 2
        },
        
        // 超清模式（极模糊文档、应急使用）- 适合 v5 极难识别的文档
        ultraclear: {
            'image.quality': 2.5,
            'image.enhanceContrast': true,
            'image.sharpen': true,
            'image.format': 'image/png',
            'pdf.concurrency': 2
        }
    }
};

/**
 * 应用预设配置
 * @param {string} presetName - 预设名称 (fast, quick, balanced, accurate, ultraclear)
 */
OCRConfig.applyPreset = function(presetName) {
    const preset = this.presets[presetName];
    if (!preset) {
        console.warn(`预设 "${presetName}" 不存在`);
        return;
    }
    
    for (const [key, value] of Object.entries(preset)) {
        const parts = key.split('.');
        if (parts.length === 2) {
            this[parts[0]][parts[1]] = value;
        }
    }
    
    console.log(`✅ 已应用预设: ${presetName}`);
};

/**
 * 获取完整的 API URL
 */
OCRConfig.getApiUrl = function() {
    return this.backend.baseUrl + this.backend.ocrEndpoint;
};

/**
 * 克隆配置（用于创建独立的配置实例）
 */
OCRConfig.clone = function() {
    return JSON.parse(JSON.stringify({
        backend: this.backend,
        image: this.image,
        pdf: this.pdf,
        performance: this.performance,
        ui: this.ui
    }));
};

/**
 * 🔥 自动根据模型版本调整配置
 * 只需修改 model.version，其他参数会自动调整
 */
OCRConfig.applyModelConfig = function() {
    const version = this.model.version.toLowerCase();
    
    if (version === 'v4') {
        // ========== v4 配置（速度优先）==========
        this.image.quality = 1.5;              // 1.5 倍（平衡速度和精度）
        this.image.enhanceContrast = true;     // 保持对比度增强
        this.image.sharpen = true;             // 开启锐化（增强边缘）
        this.image.format = 'image/png';       // 使用 PNG（保留细节）
        this.image.jpegQuality = 0.95;         // 备用 JPEG 质量
        
        console.log('✅ 已应用 PP-OCRv4 配置（速度优先）');
        
    } else if (version === 'v5') {
        // ========== v5 配置（16核 + 精度优先）==========
        this.image.quality = 1.6;              // 🔥 精度优先：1.6倍（16核可处理）
        this.image.enhanceContrast = true;      // 🔥 精度优先：开启
        this.image.contrastFactor = 1.4;        // 🔥 精度优先：1.4倍
        this.image.sharpen = true;              // 🔥 精度优先：开启
        this.image.format = 'image/png';        // 🔥 精度优先：PNG无损
        this.image.jpegQuality = 0.95;
        this.pdf.concurrency = 3;               // 🔥 精度优先：3并发（稳定性优先）
        this.pdf.renderScale = 4.0;             // 🔥 精度优先：4.0倍（300 DPI），确保相似字识别
        
        console.log('✅ 已应用 PP-OCRv5 精度优先配置');
        
    } else {
        console.warn(`⚠️ 未知的模型版本: ${version}，使用默认配置`);
    }
    
};

// 🔥 自动初始化：页面加载时根据 model.version 调整配置
OCRConfig.applyModelConfig();

// 导出配置对象
if (typeof module !== 'undefined' && module.exports) {
    module.exports = OCRConfig;
}

