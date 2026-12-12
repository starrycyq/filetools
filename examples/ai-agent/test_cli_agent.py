"""Test: LLM uses filetools CLI via protocol format"""
import subprocess, json, sys, time, os
from openai import OpenAI

ZHIPU_KEY = os.environ.get("ZHIPU_API_KEY", "")
if not ZHIPU_KEY:
    print("ERROR: Set ZHIPU_API_KEY environment variable")
    sys.exit(1)
TOOLS_EXE = r"E:\Projects\filetools\src-tauri\target\debug\filetools.exe"

client = OpenAI(api_key=ZHIPU_KEY, base_url="https://open.bigmodel.cn/api/paas/v4")

def run_cli(args: list[str]) -> str:
    result = subprocess.run([TOOLS_EXE] + args, capture_output=True, text=True, timeout=30)
    return result.stdout.strip()

def ask_llm(messages: list, model="glm-4-flash") -> str:
    resp = client.chat.completions.create(model=model, messages=messages, temperature=0.1, timeout=30)
    return resp.choices[0].message.content

help_text = run_cli(["--help"])
print(f"[TOOLS] Loaded: {len(help_text)} chars\n")

SYSTEM = f"""You are FileTools AI assistant. You have access to 87 file-processing tools.

TOOL LIST:
{help_text}

RULES:
- When user asks for a task, respond ONLY with the tool call in this exact format:
  [CMD]模块/命令 key=value key=value[/CMD]
- NO explanations. NO extra text. Just the command.
- Use forward slashes for paths.

EXAMPLES:
User: convert a.docx to pdf
Assistant: [CMD]office/word_to_pdf input=a.docx output=a.pdf[/CMD]

User: how many files in /images
Assistant: [CMD]file/get_file_list dir=/images[/CMD]

User: md5 of photo.jpg
Assistant: [CMD]file/get_file_hash input=photo.jpg algorithm=md5[/CMD]"""

messages = [{"role": "system", "content": SYSTEM}]

tests = [
    "tell me info about E:/Projects/filetools/test-files/images/batch/photo-1.jpg",
    "how many files in E:/Projects/filetools/test-files/images/batch",
    "compute md5 hash of E:/Projects/filetools/test-files/images/batch/photo-1.jpg",
]

for i, user_input in enumerate(tests):
    print(f"\n{'='*60}")
    print(f"[TEST {i+1}] {user_input}")
    print("-" * 60)
    messages.append({"role": "user", "content": user_input})

    reply = ask_llm(messages)
    print(f"[RAW REPLY]\n{reply}\n")
    messages.append({"role": "assistant", "content": reply})

    if "[CMD]" in reply:
        cmd_block = reply.split("[CMD]")[1].split("[/CMD]")[0].strip()
        print(f"[PARSED CMD] {cmd_block!r}")
        args = cmd_block.split()
        print(f"[EXEC] {args}")
        result = run_cli(args)
        print(f"[RESULT] {result}")

        messages.append({"role": "user", "content": f"Result: {result}"})
        final = ask_llm(messages)
        print(f"[SUMMARY] {final}\n")
        messages.append({"role": "assistant", "content": final})
    else:
        print("[NO CMD TAG FOUND]\n")

print(f"\n{'='*60}\n[DONE] Total API calls: {len(messages)}")
