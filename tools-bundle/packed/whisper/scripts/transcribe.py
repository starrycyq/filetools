#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Whisper 语音识别脚本：音频/视频转 SRT 字幕

用法:
  python transcribe.py transcribe <input.wav> <output.srt> <model_size> <language>

特性:
  - GPU 自动降级：检测到 CUDA 则用 GPU，否则用 CPU
  - 使用 faster-whisper（CTranslate2 后端，比 openai-whisper 快 4 倍）
  - 输出标准 SRT 字幕格式

依赖: faster-whisper, onnxruntime (可选 GPU)
模型: 首次运行自动下载到 ~/.cache/huggingface/
"""
import sys
import os
import io

# 确保 UTF-8 输出
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8') if hasattr(sys.stdout, 'buffer') else sys.stdout
sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding='utf-8') if hasattr(sys.stderr, 'buffer') else sys.stderr


def setup_gpu_paths():
    """检测并加载 NVIDIA CUDA DLL 路径（GPU 自动降级核心）"""
    candidates = [
        r'C:\Users\Administrator\AppData\Roaming\TRAE SOLO CN\ModularData\ai-agent\vm\tools\python\lib\site-packages\nvidia',
        os.path.join(os.path.dirname(os.__file__), 'site-packages', 'nvidia'),
        os.path.join(os.path.expanduser('~'), 'AppData', 'Roaming', 'Python', 'Python311', 'site-packages', 'nvidia'),
        os.path.join(os.path.expanduser('~'), 'AppData', 'Roaming', 'Python', 'Python312', 'site-packages', 'nvidia'),
        os.path.join(os.path.expanduser('~'), 'AppData', 'Roaming', 'Python', 'Python313', 'site-packages', 'nvidia'),
    ]

    nvidia_pkgs = ['cublas\\bin', 'cuda_runtime\\bin', 'cuda_nvrtc\\bin', 'cudnn\\bin',
                   'cufft\\bin', 'curand\\bin', 'cusolver\\bin', 'cusparse\\bin', 'nvjitlink\\bin']

    for nvidia_base in candidates:
        if not os.path.exists(nvidia_base):
            continue
        for pkg in nvidia_pkgs:
            path = os.path.join(nvidia_base, pkg)
            if os.path.exists(path):
                os.environ['PATH'] = path + os.pathsep + os.environ.get('PATH', '')
                if hasattr(os, 'add_dll_directory'):
                    os.add_dll_directory(path)
        return True
    return False


def format_timestamp(seconds):
    """格式化时间戳为 SRT 格式 (HH:MM:SS,mmm)"""
    hours = int(seconds // 3600)
    minutes = int((seconds % 3600) // 60)
    secs = int(seconds % 60)
    millis = int((seconds - int(seconds)) * 1000)
    return f"{hours:02d}:{minutes:02d}:{secs:02d},{millis:03d}"


def _clean_win32_path(p):
    """去掉 Windows 长路径前缀 \\?\（ctranslate2 等 C 库不支持）"""
    if isinstance(p, str) and p.startswith('\\?\\'):
        return p[4:]
    return p


def get_local_model_path(model_size):
    """优先查找本地捆绑的模型路径

    查找顺序:
      1. 脚本同级 ../models/<model_size>/  (tools-bundle 捆绑)
      2. None (回退到 HuggingFace 自动下载)
    """
    script_dir = os.path.dirname(os.path.abspath(_clean_win32_path(__file__)))
    local_path = os.path.join(script_dir, '..', 'models', model_size)
    # 必须含 model.bin 才算完整
    if os.path.isfile(os.path.join(local_path, 'model.bin')):
        return os.path.abspath(local_path)
    return None


def transcribe_audio(audio_path, output_path, model_size='small', language=''):
    """音频转文字，生成 SRT 字幕"""
    has_gpu = setup_gpu_paths()

    try:
        from faster_whisper import WhisperModel
    except ImportError:
        print("错误: 未安装 faster-whisper", file=sys.stderr)
        print("请运行: pip install faster-whisper", file=sys.stderr)
        sys.exit(2)

    # 优先加载本地模型（避免首次运行下载）
    model_source = get_local_model_path(model_size)
    if model_source:
        print(f"[info] 使用本地模型: {model_source}", file=sys.stderr)
        model_arg = model_source
    else:
        print(f"[info] 未找到本地模型 {model_size}，从 HuggingFace 下载", file=sys.stderr)
        model_arg = model_size

    # GPU 自动降级
    if has_gpu:
        try:
            # device='cuda' + compute_type='float16' 是 GPU 推荐配置
            model = WhisperModel(model_arg, device='cuda', compute_type='float16')
            print("[info] 使用 GPU 加速 (CUDA)", file=sys.stderr)
        except Exception as e:
            print(f"[warn] GPU 初始化失败，回退 CPU: {e}", file=sys.stderr)
            model = WhisperModel(model_arg, device='cpu', compute_type='int8')
    else:
        model = WhisperModel(model_arg, device='cpu', compute_type='int8')
        print("[info] 使用 CPU 模式", file=sys.stderr)

    # 开始转录
    print(f"[info] 开始转录: {audio_path}", file=sys.stderr)
    print(f"[info] 模型: {model_size}, 语言: {language or '自动检测'}", file=sys.stderr)

    # language=None 表示自动检测
    lang_arg = language if language else None
    segments, info = model.transcribe(
        audio_path,
        language=lang_arg,
        beam_size=5,
        vad_filter=True,  # 过滤静音，加速处理
    )

    print(f"[info] 检测到语言: {info.language} (置信度: {info.language_probability:.2%})", file=sys.stderr)
    print(f"[info] 音频时长: {info.duration:.1f}s", file=sys.stderr)

    # 生成 SRT 文件
    segment_count = 0
    with open(output_path, 'w', encoding='utf-8') as f:
        for segment in segments:
            segment_count += 1
            start = format_timestamp(segment.start)
            end = format_timestamp(segment.end)
            text = segment.text.strip()
            f.write(f"{segment_count}\n")
            f.write(f"{start} --> {end}\n")
            f.write(f"{text}\n\n")
            print(f"[progress] {segment_count} 段: [{start} --> {end}] {text}", file=sys.stderr)

    print(f"[ok] 转录完成: {output_path} ({segment_count} 段)", file=sys.stderr)


def main():
    if len(sys.argv) < 2:
        print("用法:", file=sys.stderr)
        print("  python transcribe.py transcribe <input> <output.srt> <model_size> <language>", file=sys.stderr)
        print("", file=sys.stderr)
        print("模型大小: tiny | base | small | medium | large-v3", file=sys.stderr)
        print("语言代码: zh | en | ja | ... (空字符串表示自动检测)", file=sys.stderr)
        sys.exit(1)

    mode = sys.argv[1]

    if mode == 'transcribe':
        if len(sys.argv) < 6:
            print("错误: transcribe 模式需要 <input> <output> <model_size> <language>", file=sys.stderr)
            sys.exit(1)
        audio_path = sys.argv[2]
        output_path = sys.argv[3]
        model_size = sys.argv[4]
        language = sys.argv[5]
        transcribe_audio(audio_path, output_path, model_size, language)
    else:
        print(f"错误: 未知模式 {mode}", file=sys.stderr)
        sys.exit(1)


if __name__ == '__main__':
    main()
