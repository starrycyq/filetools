"""Batch test: 30 random tools via LLM"""
import subprocess, json, re, random, os, sys
from openai import OpenAI

ZHIPU_KEY = os.environ.get("ZHIPU_API_KEY", "")
if not ZHIPU_KEY:
    print("ERROR: Set ZHIPU_API_KEY environment variable")
    sys.exit(1)
TOOLS_EXE = r"E:\Projects\filetools\src-tauri\target\debug\filetools.exe"
BASE = r"E:/Projects/filetools/test-files"
OUT = r"E:/Projects/filetools/test-files/_output"

client = OpenAI(api_key=ZHIPU_KEY, base_url="https://open.bigmodel.cn/api/paas/v4")

def run_cli(args: list[str]) -> str:
    try:
        result = subprocess.run([TOOLS_EXE] + args, capture_output=True, text=True, timeout=30)
        return result.stdout.strip()
    except Exception as e:
        return f"[err]{e}"

def ask_llm(messages: list) -> str:
    resp = client.chat.completions.create(
        model="glm-4-flash", messages=messages, temperature=0.1, timeout=30
    )
    return resp.choices[0].message.content

# Parse help to extract all tool signatures
help_text = run_cli(["--help"])

# Extract tool names from help
tool_pattern = re.findall(r'  (\w+)/(\w+)', help_text)
all_tools = [f"{m}/{f}" for m, f in tool_pattern]
print(f"Total tools found: {len(all_tools)}")

# Build 30 test queries using real test files
test_queries = [
    # PDF
    ("pdf/merge_pdfs", f"merge these pdfs into one: {BASE}/pdf/sample-lorem.pdf, {BASE}/pdf/sample-lorem.pdf output={OUT}/merged-test.pdf"),
    ("pdf/split_pdf", f"split this pdf into pages: {BASE}/pdf/sample-lorem.pdf output_dir={OUT}/split-test"),
    ("pdf/encrypt_pdf", f"encrypt this pdf with password 123456: {BASE}/pdf/sample-lorem.pdf output={OUT}/encrypted-test.pdf password=123456"),
    ("pdf/pdf_to_images", f"convert this pdf to png images: {BASE}/pdf/sample-lorem.pdf output_dir={OUT}/pdf-img-test format=png"),
    ("pdf/extract_pdf_text", f"extract text from this pdf: {BASE}/pdf/sample-lorem.pdf output={OUT}/extracted-text.txt"),
    ("pdf/compress_pdf", f"compress this pdf: {BASE}/pdf/sample-lorem.pdf output={OUT}/compressed-test.pdf"),
    ("pdf/rotate_pdf_pages", f"rotate this pdf 90 degrees: {BASE}/pdf/sample-lorem.pdf output={OUT}/rotated-test.pdf rotation=90"),
    ("pdf/add_pdf_watermark", f"add watermark 'DRAFT' to this pdf: {BASE}/pdf/sample-lorem.pdf output={OUT}/watermarked-test.pdf text=DRAFT"),
    ("pdf/images_to_pdf", f"convert these images to pdf: {BASE}/images/test-200x200.jpg, {BASE}/images/test-400x300.jpg output={OUT}/img2pdf-test.pdf"),

    # Image
    ("image/get_image_info", f"get info about this image: {BASE}/images/test-800x600.jpg"),
    ("image/compress_images", f"compress this image to quality 80: {BASE}/images/test-800x600.jpg output_dir={OUT} quality=80"),
    ("image/convert_image_format", f"convert this image to png: {BASE}/images/test-800x600.jpg output_dir={OUT} format=png"),
    ("image/grayscale_images", f"make this image grayscale: {BASE}/images/test-800x600.jpg output_dir={OUT}"),
    ("image/flip_images", f"flip this image horizontally: {BASE}/images/test-800x600.jpg output_dir={OUT} direction=horizontal"),
    ("image/rotate_images", f"rotate this image 90 degrees: {BASE}/images/test-800x600.jpg output_dir={OUT} degrees=90"),
    ("image/resize_images", f"resize this image to 200x200: {BASE}/images/test-800x600.jpg output_dir={OUT} width=200 height=200"),
    ("image/blur_images", f"blur this image with sigma 2.0: {BASE}/images/test-800x600.jpg output_dir={OUT} sigma=2.0"),
    ("image/sharpen_images", f"sharpen this image: {BASE}/images/test-800x600.jpg output_dir={OUT} sigma=1.0 amount=2.0"),

    # File
    ("file/get_file_hash", f"compute md5 hash of: {BASE}/images/test-800x600.jpg algorithm=md5"),
    ("file/count_words", f"count words in: {BASE}/text/sample-document.txt"),
    ("file/calculate_folder_size", f"calculate size of folder: {BASE}/images/batch"),
    ("file/list_archive_contents", f"list contents of archive: {BASE}/archives/sample-texts.zip"),

    # Office
    ("office/word_to_pdf", f"convert word to pdf: {BASE}/documents/sample-word.docx output={OUT}/cli-word2pdf.pdf"),
    ("office/excel_to_pdf", f"convert excel to pdf: {BASE}/documents/sample-excel.xlsx output={OUT}/cli-excel2pdf.pdf"),
    ("office/ppt_to_pdf", f"convert ppt to pdf: {BASE}/documents/sample-ppt.pptx output={OUT}/cli-ppt2pdf.pdf"),

    # Video
    ("video/get_video_info", f"get info about this video: {BASE}/video/sample-video.mp4"),
    ("video/compress_video", f"compress this video: {BASE}/video/sample-video.mp4 output={OUT}/cli-compressed.mp4 quality=28"),

    # Audio
    ("audio/get_audio_info", f"get audio info: {BASE}/audio/sample-audio.mp3"),
    ("audio/convert_audio_format", f"convert audio to wav: {BASE}/audio/sample-audio.mp3 output={OUT}/cli-audio.wav"),

    # OCR
    ("ocr/image_to_text", f"ocr this image: {BASE}/images/sample-color.png output={OUT}/cli-ocr.txt lang=eng"),
]

