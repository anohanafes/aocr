/**
 * OCR API 核心模块
 * 封装所有 OCR 识别逻辑，支持图片和 PDF 自动识别
 * 
 * 使用示例：
 * ```javascript
 * const ocr = new OCRApi();
 * const result = await ocr.recognize(file, {
 *   onProgress: (progress) => console.log(progress),
 *   onPageComplete: (pageNum, text) => console.log(pageNum, text)
 * });
 * ```
 */

class OCRApi {
    constructor(config = null) {
        // 使用传入的配置或默认配置
        this.config = config || OCRConfig.clone();
        this.isModelPreheated = false;
        this.preheatPromise = null;
        
        console.log('🚀 OCR API 初始化完成');
    }

    /**
     * 识别文件（自动判断类型）
     * @param {File|Blob} file - 要识别的文件
     * @param {Object} options - 选项
     * @param {Function} options.onProgress - 进度回调 (progress: {percent, message, current, total})
     * @param {Function} options.onPageComplete - 页面完成回调 (pageNum, text, success)
     * @param {Object} options.config - 临时配置覆盖
     * @returns {Promise<Object>} 识别结果
     */
    async recognize(file, options = {}) {
        if (!file) {
            throw new Error('未提供文件');
        }

        // 应用临时配置
        const config = options.config ? { ...this.config, ...options.config } : this.config;
        
        // 如果启用了自动预热且未预热，先预热
        if (config.performance.autoPreheartBeforeRecognize && !this.isModelPreheated) {
            await this.preheatModel();
        }

        // 判断文件类型
        const fileType = this._detectFileType(file);
        
        console.log(`📄 检测到文件类型: ${fileType}`);
        
        if (fileType === 'pdf') {
            return await this._recognizePDF(file, options, config);
        } else if (fileType === 'image') {
            return await this._recognizeImage(file, options, config);
        } else {
            throw new Error(`不支持的文件类型: ${file.type}`);
        }
    }

    /**
     * 预热模型
     * @returns {Promise<Object>} 预热结果 {success, time}
     */
    async preheatModel() {
        if (this.isModelPreheated) {
            console.log('✅ 模型已预热');
            return { success: true, time: 0, cached: true };
        }

        // 如果正在预热，等待预热完成
        if (this.preheatPromise) {
            return await this.preheatPromise;
        }

        console.log('🔥 开始预热 OCR 模型...');
        
        this.preheatPromise = (async () => {
            try {
                // 🔥 使用真实尺寸的大图片进行预热（2000×3000）
                console.log('🔥 使用真实尺寸图片预热（2000×3000），首次需要 20-30 秒...');
                
                let blob;
                
                // 尝试加载 dataSource/dataPNG.png
                try {
                    const response = await fetch('../dataSource/dataPNG.png');
                    if (response.ok) {
                        blob = await response.blob();
                        console.log(`✅ 加载预热图片成功：${Math.round(blob.size / 1024)} KB`);
                    } else {
                        throw new Error('无法加载预热图片');
                    }
                } catch (loadError) {
                    // 如果加载失败，尝试其他路径
                    console.warn('⚠️ 无法从 ../dataSource/dataPNG.png 加载，尝试备用路径...');
                    try {
                        const response2 = await fetch('dataSource/dataPNG.png');
                        if (response2.ok) {
                            blob = await response2.blob();
                            console.log(`✅ 从备用路径加载成功：${Math.round(blob.size / 1024)} KB`);
                        } else {
                            throw new Error('备用路径也失败');
                        }
                    } catch (loadError2) {
                        // 最终降级：创建一个中等大小的测试图片
                        console.warn('⚠️ 无法加载预热图片，使用生成的测试图片');
                        const canvas = document.createElement('canvas');
                        canvas.width = 2000;
                        canvas.height = 3000;
                        const ctx = canvas.getContext('2d');
                        ctx.fillStyle = 'white';
                        ctx.fillRect(0, 0, 2000, 3000);
                        ctx.fillStyle = 'black';
                        ctx.font = 'bold 60px Arial';
                        ctx.fillText('OCR PREHEAT TEST IMAGE', 100, 150);
                        ctx.font = '40px Arial';
                        for (let i = 0; i < 50; i++) {
                            ctx.fillText(`测试文本行 ${i + 1} - Test Line ${i + 1}`, 100, 250 + i * 55);
                        }
                        blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
                        console.log(`✅ 生成测试图片：${Math.round(blob.size / 1024)} KB`);
                    }
                }
                
                const formData = new FormData();
                formData.append('file', blob, 'preheat.png');
                
                const startTime = Date.now();
                const response = await fetch(OCRConfig.getApiUrl(), {
                    method: 'POST',
                    body: formData
                });
                
                await response.json();
                const preheatTime = ((Date.now() - startTime) / 1000).toFixed(2);
                
                this.isModelPreheated = true;
                console.log(`✅ 模型预热完成！耗时 ${preheatTime}秒`);
                console.log('💡 现在识别真实 PDF 会更快！');
                
                return { success: true, time: parseFloat(preheatTime), cached: false };
            } catch (error) {
                console.error('⚠️ 模型预热失败:', error);
                return { success: false, error: error.message };
            } finally {
                this.preheatPromise = null;
            }
        })();

        return await this.preheatPromise;
    }

