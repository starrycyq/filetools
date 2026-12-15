#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""HTML 转视频脚本：Playwright 录制页面渲染过程，ffmpeg 转 MP4

用法:
  python html_to_video.py <input.html> <output.mp4> <duration_sec> <width> <height> [audio]

流程:
  1. Playwright 打开 HTML（支持 CSS 动画、JS 交互），录制 duration_sec 秒
  2. 录制成 WebM（VP8/VP9）
  3. 用打包的 ffmpeg 转成 MP4（H.264），可选混入背景音频
"""
import os
import sys
import tempfile
import shutil


def _setup_playwright_path():
    """打包环境：Chromium 在 exe 同级的 tools/playwright 下"""
    script_dir = os.path.dirname(os.path.abspath(__file__))
    candidates = [
        os.path.join(script_dir, '..', 'tools', 'playwright'),
        os.path.join(os.path.dirname(script_dir), 'tools', 'playwright'),
    ]
    for c in candidates:
        c = os.path.abspath(c)
        if os.path.isdir(c):
            os.environ['PLAYWRIGHT_BROWSERS_PATH'] = c
            return
    # 开发环境：Playwright 默认路径（%LOCALAPPDATA%\ms-playwright）


def find_ffmpeg():
    """优先用打包的 ffmpeg，其次 PATH"""
    script_dir = os.path.dirname(os.path.abspath(__file__))
    for rel in ('..', '..'):
        bundled = os.path.abspath(os.path.join(script_dir, rel, 'tools', 'ffmpeg', 'ffmpeg.exe'))
        if os.path.isfile(bundled):
            return bundled
    return 'ffmpeg'


def main():
    if len(sys.argv) < 6:
        print("用法: html_to_video.py <input.html> <output.mp4> <duration_sec> <width> <height> [audio]",
              file=sys.stderr)
        sys.exit(2)

    input_path = sys.argv[1]
    output_path = sys.argv[2]
    try:
        duration = float(sys.argv[3])
    except ValueError:
        print("错误: duration_sec 必须是数字", file=sys.stderr)
        sys.exit(2)
    width = int(sys.argv[4])
    height = int(sys.argv[5])
    audio_path = sys.argv[6] if len(sys.argv) > 6 else ''

    if not os.path.isfile(input_path):
        print(f"错误: 输入文件不存在: {input_path}", file=sys.stderr)
        sys.exit(2)

    _setup_playwright_path()

    from playwright.sync_api import sync_playwright

    tmp_dir = tempfile.mkdtemp(prefix='html2vid_')
    webm_path = None
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            context = browser.new_context(
                viewport={'width': width, 'height': height},
                record_video_dir=tmp_dir,
            )
            page = context.new_page()
            file_url = 'file:///' + os.path.abspath(input_path).replace('\\', '/')
            page.goto(file_url, wait_until='load')
            # 等待 duration 秒（页面动画在此期间播放，被录制）
            page.wait_for_timeout(int(duration * 1000))
            context.close()
            browser.close()

        webms = [f for f in os.listdir(tmp_dir) if f.endswith('.webm')]
        if not webms:
            raise RuntimeError('录制失败：未生成 webm 文件')
        webm_path = os.path.join(tmp_dir, webms[0])
    except Exception:
        shutil.rmtree(tmp_dir, ignore_errors=True)
        raise

    ffmpeg = find_ffmpeg()
    if audio_path and os.path.isfile(audio_path):
        cmd = [ffmpeg, '-y', '-i', webm_path, '-i', audio_path,
               '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', output_path]
    else:
        cmd = [ffmpeg, '-y', '-i', webm_path,
               '-c:v', 'libx264', '-pix_fmt', 'yuv420p', output_path]

    import subprocess
    r = subprocess.run(cmd, capture_output=True)
    shutil.rmtree(tmp_dir, ignore_errors=True)
    if r.returncode != 0:
        err = r.stderr.decode('utf-8', errors='replace')[-500:]
        print(f"ffmpeg 转码失败: {err}", file=sys.stderr)
        sys.exit(3)
    if not os.path.isfile(output_path) or os.path.getsize(output_path) == 0:
        print("错误: 输出文件未生成", file=sys.stderr)
        sys.exit(3)
    print(f"[ok] 视频生成: {output_path}")


if __name__ == '__main__':
    main()
