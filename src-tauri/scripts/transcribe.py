#!/usr/bin/env python3
"""
Whisper 语音识别脚本
使用 faster-whisper 库将音频/视频转文字，生成 SRT 字幕文件

用法: python transcribe.py transcribe <输入文件> <输出SRT> <模型大小> <语言>
模型大小: tiny/base/small/medium/large-v3
语言: zh/en/ja 等，空字符串=自动检测
"""

import os
import sys
import json
from pathlib import Path


def format_timestamp(seconds: float) -> str:
    """将秒数格式化为 SRT 时间戳 (00:00:00,000)"""
    hours = int(seconds // 3600)
    minutes = int((seconds % 3600) // 60)
    secs = int(seconds % 60)
    millis = int((seconds - int(seconds)) * 1000)
    return f"{hours:02d}:{minutes:02d}:{secs:02d},{millis:03d}"


def transcribe_audio(input_path: str, output_path: str, model_size: str, language: str):
    """使用 faster-whisper 转录音频并生成 SRT 字幕"""
    try:
        from faster_whisper import WhisperModel
    except ImportError:
        print("错误: 未安装 faster-whisper，请运行: pip install faster-whisper", file=sys.stderr)
        sys.exit(1)

    # 优先查找本地模型（打包在 models/ 目录下）
    script_dir = Path(__file__).resolve().parent
    local_model_dir = script_dir.parent / "models" / model_size
    model_path = str(local_model_dir) if local_model_dir.exists() else model_size

    print(f"加载模型: {model_path}", file=sys.stderr)

    # CPU + int8 量化，兼顾速度和内存
    model = WhisperModel(model_path, device="cpu", compute_type="int8")

    print(f"转录中: {input_path}", file=sys.stderr)
    segments, info = model.transcribe(
        input_path,
        language=language if language else None,
        vad_filter=True,
        vad_parameters=dict(min_silence_duration_ms=500),
    )

    # 检测到的语言
    detected_lang = info.language if info else "unknown"
    print(f"检测语言: {detected_lang} (概率: {info.language_probability:.2f})", file=sys.stderr)

    # 生成 SRT
    srt_lines = []
    for i, segment in enumerate(segments, 1):
        start = format_timestamp(segment.start)
        end = format_timestamp(segment.end)
        text = segment.text.strip()
        srt_lines.append(f"{i}\n{start} --> {end}\n{text}\n")

    with open(output_path, "w", encoding="utf-8") as f:
        f.write("\n".join(srt_lines))

    print(f"成功: SRT 字幕已保存到 {output_path}", file=sys.stderr)
    print(f"共 {len(srt_lines)} 条字幕", file=sys.stderr)


def main():
    if len(sys.argv) < 6:
        print("用法: python transcribe.py transcribe <输入文件> <输出SRT> <模型大小> <语言>", file=sys.stderr)
        print("模型大小: tiny/base/small/medium/large-v3", file=sys.stderr)
        print("语言: zh/en/ja 等，空字符串=自动检测", file=sys.stderr)
        sys.exit(1)

    subcmd = sys.argv[1]
    if subcmd != "transcribe":
        print(f"未知子命令: {subcmd}", file=sys.stderr)
        sys.exit(1)

    input_path = sys.argv[2]
    output_path = sys.argv[3]
    model_size = sys.argv[4]
    language = sys.argv[5]

    if not os.path.isfile(input_path):
        print(f"错误: 输入文件不存在 - {input_path}", file=sys.stderr)
        sys.exit(1)

    transcribe_audio(input_path, output_path, model_size, language)


if __name__ == "__main__":
    main()
