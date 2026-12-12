"""Test: AI uses filetools via layered protocol (分层发现)
Demonstrates how an AI agent discovers tools step by step:
  Layer 1: --identify → get module list
  Layer 2: --help <module> → get tools in module
  Layer 3: --help <module> <command> → get tool details
  Layer 4: Execute the command
"""
import subprocess, json, sys, os, re
from openai import OpenAI

API_KEY = os.environ.get("ZHIPU_API_KEY")
if not API_KEY:
    print("错误: 请设置环境变量 ZHIPU_API_KEY", file=sys.stderr)
    sys.exit(1)
TOOLS_EXE = r"E:\Projects\filetools\src-tauri\target\debug\filetools.exe"

client = OpenAI(api_key=API_KEY, base_url="https://open.bigmodel.cn/api/paas/v4")

def run_cli(args: list) -> str:
    try:
        result = subprocess.run([TOOLS_EXE] + args, capture_output=True, text=True, timeout=30)
        return result.stdout.strip()
    except Exception as e:
        return f"[error]{e}"

def ask_llm(messages: list, model="glm-4-flash") -> str:
    resp = client.chat.completions.create(model=model, messages=messages, temperature=0.1, timeout=30)
    return resp.choices[0].message.content

def extract_cmd(text: str):
    m = re.search(r'\[CMD\](.*?)\[/CMD\]', text, re.DOTALL)
    return m.group(1).strip() if m else None

# ============================================================
# Step 1: AI discovers FileTools via --identify
# ============================================================
print("=" * 60)
print("[Layer 1] AI asks: What are you?")
print("-" * 60)
identify = run_cli(["--identify"])
print(f"  → {identify}\n")

# Parse identify response
id_data = json.loads(identify.replace("[ok]", ""))
modules = id_data["modules"]
print(f"  Found {id_data['tools']} tools in {len(modules)} modules: {', '.join(modules)}\n")

# ============================================================
# Step 2: AI discovers tools in a module via --help <module>
# ============================================================
print("=" * 60)
print("[Layer 2] AI asks: Show me image tools")
print("-" * 60)
image_help = run_cli(["--help", "image"])
print(f"  → {image_help}\n")

# ============================================================
# Step 3: AI gets details for one tool
# ============================================================
print("=" * 60)
print("[Layer 3] AI asks: How to use add_text_watermark?")
print("-" * 60)
watermark_help = run_cli(["--help", "image", "add_text_watermark"])
print(f"  → {watermark_help}\n")

# ============================================================
# Step 4: Full AI conversation - test real usage
# ============================================================
print("=" * 60)
print("[Layer 4] Full AI conversation test")
print("-" * 60)

# Build system prompt with layered protocol info
SYSTEM = f"""你是 FileTools AI 助手。你有 99 个文件处理工具可用。

工具发现协议（分层加载，节省上下文）：
1. filetools.exe --identify → 获取模块列表（返回 JSON）
2. filetools.exe --help <模块> → 获取该模块下的工具列表
3. filetools.exe --help <模块> <命令> → 获取工具详细参数
4. filetools.exe <模块>/<命令> key=value → 执行工具

模块列表: {', '.join(modules)}

规则：
- 当用户请求文件操作时，用 [CMD]...[/CMD] 标签包裹命令
- 命令格式: 模块/命令 key1=value1 key2=value2
- 如果不确定用哪个工具，先用 --help 查看
- 路径使用正斜杠 /
- 只输出命令，不要解释

示例：
用户: 帮我看看这张图片的信息
助手: [CMD]filetools.exe image/get_image_info input=E:/test.jpg[/CMD]

用户: 压缩这三张图片
助手: [CMD]filetools.exe image/compress_images files=E:/a.jpg files=E:/b.jpg files=E:/c.jpg output_dir=E:/output[/CMD]
"""

messages = [{"role": "system", "content": SYSTEM}]

# Test cases - progressively harder
tests = [
    # Simple: direct tool call
    ("帮我看看这个文件的信息: E:/Projects/filetools/test-files/images/batch/photo-1.jpg", "image/get_image_info"),
    # Needs module discovery
    ("帮我把 E:/Projects/filetools/test-files/images/batch/photo-1.jpg 压缩一下，质量80", "compress_images"),
    # Complex: needs to understand multi-file params
    ("帮我统计一下这个目录有多少文件: E:/Projects/filetools/test-files/images/batch", "get_file_stats"),
    # Text processing
    ("计算这个文件的 MD5: E:/Projects/filetools/test-files/images/batch/photo-1.jpg", "get_file_hash"),
    # Needs to know the right module
    ("把这个文本文件的编码转成 GBK: E:/Projects/filetools/test-files/text/sample-utf8.txt 输出到 E:/Projects/filetools/test-files/_output/converted.txt", "convert_encoding"),
]

for i, (user_input, expected_tool) in enumerate(tests):
    print(f"\n{'='*60}")
    print(f"[TEST {i+1}] {user_input}")
    print(f"  (expected tool: contains '{expected_tool}')")
    print("-" * 60)

    messages.append({"role": "user", "content": user_input})

    # AI thinks and responds
    reply = ask_llm(messages)
    print(f"[AI] {reply}")
    messages.append({"role": "assistant", "content": reply})

    # Extract and execute command
    cmd = extract_cmd(reply)
    if cmd:
        # Fix: remove filetools.exe prefix if AI includes it
        if cmd.startswith("filetools.exe "):
            cmd = cmd[len("filetools.exe "):]
        args = cmd.split()
        print(f"[EXEC] {args}")
        result = run_cli(args)
        print(f"[RESULT] {result[:200]}{'...' if len(result) > 200 else ''}")

        # Check if tool was correct
        if expected_tool.lower() in cmd.lower():
            print(f"[CHECK] ✅ Correct tool!")
        else:
            print(f"[CHECK] ⚠️  Expected '{expected_tool}' but got '{cmd.split()[0] if cmd else 'none'}'")

        # Feed result back to AI
        messages.append({"role": "user", "content": f"工具执行结果:\n{result}"})
        final = ask_llm(messages)
        print(f"[AI回复] {final}")
        messages.append({"role": "assistant", "content": final})
    else:
        print("[WARN] No [CMD] tag found in AI response")

print(f"\n{'='*60}")
print(f"[DONE] Total messages: {len(messages)}")
print(f"[DONE] API calls: {len([m for m in messages if m['role'] == 'user'])}")
