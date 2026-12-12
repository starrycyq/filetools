"""Test: AI uses filetools via layered protocol - V2 (optimized prompt)
Key improvement: Force AI to use --help before executing, never guess.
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

# Get module list
identify = run_cli(["--identify"])
id_data = json.loads(identify.replace("[ok]", ""))
modules = id_data["modules"]

SYSTEM = f"""你是 FileTools AI 助手，可以操作 99 个文件处理工具。

## 工具发现协议（必须严格遵守）

你有 4 层发现能力：

1. `--identify` → 获取模块列表（JSON格式）
2. `--help` → 获取所有模块概览
3. `--help <模块>` → 获取模块内工具列表（如: --help image）
4. `--help <模块> <命令>` → 获取工具详细参数（如: --help image add_text_watermark）

**注意：help 参数顺序是 --help 在前，模块名在后！**
- ✅ 正确: `--help image`
- ❌ 错误: `image --help`

执行工具: `<模块>/<命令> key=value`
- ✅ 正确: `image/get_image_info input=E:/test.jpg`
- ❌ 错误: `image/info file=E:/test.jpg`（工具名和参数名都要准确）

模块列表: {', '.join(modules)}

## 铁律

1. **不确定工具名时，必须先用 `--help <模块>` 查看，绝对不要猜！**
2. **help 参数顺序: `--help 模块名`，不是 `模块名 --help`**
3. 多文件用重复 key: `files=a.jpg files=b.jpg`
4. 路径用正斜杠 /
5. 用 [CMD]...[/CMD] 标签包裹命令

## 推荐流程

用户请求 → 你不确定 → 先 `--help <模块>` 查看 → 再执行

示例:
用户: 帮我看看图片信息
你: [CMD]--help image[/CMD]
(收到列表后找到 get_image_info)
你: [CMD]image/get_image_info input=E:/test.jpg[/CMD]
"""

messages = [{"role": "system", "content": SYSTEM}]

tests = [
    "帮我看看这个图片的信息: E:/Projects/filetools/test-files/images/batch/photo-1.jpg",
    "帮我把 E:/Projects/filetools/test-files/images/batch/photo-1.jpg 压缩一下，质量80",
    "帮我统计一下这个目录有多少文件: E:/Projects/filetools/test-files/images/batch",
    "计算这个文件的 MD5: E:/Projects/filetools/test-files/images/batch/photo-1.jpg",
    "把这个文本文件的编码转成 GBK: E:/Projects/filetools/test-files/text/sample-utf8.txt 输出到 E:/Projects/filetools/test-files/_output/converted.txt",
]

expected = ["get_image_info", "compress", "get_file_stats", "get_file_hash", "convert_encoding"]

for i, user_input in enumerate(tests):
    print(f"\n{'='*60}")
    print(f"[TEST {i+1}] {user_input}")
    print("-" * 60)

    messages.append({"role": "user", "content": user_input})

    # Loop: AI might need multiple rounds (help → execute → result)
    for round_num in range(5):
        reply = ask_llm(messages)
        print(f"[AI] {reply[:200]}{'...' if len(reply) > 200 else ''}")
        messages.append({"role": "assistant", "content": reply})

        cmd = extract_cmd(reply)
        if not cmd:
            print("[NO CMD]")
            break

        if cmd.startswith("filetools.exe "):
            cmd = cmd[len("filetools.exe "):]

        args = cmd.split()

        # If it's a help command, just show it
        if args[0] == "--help" or (len(args) >= 2 and args[0] == "--help"):
            result = run_cli(args)
            print(f"[HELP]\n{result}\n")
            messages.append({"role": "user", "content": f"工具信息:\n{result}\n\n请根据这个信息选择正确的工具执行用户请求。"})
            continue

        # It's an execution command
        print(f"[EXEC] {args}")
        result = run_cli(args)
        print(f"[RESULT] {result[:200]}{'...' if len(result) > 200 else ''}")

        # Check correctness
        correct = any(e.lower() in cmd.lower() for e in [expected[i]])
        print(f"[CHECK] {'✅ Correct!' if correct else '⚠️  Wrong tool'}")

        messages.append({"role": "user", "content": f"工具执行结果:\n{result}\n\n请用中文总结结果告诉用户。"})
        final = ask_llm(messages)
        print(f"[SUMMARY] {final[:200]}")
        messages.append({"role": "assistant", "content": final})
        break

print(f"\n{'='*60}")
print(f"[DONE] Total messages: {len(messages)}")
