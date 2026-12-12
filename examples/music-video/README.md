# 工作流：视频素材 + 音乐 + 字幕 → 音乐视频（MV）

将视频素材目录、音乐文件、SRT 字幕合成为带上下蒙版和字幕的 MV。

## 效果说明

把若干段视频素材按顺序拼接成一条长视频，叠加上下黑色蒙版营造宽银幕效果，
烧录 SRT 歌词字幕，最后把音乐轨合成进去，输出一条完整的音乐视频。

## 处理流程

```
视频素材 ──→ merge_videos ──→ add_mask ──→ burn_subtitle ──→ 合成音乐 ──→ MV
              (拼接视频)      (上下蒙版)    (烧录字幕)       (ffmpeg)
                                                                  ↑
                                                             音乐文件 (mp3/m4a)
                                                                  ↑
                                            (可选) transcribe ←─ 音乐转字幕
```

> 说明：拼接、蒙版、字幕三步使用 filetools 原子工具；
> 最后一步「合成音乐」用 ffmpeg 把音乐轨合并进视频（filetools 内置 ffmpeg，
> 也可用系统 PATH 中的 ffmpeg）。

## 使用方法

### 1. 准备素材

按以下结构组织你的素材：

```
我的MV/
├── video/        # 视频素材（1.mp4 2.mp4 3.mp4 ...，按文件名排序拼接）
├── music/        # 音乐文件（music.mp3 或 music.m4a）
└── subtitle/     # SRT 字幕（subtitle.srt，可为空）
```

### 2. 运行处理脚本（Windows PowerShell）

```powershell
powershell -ExecutionPolicy Bypass -File process.ps1 `
    -VideoDir "我的MV\video" `
    -MusicPath "我的MV\music\music.mp3" `
    -SubtitlePath "我的MV\subtitle\subtitle.srt" `
    -OutputPath "我的MV\output\MV_final.mp4" `
    -TopMask 100 -BottomMask 200 -FontSize 44
```

不传 `-SubtitlePath`（或传空字符串）则跳过字幕烧录步骤。

### 3. 用 CLI 原子工具分步完成（Linux/macOS 或手动执行）

```bash
# Step 1: 拼接视频（files 多个用逗号分隔，按顺序拼接）
filetools video/merge_videos files=1.mp4,2.mp4,3.mp4 output=combined.mp4

# Step 2: 添加上下蒙版
filetools video/add_mask input_path=combined.mp4 output_path=masked.mp4 top_mask=100 bottom_mask=200

# Step 3: 烧录字幕（无字幕可跳过）
filetools video/burn_subtitle input_path=masked.mp4 subtitle_path=subtitle.srt output_path=subtitled.mp4 font_size=44 bottom_mask=200

# Step 4: 合成音乐（用 ffmpeg 把音乐轨合并进视频，-shortest 按短的截断）
ffmpeg -y -i subtitled.mp4 -i music.mp3 -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -shortest MV_final.mp4
```

## 字幕生成（可选）

如果没有现成的 SRT，可以用 filetools 的语音识别工具从音乐文件生成字幕：

```bash
# 从音乐生成 SRT 字幕（model_size: tiny/base/small/medium/large-v3）
filetools whisper/transcribe input=music.mp3 output=subtitle.srt model_size=small language=zh

生成后可手动校对歌词时间轴，再交给上面的流水线烧录。

## 参数说明

`process.ps1` 脚本参数：

| 参数            | 说明                                  | 默认值 |
| --------------- | ------------------------------------- | ------ |
| VideoDir        | 视频素材目录（按文件名排序拼接）      | 必填   |
| MusicPath       | 音乐文件路径（mp3/m4a 等）            | 必填   |
| SubtitlePath    | SRT 字幕路径，空字符串表示无字幕      | 空     |
| OutputPath      | 输出 MV 路径                          | 必填   |
| TopMask         | 顶部蒙版高度（像素）                  | 100    |
| BottomMask      | 底部蒙版高度（像素，也用于字幕定位）  | 200    |
| FontSize        | 字幕字体大小                          | 44     |

CLI 原子工具关键参数：

- `video/merge_videos` — `files`（视频路径，逗号分隔）、`output`
- `video/add_mask` — `input_path`、`output_path`、`top_mask`、`bottom_mask`
- `video/burn_subtitle` — `input_path`、`subtitle_path`、`output_path`、`font_size`、`bottom_mask`
- `whisper/transcribe` — `input`、`output`、`model_size`、`language`

> filetools CLI 路径适配：脚本默认调用 PATH 中的 `filetools`，
> 也可用 `$FileTools` 变量指定路径（如 `.\process.ps1 -FileTools "C:\path\filetools.exe"`）。
> 同理 `$Ffmpeg` 变量可指定 ffmpeg 路径，默认用 PATH 中的 `ffmpeg`。

## 目录结构

```
examples/music-video/
├── README.md                  ← 本文件
├── process.ps1                ← 流水线编排脚本
└── sample/                    ← 示例素材
    └── sample-subtitles.srt   ← 示例 SRT 字幕
```

## 贡献

欢迎提交 PR！可以贡献：
- 更多字幕样式（描边、阴影、动画）
- 视频转场效果（淡入淡出、交叉淡化）
- 自动对齐字幕与音乐节拍
- 其他蒙版样式（渐变、模糊背景等）

> AI生成
