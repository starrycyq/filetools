"""Quick verification: PATH fix + read_file + diverse tools"""
import subprocess, re, sys, time, os
from openai import OpenAI

ZHIPU_KEY = os.environ.get("ZHIPU_API_KEY", "")
if not ZHIPU_KEY:
    print("ERROR: Set ZHIPU_API_KEY environment variable")
    sys.exit(1)
TOOLS_EXE = r"E:\Projects\filetools\src-tauri\target\debug\filetools.exe"
BASE = r"E:/Projects/filetools/test-files"
OUT = r"E:/Projects/filetools/test-files/_output"

client = OpenAI(api_key=ZHIPU_KEY, base_url="https://open.bigmodel.cn/api/paas/v4")

def run_cli(args):
    try:
        r = subprocess.run([TOOLS_EXE] + args, capture_output=True, text=True, timeout=20)
        return r.stdout.strip()
    except Exception as e:
        return f"[err]{e}"

def ask(messages):
    r = client.chat.completions.create(model="glm-4-flash", messages=messages, temperature=0.1, timeout=20)
    return r.choices[0].message.content

help_text = run_cli(["--help"])

SYSTEM = f"""You are FileTools AI. Output ONLY [CMD]module/command key=val[/CMD]

Tools:
{help_text}"""

tests = [
    ("pdf_to_images (was broken)", f"convert this pdf to png: {BASE}/pdf/sample-lorem.pdf output_dir={OUT}/pclipdf2 format=png"),
    ("read_file (new)", f"read this file: {BASE}/test-demo.md"),
    ("word_to_pdf", f"convert to pdf: {BASE}/documents/sample-word.docx output={OUT}/cli-word2.pdf"),
    ("excel_to_pdf", f"convert to pdf: {BASE}/documents/sample-excel.xlsx output={OUT}/cli-excel2.pdf"),
    ("pdf_to_excel", f"convert to excel: {BASE}/pdf/sample-lorem.pdf output={OUT}/cli-pdf2excel.xlsx"),
    ("compress_video", f"compress video: {BASE}/video/sample-video.mp4 output={OUT}/cli-video.mp4 quality=28"),
    ("get_video_info", f"video info: {BASE}/video/sample-video.mp4"),
    ("ocr image", f"ocr this: {BASE}/images/sample-color.png output={OUT}/cli-ocr2.txt lang=eng"),
    ("merge_pdfs", f"merge pdfs: {BASE}/pdf/sample-lorem.pdf,{BASE}/pdf/sample-lorem.pdf output={OUT}/cli-merged.pdf"),
    ("resize image", f"resize to 100x100: {BASE}/images/test-800x600.jpg output_dir={OUT} width=100 height=100"),
    ("get audio info", f"audio info: {BASE}/audio/sample-audio.mp3"),
    ("read_file md", f"read markdown: {BASE}/test-demo.md"),
]

print(f"{'STATUS':8s} {'TOOL':30s} {'RESULT'}")
print("=" * 70)
pass_count = 0
for label, query in tests:
    msgs = [{"role": "system", "content": SYSTEM}, {"role": "user", "content": query}]
    reply = ask(msgs)

    if "[CMD]" in reply:
        cmd = reply.split("[CMD]")[1].split("[/CMD]")[0].strip()
        args = cmd.split()
        cli_args = args[0].split("/") + args[1:] if "/" in args[0] else args
        result = run_cli(cli_args)
    else:
        result = "[no CMD]"

    ok = result.startswith("[ok]")
    if ok:
        pass_count += 1
    status = "✅" if ok else "❌"
    short = result[:60].replace("\n", " ")
    print(f"{status:8s} {label:30s} {short}")

print(f"\n{'='*70}")
print(f"Passed: {pass_count}/{len(tests)}")
