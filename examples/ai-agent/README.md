# AI Agent CLI 示例

用 LLM 自动调用 FileTools 命令行的示例脚本，演示如何让模型读取工具列表、生成命令并执行。

## 原理

```
用户自然语言 → LLM 读取 --help 工具列表 → LLM 生成 CLI 命令 → 执行并验证
```

脚本附带快速验证、批量测试和多轮对话三种用例。

## 使用方法

```bash
# 设置 API Key（示例使用智谱 GLM-4-flash）
export ZHIPU_API_KEY="your-api-key"

# 快速验证
python test_cli_quick.py

# 批量测试多个工具
python test_cli_batch.py
```

## 依赖

- Python 3.8+
- openai 库：`pip install openai`
- 已构建的 filetools.exe

## 适配其他 LLM

修改脚本中的 `client` 初始化即可适配 OpenAI 兼容的 API：

```python
client = OpenAI(api_key="your-key")
# 智谱
client = OpenAI(api_key=ZHIPU_KEY, base_url="https://open.bigmodel.cn/api/paas/v4")
# 本地 Ollama
client = OpenAI(api_key="ollama", base_url="http://localhost:11434/v1")
```

> AI生成
