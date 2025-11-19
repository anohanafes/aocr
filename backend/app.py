# -*- coding: utf-8 -*-
"""
OCR Web API 服务
基于 Flask + RapidOCR
"""
from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
from werkzeug.utils import secure_filename
import os
import traceback
from datetime import datetime
import threading

try:
    from rapidocr_onnxruntime import RapidOCR
    OCR_AVAILABLE = True
except ImportError:
    OCR_AVAILABLE = False
    print("⚠️ RapidOCR 未安装，请运行: pip install rapidocr-onnxruntime")

try:
    from pdf2image import convert_from_path
    PDF_AVAILABLE = True
except ImportError:
    PDF_AVAILABLE = False
    print("⚠️ pdf2image 未安装，请运行: pip install pdf2image")
    print("⚠️ Windows 用户还需要安装 poppler")

app = Flask(__name__)
CORS(app)

# ==================== 配置 ====================

def get_model_version_from_config():
    """从前端配置文件读取模型版本"""
    try:
        config_path = os.path.join(os.path.dirname(__file__), '../frontend/ocr-api-config.js')
        if os.path.exists(config_path):
            with open(config_path, 'r', encoding='utf-8') as f:
                lines = f.readlines()
                import re
                
                in_model_section = False
                for line in lines:
                    if 'model:' in line and '{' in line:
                        in_model_section = True
                        continue
                    
                    if in_model_section:
                        stripped_line = line.strip()
                        if stripped_line.startswith('//'):
                            continue
                        
                        match = re.match(r"^\s*version:\s*['\"]([vV][45])['\"]", line)
                        if match:
                            before_comment = line.split('//')[0]
                            if 'version:' in before_comment:
                                version = match.group(1).lower()
                                return version
                        
                        if '}' in line:
                            break
    except:
        pass
    
    return 'v4'

OCR_MODEL_VERSION = get_model_version_from_config()

UPLOAD_FOLDER = 'uploads'
ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'bmp', 'gif'}
MAX_FILE_SIZE = 50 * 1024 * 1024

os.makedirs(UPLOAD_FOLDER, exist_ok=True)

ocr_engine = None