    /**
     * 检测文件类型
     * @private
     */
    _detectFileType(file) {
        const type = file.type.toLowerCase();
        
        if (type === 'application/pdf') {
            return 'pdf';
        }
        
        if (type.startsWith('image/')) {
            return 'image';
        }
        
        // 根据文件扩展名判断
        const name = file.name ? file.name.toLowerCase() : '';
        if (name.endsWith('.pdf')) {
            return 'pdf';
        }
        if (name.match(/\.(jpg|jpeg|png|gif|bmp|webp)$/)) {
            return 'image';
        }
        
        return 'unknown';
    }

    /**
     * 识别图片
     * @private
     */
    async _recognizeImage(file, options, config) {
        const startTime = Date.now();
        
        try {
            // 加载图片
            const img = await this._loadImage(file);
            
            // 缩放和增强
            const canvas = this._scaleImage(img, config.image.quality);
            if (config.image.enhanceContrast || config.image.sharpen) {
                this._enhanceImage(canvas, config);
            }
            
            // 转换为 Blob
            const blob = await new Promise(resolve => 
                canvas.toBlob(resolve, config.image.format, config.image.jpegQuality)
            );
            
            // 发送识别请求
            const formData = new FormData();
            formData.append('file', blob, 'image.png');
            
            const response = await fetch(OCRConfig.getApiUrl(), {
                method: 'POST',
                body: formData
            });
            
            const result = await response.json();
            const duration = ((Date.now() - startTime) / 1000).toFixed(2);
            
            if (result.success) {
                return {
                    success: true,
                    type: 'image',
                    text: result.data.text || '',
                    duration: parseFloat(duration),
                    ocrTime: result.data.time,
                    config: config
                };
            } else {
                throw new Error(result.message || '识别失败');
            }
        } catch (error) {
            return {
                success: false,
                type: 'image',
                error: error.message,
                duration: ((Date.now() - startTime) / 1000).toFixed(2)
            };
        }
    }

