#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""下载 Systran/faster-whisper 模型到 tools-bundle 本地目录

下载内容:
  - Systran/faster-whisper-base  (~145MB)
  - Systran/faster-whisper-small (~480MB)

输出位置: tools-bundle/packed/whisper/models/{base,small}/
"""
import os
import sys
import shutil

# 输出根目录（脚本同级 ../models/）
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
OUT_ROOT = os.path.join(SCRIPT_DIR, "packed", "whisper", "models")

MODELS = [
    ("base", "Systran/faster-whisper-base"),
    ("small", "Systran/faster-whisper-small"),
]


def download_one(size: str, repo_id: str) -> bool:
    out_dir = os.path.join(OUT_ROOT, size)
    print(f"\n=== 下载 {repo_id} -> {out_dir} ===")

    # 检查是否已存在且完整（含 model.bin）
    if os.path.isdir(out_dir):
        files = os.listdir(out_dir)
        if "model.bin" in files and "config.json" in files:
            print(f"[skip] 已存在完整模型: {out_dir}")
            return True
        # 不完整则清空重来
        print(f"[clean] 目录不完整，清空: {out_dir}")
        shutil.rmtree(out_dir, ignore_errors=True)

    os.makedirs(out_dir, exist_ok=True)

    try:
        from huggingface_hub import snapshot_download
    except ImportError:
        print("[error] 未安装 huggingface_hub", file=sys.stderr)
        print("请运行: pip install huggingface_hub", file=sys.stderr)
        return False

    try:
        # 下载到本地目录（不使用 symlink，确保独立可移植）
        snapshot_download(
            repo_id=repo_id,
            local_dir=out_dir,
            local_dir_use_symlinks=False,
        )
        print(f"[ok] 下载完成: {out_dir}")
        # 列出文件
        for f in sorted(os.listdir(out_dir)):
            full = os.path.join(out_dir, f)
            if os.path.isfile(full):
                size_mb = os.path.getsize(full) / 1024 / 1024
                print(f"     - {f} ({size_mb:.1f} MB)")
        return True
    except Exception as e:
        print(f"[error] 下载失败: {e}", file=sys.stderr)
        return False


def main():
    print(f"输出根目录: {OUT_ROOT}")
    os.makedirs(OUT_ROOT, exist_ok=True)

    success = 0
    for size, repo_id in MODELS:
        if download_one(size, repo_id):
            success += 1

    print(f"\n=== 完成: {success}/{len(MODELS)} 模型下载成功 ===")
    if success != len(MODELS):
        sys.exit(1)


if __name__ == "__main__":
    main()