def get_optimal_concurrency():
    """根据CPU核心数自动计算最佳并发数"""
    env_workers = os.environ.get('OCR_MAX_WORKERS')
    if env_workers:
        try:
            workers = int(env_workers)
            if 1 <= workers <= 10:
                return workers
        except ValueError:
            pass
    
    cpu_cores = os.cpu_count() or 4
    
    if cpu_cores <= 4:
        return 1
    elif cpu_cores <= 8:
        return 2
    elif cpu_cores <= 16:
        return 3
    else:
        return min(6, cpu_cores // 3)

MAX_CONCURRENT_REQUESTS = get_optimal_concurrency()
ocr_semaphore = threading.Semaphore(MAX_CONCURRENT_REQUESTS)

current_processing = 0
processing_lock = threading.Lock()

# ==================== 模型配置 ====================

def get_model_config(model_version):
    """根据模型版本返回最优参数配置"""
    if model_version == 'v4':
        config = {
            'det_limit_side_len': 2400,
            'rec_batch_num': 64,
            'det_box_thresh': 0.68,
            'det_db_unclip_ratio': 1.5,
            'det_db_thresh': 0.38,
            'det_db_box_thresh': 0.68,
        }
        return config
        
    elif model_version == 'v5':
        cpu_cores = os.cpu_count() or 4
        
        if cpu_cores <= 4:
            rec_batch_num = 4
            det_limit_side_len = 1800
        elif cpu_cores <= 8:
            rec_batch_num = 6
            det_limit_side_len = 2000
        elif cpu_cores <= 16:
            rec_batch_num = 8
            det_limit_side_len = 2400
        else:
            rec_batch_num = 12
            det_limit_side_len = 3000
        
        config = {
            'det_limit_side_len': det_limit_side_len,
            'rec_batch_num': rec_batch_num,
            'det_box_thresh': 0.55,
            'det_db_unclip_ratio': 1.7,
            'det_db_thresh': 0.35,
            'det_db_box_thresh': 0.50,
        }
        
        return config
        
    else:
        return get_model_config('v4')

# ==================== OCR 引擎 ====================

def get_ocr_engine():
    """获取OCR引擎单例"""
    global ocr_engine
    
    if ocr_engine is None:
        if not OCR_AVAILABLE:
            raise Exception("RapidOCR 未安装")
        
        import onnxruntime as ort
        
        cpu_cores = os.cpu_count() or 4
        
        if cpu_cores <= 4:
            intra_threads = cpu_cores
        elif cpu_cores <= 8:
            intra_threads = cpu_cores - 2
        else:
            intra_threads = cpu_cores - 2
        
        sess_opt = ort.SessionOptions()
        sess_opt.intra_op_num_threads = intra_threads
        sess_opt.inter_op_num_threads = 1
        sess_opt.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
        sess_opt.enable_cpu_mem_arena = True
        sess_opt.log_severity_level = 4
        sess_opt.execution_mode = ort.ExecutionMode.ORT_PARALLEL
        sess_opt.add_session_config_entry('session.disable_prepacking', '1')
        
        model_dir = '../models'
        model_version = os.environ.get('OCR_MODEL_VERSION', OCR_MODEL_VERSION).lower()
        model_config = get_model_config(model_version)
        
        ocr_params = {
            'cls_model_path': None,
            'det_limit_type': 'max',
            'use_angle_cls': False,
            **model_config
        }
        
        if os.path.exists(model_dir):
            model_files = os.listdir(model_dir)
            
            if model_version == 'v5':
                det_file = 'ch_PP-OCRv5_det_infer.onnx'
                rec_file = 'ch_PP-OCRv5_rec_infer.onnx'
            else:
                det_file = 'ch_PP-OCRv4_det_infer.onnx'
                rec_file = 'ch_PP-OCRv4_rec_infer.onnx'
            
            det_path = os.path.join(model_dir, det_file)
            rec_path = os.path.join(model_dir, rec_file)
            keys_path = os.path.join(model_dir, 'ppocr_keys_v1.txt')
            
            if os.path.exists(det_path) and os.path.exists(rec_path):
                ocr_params['det_model_path'] = det_path
                ocr_params['rec_model_path'] = rec_path
                
                if model_version == 'v4' and os.path.exists(keys_path):
                    ocr_params['rec_keys_path'] = keys_path
        
        ocr_engine = RapidOCR(**ocr_params)
    
    return ocr_engine

def allowed_file(filename):
    """检查文件扩展名是否允许"""
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

def ocr_image(image_path):
    """对图片进行OCR识别"""
    if not OCR_AVAILABLE:
        return {
            'success': False,
            'message': 'OCR引擎未初始化',
            'data': None
        }
    
    import time
    start_time = time.time()
    engine = get_ocr_engine()
    
    result, elapse = engine(image_path, use_cls=False)
    total_time = sum(elapse) if isinstance(elapse, list) else elapse
    
    if result is None:
        return {
            'success': False,
            'message': '未识别到文字',
            'data': {
                'text': '',
                'details': [],
                'time': round(total_time, 3) if total_time else 0
            }
        }
    
    full_text = '\n'.join([item[1] for item in result])
    
    details = []
    for item in result:
        details.append({
            'text': item[1],
            'confidence': round(item[2], 4),
            'position': item[0]
        })
    
    return {
        'success': True,
        'message': '识别成功',
        'data': {
            'text': full_text,
            'details': details,
            'time': round(total_time, 3)
        }
    }

@app.route('/')
def index():
    """返回前端页面"""
    return send_from_directory('../frontend', 'index.html')

@app.route('/api/ocr', methods=['POST'])
def upload_and_ocr():
    """OCR识别接口"""
    request_start = datetime.now()
    
    global current_processing
    with processing_lock:
        current_processing += 1
    
    acquired = ocr_semaphore.acquire(blocking=True, timeout=300)
    if not acquired:
        with processing_lock:
            current_processing -= 1
        return jsonify({
            'success': False,
            'message': '服务器繁忙，请稍后重试'
        }), 503
    
    filepath = None
    
    try:
        if 'file' not in request.files:
            return jsonify({
                'success': False,
                'message': '没有上传文件'
            }), 400
        
        file = request.files['file']
        
        if file.filename == '':
            return jsonify({
                'success': False,
                'message': '文件名为空'
            }), 400
        
        filename = file.filename
        file_ext = filename.rsplit('.', 1)[1].lower() if '.' in filename else ''
        
        if file_ext == 'pdf':
            return jsonify({
                'success': False,
                'message': 'PDF文件请使用pdf-ocr.html页面'
            }), 400
        
        if not allowed_file(filename):
            return jsonify({
                'success': False,
                'message': f'不支持的文件类型，仅支持: {", ".join(ALLOWED_EXTENSIONS)}'
            }), 400
        
        filename = secure_filename(file.filename)
        timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
        save_filename = f"{timestamp}_{filename}"
        filepath = os.path.join(UPLOAD_FOLDER, save_filename)
        file.save(filepath)
        
        result = ocr_image(filepath)
        
        return jsonify(result)
    
    except Exception as e:
        return jsonify({
            'success': False,
            'message': f'服务器错误: {str(e)}'
        }), 500
    
    finally:
        if filepath and os.path.exists(filepath):
            try:
                os.remove(filepath)
            except:
                pass
        
        ocr_semaphore.release()
        with processing_lock:
            current_processing -= 1

@app.route('/api/health', methods=['GET'])
def health_check():
    """健康检查接口"""
    global current_processing
    with processing_lock:
        processing_count = current_processing
    
    available_slots = MAX_CONCURRENT_REQUESTS - (MAX_CONCURRENT_REQUESTS - ocr_semaphore._value)
    
    return jsonify({
        'success': True,
        'message': 'OCR服务运行正常',
        'data': {
            'version': '1.0.0',
            'engine': 'RapidOCR',
            'concurrent': {
                'max': MAX_CONCURRENT_REQUESTS,
                'current': processing_count,
                'available': available_slots,
                'queue': max(0, processing_count - MAX_CONCURRENT_REQUESTS)
            }
        }
    })

def cleanup_old_files():
    """清理uploads文件夹中超过10分钟的旧文件"""
    try:
        import time
        current_time = time.time()
        deleted_count = 0
        
        for filename in os.listdir(UPLOAD_FOLDER):
            if filename == '.gitkeep':
                continue
            
            filepath = os.path.join(UPLOAD_FOLDER, filename)
            if os.path.isfile(filepath):
                file_age = current_time - os.path.getmtime(filepath)
                if file_age > 600:
                    try:
                        os.remove(filepath)
                        deleted_count += 1
                    except:
                        pass
    except:
        pass

if __name__ == '__main__':
    print("=" * 50)
    print("OCR Web服务启动中...")
    print("访问地址: http://localhost:5001")
    print("=" * 50)
    
    cleanup_old_files()
    
    cpu_cores = os.cpu_count() or 4
    print(f"\n并发配置: CPU {cpu_cores}核, 最大并发{MAX_CONCURRENT_REQUESTS}个请求\n")
    
    # 初始化引擎
    try:
        get_ocr_engine()
        print("✅ OCR引擎初始化成功\n")
    except Exception as e:
        print(f"⚠️ OCR引擎初始化失败: {e}\n")
    
    print("=" * 50)
    print("✅ 服务已就绪")
    print("=" * 50)
    
    app.run(host='0.0.0.0', port=5001, debug=False)