print(f"\nTest queries: {len(test_queries)}")
random.shuffle(test_queries)
test_queries = test_queries[:30]

SYSTEM = f"""You are FileTools AI assistant. Output ONLY the tool call.

Tools:
{help_text}

Format: [CMD]module/command key=value key=value[/CMD]

Rules:
- Pick the correct tool name EXACTLY as listed
- Use forward slashes for paths
- NO explanations, NO extra text
- Include ALL required parameters"""

results = {"passed": 0, "failed": 0, "errors": []}

for expected_tool, user_query in test_queries:
    messages = [
        {"role": "system", "content": SYSTEM},
        {"role": "user", "content": user_query},
    ]
    
    reply = ask_llm(messages)
    
    # Parse [CMD]
    if "[CMD]" in reply:
        cmd_block = reply.split("[CMD]")[1].split("[/CMD]")[0].strip()
        chosen_tool = cmd_block.split()[0] if cmd_block.split() else ""
        args = cmd_block.split()[1:] if len(cmd_block.split()) > 1 else []
    else:
        chosen_tool = ""
        args = []

    # Execute
    cli_args = chosen_tool.split("/") + args if "/" in chosen_tool else chosen_tool.split() + args
    result = run_cli(cli_args if len(cli_args) > 1 else chosen_tool.split())

    correct_pick = chosen_tool == expected_tool
    executed_ok = result.startswith("[ok]")

    status = "✅" if (correct_pick and executed_ok) else \
             "⚠️" if correct_pick else "❌"

    if status != "✅":
        results["errors"].append({
            "expected": expected_tool,
            "chosen": chosen_tool,
            "result": result[:100],
            "query": user_query[:80],
        })

    if executed_ok:
        results["passed"] += 1
    else:
        results["failed"] += 1

    tool_short = chosen_tool if correct_pick else f"{chosen_tool}✗({expected_tool})"
    print(f"  {status} {tool_short:35s} {'[ok]' if executed_ok else '[err]'}")

print(f"\n{'='*50}")
print(f"Results: {results['passed']} passed / {results['failed']} failed")
print(f"Errors: {len(results['errors'])}")
for e in results["errors"][:5]:
    print(f"  ❌ expected={e['expected']} got={e['chosen']}")
    print(f"     query: {e['query']}")
    print(f"     result: {e['result']}")
