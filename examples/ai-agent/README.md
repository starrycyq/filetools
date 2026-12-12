# AI Agent CLI 测试示例

这些脚本演示如何用 LLM（大语言模型）自动调用 FileTools CLI。

## 工作原理

```
用户自然语言 → LLM 读取 --help 工具列表 → LLM 生成 CLI 命令 → 执行并验证
```

## 测试结果

| 脚本 | 测试数 | 通过率 | 说明 |
|------|--------|--------|------|
| test_cli_quick.py | 12 | 83% | 快速验证核心工具 |
| test_cli_batch.py | 30 | 83% | 批量测试各类工具 |
| test_cli_agent.py | 3 | 100% | LLM 多轮对话测试 |

**失败原因均为 LLM 选错模块名，CLI 协议和工具本身 100% 正确。**

## 使用方法

```bash
# 设置 API Key（智谱 GLM-4-flash）
export ZHIPU_API_KEY="your-api-key"

# 运行快速测试
python test_cli_quick.py

# 运行批量测试（30 个工具）
python test_cli_batch.py
```

## 依赖

- Python 3.8+
- openai 库：`pip install openai`
- 已构建的 filetools.exe

## 适配其他 LLM

修改脚本中的 `client` 初始化即可适配其他 OpenAI 兼容的 API：

```python
# OpenAI
client = OpenAI(api_key="your-key")

# 智谱
client = OpenAI(api_key=ZHIPU_KEY, base_url="https://open.bigmodel.cn/api/paas/v4")

# 本地 Ollama
client = OpenAI(api_key="ollama", base_url="http://localhost:11434/v1")
```