    /**
     * 识别 PDF
     * @private
     */
    async _recognizePDF(file, options, config) {
        const startTime = Date.now();
        
        try {
            // 加载 PDF
            const arrayBuffer = await file.arrayBuffer();
            const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
            const numPages = pdf.numPages;
            
            console.log(`📚 PDF 共 ${numPages} 页`);
            
            // 🔥 动态调整并发数（根据页面数优化性能）
            const originalConcurrency = config.pdf.concurrency;
            let optimalConcurrency;
            
            if (numPages <= 2) {
                // 1-2页：不需要并发，单页独占CPU最快
                optimalConcurrency = numPages;
            } else if (numPages <= 5) {
                // 3-5页：并发2最优（平衡单页速度和总时间）
                optimalConcurrency = 2;
            } else if (numPages <= 10) {
                // 6-10页：并发3（提高吞吐量）
                optimalConcurrency = 3;
            } else {
                // 11+页：并发3-4（最大吞吐量）
                optimalConcurrency = Math.min(4, originalConcurrency);
            }
            
            // 创建临时配置（避免修改全局配置）
            config = { ...config, pdf: { ...config.pdf, concurrency: optimalConcurrency } };
            
            if (optimalConcurrency !== originalConcurrency) {
                console.log(`🎯 动态并发优化: ${numPages}页PDF，并发数从 ${originalConcurrency} 调整为 ${optimalConcurrency}`);
            } else {
                console.log(`✅ 当前并发数 ${optimalConcurrency} 已是最优`);
            }
            
            // 报告进度
            this._reportProgress(options, 0, `加载 PDF 完成，共 ${numPages} 页`);
            
            // 转换所有页面为图片
            const imageBlobs = await this._convertPDFToImages(pdf, numPages, options, config);
            
            // 识别所有页面
            let results;
            if (config.pdf.pipelineMode) {
                console.log('🚀 使用流水线模式');
                results = await this._recognizeWithPipeline(imageBlobs, numPages, options, config);
            } else {
                console.log('📦 使用分批模式');
                results = await this._recognizeWithBatch(imageBlobs, numPages, options, config);
            }
            
            // 汇总结果
            const allText = results.map(item => {
                if (item.success) {
                    return `\n========== 第 ${item.pageNum} 页 ==========\n${item.text}`;
                } else {
                    return `\n========== 第 ${item.pageNum} 页 ==========\n[识别失败: ${item.error}]`;
                }
            }).join('\n');
            
            const duration = ((Date.now() - startTime) / 1000).toFixed(2);
            const successCount = results.filter(r => r.success).length;
            
            return {
                success: true,
                type: 'pdf',
                text: allText,
                duration: parseFloat(duration),
                pages: numPages,
                successPages: successCount,
                failedPages: numPages - successCount,
                results: results,
                config: config,
                mode: config.pdf.pipelineMode ? 'pipeline' : 'batch'
            };
        } catch (error) {
            return {
                success: false,
                type: 'pdf',
                error: error.message,
                duration: ((Date.now() - startTime) / 1000).toFixed(2)
            };
        }
    }

    /**
     * 转换 PDF 为图片
     * @private
     */
    async _convertPDFToImages(pdf, numPages, options, config) {
        const imageBlobs = [];
        const scale = config.pdf.renderScale || config.image.quality;
        
        for (let pageNum = 1; pageNum <= numPages; pageNum++) {
            this._reportProgress(options, 
                Math.round((pageNum / numPages) * 30), 
                `转换第 ${pageNum}/${numPages} 页...`,
                pageNum,
                numPages
            );
            
            try {
                const page = await pdf.getPage(pageNum);
                const viewport = page.getViewport({ scale: scale });
                
                const canvas = document.createElement('canvas');
                canvas.width = viewport.width;
                canvas.height = viewport.height;
                const context = canvas.getContext('2d');
                
                await page.render({ canvasContext: context, viewport: viewport }).promise;
                
                // 图像增强
                if (config.image.enhanceContrast || config.image.sharpen) {
                    this._enhanceImage(canvas, config);
                }
                
                const blob = await new Promise(resolve => 
                    canvas.toBlob(resolve, config.image.format, config.image.jpegQuality)
                );
                
                imageBlobs.push({ pageNum, blob });
            } catch (error) {
                console.error(`第 ${pageNum} 页转换失败:`, error);
                imageBlobs.push({ pageNum, blob: null, error: error.message });
            }
        }
        
        return imageBlobs;
    }

    /**
     * 流水线模式识别
     * @private
     */
    async _recognizeWithPipeline(imageBlobs, totalPages, options, config) {
        const pipeline = new PipelineFetch(config.pdf.concurrency);
        pipeline.results = new Array(totalPages);
        
        pipeline.onProgress = (completed, status, index) => {
            const progress = 30 + Math.round((completed / totalPages) * 70);
            this._reportProgress(options, 
                progress, 
                `${status === 'success' ? '✅' : '❌'} 已完成 ${completed}/${totalPages} 页`,
                completed,
                totalPages
            );
            
            // 触发页面完成回调
            if (options.onPageComplete && pipeline.results[index]) {
                const result = pipeline.results[index];
                if (result.success) {
                    options.onPageComplete(result.data.pageNum, result.data.text, true);
                } else {
                    options.onPageComplete(index + 1, null, false, result.error);
                }
            }
        };
        
        imageBlobs.forEach((item, index) => {
            pipeline.addTask(async () => {
                if (!item.blob) {
                    throw new Error(item.error || '转换失败');
                }
                
                const formData = new FormData();
                formData.append('file', item.blob, `page_${item.pageNum}.png`);
                
                const response = await fetch(OCRConfig.getApiUrl(), {
                    method: 'POST',
                    body: formData
                });
                
                const result = await response.json();
                
                if (result.success) {
                    return {
                        pageNum: item.pageNum,
                        success: true,
                        text: result.data.text
                    };
                } else {
                    throw new Error(result.message);
                }
            }, index);
        });
        
        const results = await pipeline.execute();
        
        return results.map(r => {
            if (r.success) {
                return r.data;
            } else {
                return {
                    pageNum: r.index + 1,
                    success: false,
                    error: r.error.message
                };
            }
        });
    }

    /**
     * 分批模式识别
     * @private
     */
    async _recognizeWithBatch(imageBlobs, totalPages, options, config) {
        const results = new Array(totalPages);
        let completedCount = 0;
        const concurrency = config.pdf.concurrency;
        
        for (let i = 0; i < imageBlobs.length; i += concurrency) {
            const batch = imageBlobs.slice(i, i + concurrency);
            
            const batchPromises = batch.map(async (item) => {
                if (!item.blob) {
                    return { pageNum: item.pageNum, success: false, error: item.error };
                }
                
                try {
                    const formData = new FormData();
                    formData.append('file', item.blob, `page_${item.pageNum}.png`);
                    
                    const response = await fetch(OCRConfig.getApiUrl(), {
                        method: 'POST',
                        body: formData
                    });
                    
                    const result = await response.json();
                    
                    completedCount++;
                    this._reportProgress(options,
                        30 + Math.round((completedCount / totalPages) * 70),
                        `分批模式：${completedCount}/${totalPages} 页`,
                        completedCount,
                        totalPages
                    );
                    
                    if (result.success) {
                        const pageResult = { pageNum: item.pageNum, success: true, text: result.data.text };
                        
                        // 触发页面完成回调
                        if (options.onPageComplete) {
                            options.onPageComplete(item.pageNum, result.data.text, true);
                        }
                        
                        return pageResult;
                    } else {
                        const pageResult = { pageNum: item.pageNum, success: false, error: result.message };
                        
                        if (options.onPageComplete) {
                            options.onPageComplete(item.pageNum, null, false, result.message);
                        }
                        
                        return pageResult;
                    }
                } catch (error) {
                    completedCount++;
                    
                    if (options.onPageComplete) {
                        options.onPageComplete(item.pageNum, null, false, error.message);
                    }
                    
                    return { pageNum: item.pageNum, success: false, error: error.message };
                }
            });
            
            const batchResults = await Promise.all(batchPromises);
            batchResults.forEach(result => {
                results[result.pageNum - 1] = result;
            });
        }
        
        return results;
    }

    /**
     * 加载图片
     * @private
     */
    _loadImage(file) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = () => reject(new Error('图片加载失败'));
            img.src = URL.createObjectURL(file);
        });
    }

    /**
     * 缩放图片（智能缩放，避免过大图片导致识别慢）
     * @private
     */
    _scaleImage(img, scale) {
        const canvas = document.createElement('canvas');
        
        // 🎯 精度优先模式：不限制前端尺寸，让后端根据det_limit_side_len处理
        // 对于相似字识别（卞/卡、倩/情、姗/珊），需要高分辨率图像
        // 后端会自动缩放到det_limit_side_len=2400，前端不再二次限制
        
        let targetWidth = img.width * scale;
        let targetHeight = img.height * scale;
        
        console.log(`🔍 图片缩放（精度优先）: ${img.width}×${img.height} → ${Math.round(targetWidth)}×${Math.round(targetHeight)} (${scale}倍)`);
        
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        return canvas;
    }

    /**
     * 图像增强
     * @private
     */
    _enhanceImage(canvas, config) {
        const ctx = canvas.getContext('2d');
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imageData.data;
        
        // 对比度增强
        if (config.image.enhanceContrast) {
            const factor = config.image.contrastFactor;
            for (let i = 0; i < data.length; i += 4) {
                data[i] = Math.min(255, ((data[i] - 128) * factor) + 128);
                data[i+1] = Math.min(255, ((data[i+1] - 128) * factor) + 128);
                data[i+2] = Math.min(255, ((data[i+2] - 128) * factor) + 128);
            }
        }
        
        // 锐化处理（增强版：更强的边缘突出，适合相似字区分）
        if (config.image.sharpen) {
            const tempData = new Uint8ClampedArray(data);
            const width = canvas.width;
            const height = canvas.height;
            // 🔥 增强锐化核心：中心权重从5增加到9，边缘负权重从-1增加到-2
            // 适合区分相似字（卞/卡、倩/情、姗/珊）
            const sharpenKernel = [0, -2, 0, -2, 9, -2, 0, -2, 0];
            
            for (let y = 1; y < height - 1; y++) {
                for (let x = 1; x < width - 1; x++) {
                    for (let c = 0; c < 3; c++) {
                        let sum = 0;
                        for (let ky = -1; ky <= 1; ky++) {
                            for (let kx = -1; kx <= 1; kx++) {
                                const idx = ((y + ky) * width + (x + kx)) * 4 + c;
                                const kernelIdx = (ky + 1) * 3 + (kx + 1);
                                sum += tempData[idx] * sharpenKernel[kernelIdx];
                            }
                        }
                        const idx = (y * width + x) * 4 + c;
                        data[idx] = Math.min(255, Math.max(0, sum));
                    }
                }
            }
        }
        
        ctx.putImageData(imageData, 0, 0);
    }

    /**
     * 报告进度
     * @private
     */
    _reportProgress(options, percent, message, current = 0, total = 0) {
        if (options.onProgress) {
            options.onProgress({
                percent: Math.min(100, Math.max(0, percent)),
                message: message,
                current: current,
                total: total
            });
        }
    }
}

/**
 * 流水线并发控制器（从 HTML 中提取）
 */
class PipelineFetch {
    constructor(concurrency = 3) {
        this.concurrency = concurrency;
        this.nowTaskCount = 0;
        this.taskQueue = [];
        this.results = [];
        this.onProgress = null;
    }

    addTask(task, index) {
        this.taskQueue.push({ task, index });
    }

    async runTask(taskObj) {
        const { task, index } = taskObj;
        this.nowTaskCount++;
        
        try {
            const result = await task();
            this.results[index] = { success: true, data: result, index };
            if (this.onProgress) {
                this.onProgress(this.results.filter(r => r).length, 'success', index);
            }
        } catch (error) {
            this.results[index] = { success: false, error, index };
            if (this.onProgress) {
                this.onProgress(this.results.filter(r => r).length, 'error', index);
            }
        } finally {
            this.nowTaskCount--;
            this.processNext();
        }
    }

    processNext() {
        while (this.nowTaskCount < this.concurrency && this.taskQueue.length > 0) {
            const taskObj = this.taskQueue.shift();
            this.runTask(taskObj);
        }
    }

    async execute() {
        return new Promise((resolve) => {
            const checkComplete = setInterval(() => {
                if (this.results.filter(r => r).length === this.results.length) {
                    clearInterval(checkComplete);
                    resolve(this.results);
                }
            }, 100);
            
            this.processNext();
        });
    }
}

// 导出
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { OCRApi, PipelineFetch };
}

