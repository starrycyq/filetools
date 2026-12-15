import { useTranslation } from 'react-i18next'
import type { ElementType } from 'react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { open } from '@tauri-apps/plugin-shell'
import {
  ArrowLeft,
  BookOpen,
  Download,
  Question,
  ShieldCheck,
  CaretDown,
  CaretUp,
  FilePdf,
  Image,
  Files,
  FileDoc,
  Textbox,
  VideoCamera,
  FileText,
  TextAlignLeft,
  Terminal,
  Globe,
  CheckCircle,
  WarningCircle,
  Info,
  Copy,
  ArrowSquareOut,
  Scan,
  Waveform,
  FileZip,
} from '@phosphor-icons/react'

type Category = 'tutorials' | 'install' | 'faq' | 'privacy'

interface TutorialCard {
  id: string
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  icon: ElementType
  title: string
  category: string
  description: string
  steps: string[]
  tips?: string[]
}

interface InstallCard {
  id: string
  name: string
  description: string
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  icon: ElementType
  downloadUrl: string
  steps: string[]
  verifyCommand: string
  platforms: string[]
}

interface FaqItem {
  id: string
  question: string
  answer: string
}

const tutorials: TutorialCard[] = [
  {
    id: 'pdf-merge',
    icon: FilePdf,
    title: 'PDF 合并',
    category: 'PDF 工具箱',
    description: '将多个 PDF 文件合并为一个文件',
    steps: [
      '打开 PDF 工具箱，点击「PDF合并」标签',
      '点击「选择文件」按钮，选择要合并的 PDF 文件（至少2个）',
      '在文件列表中确认合并顺序',
      '点击「选择输出路径」选择保存位置',
      '点击「开始合并」等待完成',
    ],
    tips: ['支持同时合并多个文件', '合并顺序按照文件列表从上到下', '大文件合并可能需要几秒钟'],
  },
  {
    id: 'image-compress',
    icon: Image,
    title: '图片压缩',
    category: '图片工具箱',
    description: '批量压缩图片，减小文件体积',
    steps: [
      '打开图片工具箱，点击「图片压缩」标签',
      '选择要压缩的图片文件（支持批量）',
      '选择输出目录',
      '点击「开始压缩」',
      '压缩后的图片会保存到输出目录',
    ],
    tips: ['支持 JPG、PNG、WebP 格式', '批量处理可一次选择多张图片', '可调节压缩质量（10-100），质量越高文件越大'],
  },
  {
    id: 'file-rename',
    icon: Files,
    title: '批量重命名',
    category: '文件与文件夹管理',
    description: '按规则批量重命名文件',
    steps: [
      '打开文件与文件夹管理，点击「批量重命名」标签',
      '选择要重命名的文件',
      '输入命名规则，例如：photo_{n}（{n} 会替换为序号）',
      '设置起始编号',
      '选择输出目录，点击「开始重命名」',
    ],
    tips: ['{n} 表示序号，{name} 表示原文件名', '起始编号默认为1', '原文件不会被修改，新文件保存到输出目录'],
  },
  {
    id: 'word-format',
    icon: TextAlignLeft,
    title: 'Word 排版',
    category: 'Office 与 Word 排版',
    description: '快速统一 Word 文档格式',
    steps: [
      '使用内置 Python 环境（无需额外安装）',
      '打开 Office 与 Word 排版页面，点击「Word排版」标签',
      '选择要排版的 Word 文件',
      '设置字体、字号、行距、缩进等参数',
      '点击「开始处理」',
    ],
    tips: ['使用内置 Python 环境', '建议先备份原文档', '支持 .docx 格式'],
  },
  {
    id: 'text-encoding',
    icon: Textbox,
    title: '文本编码转换',
    category: '文本与文档工具',
    description: '在不同字符编码之间转换文件',
    steps: [
      '打开文本与文档工具，点击「编码转换」标签',
      '选择要转换的文件',
      '选择源编码（如 UTF-8、GBK）',
      '选择目标编码',
      '点击「开始转换」',
    ],
    tips: ['支持 UTF-8、GBK、Big5、Shift-JIS 等编码', '如果不确定源编码，可以先尝试 UTF-8', '转换前建议预览确认编码正确'],
  },
  // ===== PDF 工具箱 =====
  { id: 'pdf-split', icon: FilePdf, title: 'PDF 拆分', category: 'PDF 工具箱', description: '将 PDF 拆分为单页文件', steps: ['打开 PDF 工具箱，点击「PDF拆分」', '选择要拆分的 PDF', '选择输出目录', '点击开始，每页生成一个独立 PDF'], tips: ['页数较多的 PDF 会产生多个文件', '输出文件按页码命名'] },
  { id: 'pdf-compress', icon: FilePdf, title: 'PDF 压缩', category: 'PDF 工具箱', description: '减小 PDF 文件体积', steps: ['选择 PDF 文件', '选择输出路径', '点击开始压缩'], tips: ['压缩会重新编码图片，可能略微影响清晰度', '扫描件压缩效果通常更明显'] },
  { id: 'pdf-rotate', icon: FilePdf, title: 'PDF 旋转', category: 'PDF 工具箱', description: '旋转 PDF 页面方向', steps: ['选择 PDF 文件', '选择旋转角度（90/180/270）', '选择输出路径，点击开始'], tips: ['适用于横向扫描或方向错误的文档'] },
  { id: 'pdf-delete', icon: FilePdf, title: '删除 PDF 页面', category: 'PDF 工具箱', description: '删除指定页码', steps: ['选择 PDF 文件', '填写要删除的页码（逗号分隔，如 2,4,6）', '选择输出路径，点击开始'], tips: ['页码从 1 开始', '删除后剩余页面顺序保持不变'] },
  { id: 'pdf-images', icon: FilePdf, title: '图片转 PDF', category: 'PDF 工具箱', description: '把多张图片合成一个 PDF', steps: ['选择图片文件（可多选，按选择顺序合成）', '选择输出 PDF 路径，点击开始'], tips: ['合成顺序即文件列表顺序', '支持 JPG、PNG 等常见格式'] },
  { id: 'pdf-watermark', icon: FilePdf, title: 'PDF 水印', category: 'PDF 工具箱', description: '给 PDF 添加文字水印', steps: ['选择 PDF 文件', '输入水印文字', '选择输出路径，点击开始'], tips: ['水印会平铺到每一页'] },
  { id: 'pdf-encrypt', icon: FilePdf, title: 'PDF 加密', category: 'PDF 工具箱', description: '给 PDF 设置打开密码', steps: ['选择 PDF 文件', '输入密码', '选择输出路径，点击开始'], tips: ['请妥善保管密码，丢失后无法恢复'] },
  { id: 'pdf-to-images', icon: FilePdf, title: 'PDF 转图片', category: 'PDF 工具箱', description: '把 PDF 每页导出为图片', steps: ['选择 PDF 文件', '选择输出目录和图片格式', '点击开始'], tips: ['使用内置 Poppler', '页数多时生成的图片较多'] },
  { id: 'pdf-extract-text', icon: FilePdf, title: 'PDF 提取文字', category: 'PDF 工具箱', description: '提取 PDF 中的文本', steps: ['选择 PDF 文件', '选择输出 txt 路径', '点击开始'], tips: ['仅对含文字层的 PDF 有效', '扫描件需先用 OCR 工具识别'] },
  { id: 'pdf-merge-pages', icon: FilePdf, title: 'PDF 页面合并', category: 'PDF 工具箱', description: '按页范围提取或合并页面', steps: ['选择 PDF 文件', '填写页范围（如 1-3,5,7-9）', '选择输出路径，点击开始'], tips: ['范围用逗号分隔，区间用短横线'] },
  // ===== 图片工具箱 =====
  { id: 'image-convert', icon: Image, title: '图片格式转换', category: '图片工具箱', description: '在 JPG/PNG/WebP/BMP/GIF 之间转换', steps: ['选择图片（可批量）', '选择目标格式', '选择输出目录，点击开始'], tips: ['PNG 转 JPG 会丢失透明通道'] },
  { id: 'image-resize', icon: Image, title: '调整尺寸', category: '图片工具箱', description: '设置宽高像素，或按百分比缩放', steps: ['选择图片', '在「调整尺寸」页签填写宽度和高度，或在「按比例」页签填写百分比', '选择输出目录，点击开始'], tips: ['「调整尺寸」和「按比例」是两个独立页签'] },
  { id: 'image-crop', icon: Image, title: '图片裁剪', category: '图片工具箱', description: '按区域裁剪图片', steps: ['选择图片', '填写起始坐标和宽高', '选择输出目录，点击开始'], tips: ['坐标从左上角开始'] },
  { id: 'image-rotate', icon: Image, title: '图片旋转', category: '图片工具箱', description: '旋转图片角度', steps: ['选择图片', '填写旋转角度', '选择输出目录，点击开始'], tips: ['任意角度旋转后可能留下透明边缘（PNG）'] },
  { id: 'image-gray', icon: Image, title: '灰度化', category: '图片工具箱', description: '把彩色图片转为灰度', steps: ['选择图片', '选择输出目录，点击开始'], tips: ['灰度图体积通常更小'] },
  { id: 'image-flip', icon: Image, title: '翻转', category: '图片工具箱', description: '水平或垂直翻转图片', steps: ['选择图片', '选择翻转方向（水平/垂直）', '选择输出目录，点击开始'], tips: [] },
  { id: 'image-brightness', icon: Image, title: '调整亮度', category: '图片工具箱', description: '整体调亮或调暗', steps: ['选择图片', '拖动滑块设置亮度（-100 ~ 100）', '选择输出目录，点击开始'], tips: ['负值变暗，正值变亮'] },
  { id: 'image-contrast', icon: Image, title: '调整对比度', category: '图片工具箱', description: '增强或降低对比度', steps: ['选择图片', '拖动滑块设置对比度（0.5 ~ 2.0，1.0 为原图）', '选择输出目录，点击开始'], tips: [] },
  { id: 'image-border', icon: Image, title: '添加边框', category: '图片工具箱', description: '给图片加纯色边框', steps: ['选择图片', '填写边框宽度和颜色', '选择输出目录，点击开始'], tips: ['颜色支持 black/white 或十六进制'] },
  { id: 'image-blur', icon: Image, title: '模糊', category: '图片工具箱', description: '高斯模糊处理', steps: ['选择图片', '填写模糊强度（sigma）', '选择输出目录，点击开始'], tips: ['常用于打码或背景虚化'] },
  { id: 'image-sharpen', icon: Image, title: '锐化', category: '图片工具箱', description: '增强图片边缘清晰度', steps: ['选择图片', '填写锐化参数和强度', '选择输出目录，点击开始'], tips: ['过度锐化会产生噪点'] },
  { id: 'image-concat', icon: Image, title: '图片拼接', category: '图片工具箱', description: '多图拼成一张（横/竖）', steps: ['选择多张图片', '选择拼接方向', '选择输出目录，点击开始'], tips: ['拼接时按等高或等宽对齐'] },
  { id: 'image-wm', icon: Image, title: '图片水印', category: '图片工具箱', description: '叠加图片水印', steps: ['选择图片和目标水印图', '设置透明度和位置', '选择输出目录，点击开始'], tips: ['水印图建议带透明背景（PNG）'] },
  { id: 'image-text-wm', icon: Image, title: '文字水印', category: '图片工具箱', description: '在图片上叠加文字', steps: ['选择图片', '输入水印文字，设置字号/颜色/位置', '选择输出目录，点击开始'], tips: [] },
  { id: 'image-info', icon: Image, title: '图片信息', category: '图片工具箱', description: '查看图片尺寸、格式等信息', steps: ['选择图片', '查看返回的宽高、格式、大小'], tips: [] },
  // ===== 文件与文件夹管理 =====
  { id: 'file-hash', icon: Files, title: '文件哈希', category: '文件与文件夹管理', description: '计算 MD5/SHA256 校验值', steps: ['选择文件', '选择算法（md5/sha256）', '点击计算'], tips: ['大文件采用流式读取，不占内存'] },
  { id: 'file-duplicates', icon: Files, title: '查找重复文件', category: '文件与文件夹管理', description: '按大小+哈希找出重复文件', steps: ['选择一个文件夹', '点击扫描', '查看重复文件分组'], tips: ['先比大小再比哈希，速度快'] },
  { id: 'file-organize', icon: Files, title: '文件分类', category: '文件与文件夹管理', description: '按扩展名归类到不同文件夹', steps: ['选择一个文件夹', '点击开始，结果输出到原目录下的 _organized 子文件夹'], tips: ['按扩展名把图片、文档、视频等分到不同子目录'] },
  { id: 'file-list', icon: Files, title: '文件列表', category: '文件与文件夹管理', description: '列出目录下的所有文件', steps: ['选择文件夹', '查看文件列表'], tips: [] },
  { id: 'file-search', icon: Files, title: '文件搜索', category: '文件与文件夹管理', description: '按文件名通配符搜索', steps: ['选择文件夹', '输入模式（如 *.pdf）', '点击搜索'], tips: ['支持 * 和 ? 通配符'] },
  { id: 'file-content-search', icon: Files, title: '内容搜索', category: '文件与文件夹管理', description: '在文本文件中搜索内容', steps: ['选择文件夹', '输入关键词', '查看匹配文件'], tips: ['只搜索文本类文件'] },
  { id: 'file-folder-size', icon: Files, title: '文件夹大小', category: '文件与文件夹管理', description: '统计文件夹占用空间', steps: ['选择文件夹', '查看总大小和文件数'], tips: ['递归统计所有子目录'] },
  { id: 'file-compare', icon: Files, title: '文件夹对比', category: '文件与文件夹管理', description: '对比两个文件夹差异', steps: ['选择文件夹 A 和 B', '查看差异列表'], tips: ['显示各自独有的文件'] },
  { id: 'file-sync', icon: Files, title: '文件夹同步', category: '文件与文件夹管理', description: '把源目录同步到目标目录', steps: ['选择源目录和目标目录', '选择模式（单向复制/镜像同步）', '点击开始'], tips: ['镜像同步会删除目标端多余文件，请谨慎', '单向复制只更新较新的文件'] },
  { id: 'file-compress', icon: FileZip, title: '压缩文件', category: '压缩与解压', description: '压缩为 7z/ZIP/TAR/GZip', steps: ['选择文件或文件夹', '选择格式', '选择输出路径，点击开始'], tips: ['使用内置 7-Zip'] },
  { id: 'file-extract', icon: FileZip, title: '解压文件', category: '压缩与解压', description: '解压常见格式压缩包', steps: ['选择压缩包', '选择输出目录', '点击开始'], tips: ['支持 7z/ZIP/RAR/TAR/GZip'] },
  { id: 'file-archive-test', icon: FileZip, title: '压缩包校验', category: '压缩与解压', description: '检查压缩包是否完整', steps: ['选择压缩包', '点击校验', '查看结果'], tips: [] },
  { id: 'file-batch-zip', icon: FileZip, title: '批量 ZIP 打包', category: '压缩与解压', description: '把多个文件打包成一个 ZIP', steps: ['选择多个文件', '选择输出 ZIP 路径', '点击开始'], tips: [] },
  { id: 'file-list-archive', icon: FileZip, title: '压缩包条目', category: '压缩与解压', description: '查看压缩包内的文件列表', steps: ['选择压缩包', '查看条目列表'], tips: ['不实际解压即可预览内容'] },
  // ===== Office =====
  { id: 'office-word', icon: FileDoc, title: 'Word 转 PDF', category: 'Office 与 Word 排版', description: '把 Word 文档转为 PDF', steps: ['选择 .docx 文件', '选择输出 PDF 路径', '点击转换'], tips: ['使用内置 LibreOffice'] },
  { id: 'office-excel', icon: FileDoc, title: 'Excel 转 PDF', category: 'Office 与 Word 排版', description: '把 Excel 表格转为 PDF', steps: ['选择 .xlsx 文件', '选择输出路径', '点击转换'], tips: ['宽表可能分页，可在 Excel 中先设置打印区域'] },
  { id: 'office-ppt', icon: FileDoc, title: 'PPT 转 PDF', category: 'Office 与 Word 排版', description: '把 PPT 演示文稿转为 PDF', steps: ['选择 .pptx 文件', '选择输出路径', '点击转换'], tips: ['动画效果不会保留'] },
  { id: 'office-pdf-txt', icon: FileDoc, title: 'PDF 转文本', category: 'Office 与 Word 排版', description: '提取 PDF 文字为纯文本', steps: ['选择 PDF', '选择输出 txt 路径', '点击开始'], tips: ['扫描件需用 OCR'] },
  { id: 'office-pdf-excel', icon: FileDoc, title: 'PDF 转 Excel', category: 'Office 与 Word 排版', description: '将 PDF 中的表格转为 Excel', steps: ['选择 PDF', '选择输出 xlsx 路径', '点击开始'], tips: ['适合结构规整的表格类 PDF'] },
  { id: 'office-img-excel', icon: FileDoc, title: '图片转 Excel', category: 'Office 与 Word 排版', description: 'OCR 识别图片表格并转 Excel', steps: ['选择图片', '选择输出路径', '点击开始'], tips: ['依赖 OCR，识别质量取决于图片清晰度'] },
  // ===== 文本与文档 =====
  { id: 'text-csv', icon: Textbox, title: 'CSV 解析', category: '文本与文档工具', description: '解析 CSV 文件内容', steps: ['选择 CSV 文件', '可指定分隔符（默认逗号）', '查看解析结果'], tips: [] },
  { id: 'text-replace', icon: Textbox, title: '批量查找替换', category: '文本与文档工具', description: '在文本中批量替换内容', steps: ['选择文件', '填写查找内容和替换内容', '选择输出路径，点击开始'], tips: [] },
  { id: 'text-dedup', icon: Textbox, title: '文本去重', category: '文本与文档工具', description: '删除重复行', steps: ['选择文件', '选择输出路径，点击开始'], tips: ['按行去重，保留首次出现'] },
  { id: 'text-count', icon: Textbox, title: '字数统计', category: '文本与文档工具', description: '统计字符、词数、行数', steps: ['选择文件', '查看统计结果'], tips: ['中文按字符统计'] },
  { id: 'text-md-html', icon: FileText, title: 'Markdown 转 HTML', category: '文本与文档工具', description: '将 Markdown 转为网页', steps: ['选择 .md 文件', '选择输出 .html 路径', '点击转换'], tips: ['生成的 HTML 可直接在浏览器打开'] },
  { id: 'text-html-md', icon: FileText, title: 'HTML 转 Markdown', category: '文本与文档工具', description: '将网页转为 Markdown', steps: ['选择 .html 文件', '选择输出 .md 路径', '点击转换'], tips: [] },
  { id: 'text-ebook', icon: FileText, title: '电子书转换', category: '文本与文档工具', description: '在 EPUB 等电子书格式间转换', steps: ['选择电子书文件', '选择输出路径', '点击转换'], tips: ['使用内置 Pandoc'] },
  { id: 'text-merge-doc', icon: FileText, title: '文档合并', category: '文本与文档工具', description: '合并多个文档', steps: ['选择多个文件', '选择输出路径', '点击开始'], tips: ['按列表顺序合并'] },
  // ===== 视频 =====
  { id: 'video-compress', icon: VideoCamera, title: '视频压缩', category: '视频工具箱', description: '压缩视频文件大小', steps: ['选择视频文件', '选择压缩质量（高/中/低）', '选择输出路径，点击开始'], tips: ['使用内置 FFmpeg', '压缩时间与视频长度成正比'] },
  { id: 'video-convert', icon: VideoCamera, title: '视频格式转换', category: '视频工具箱', description: '在 MP4/AVI/MKV 等格式间转换', steps: ['选择视频', '选择输出格式', '选择输出路径，点击开始'], tips: ['格式由输出扩展名决定'] },
  { id: 'video-gif', icon: VideoCamera, title: '视频转 GIF', category: '视频工具箱', description: '截取视频片段生成 GIF', steps: ['选择视频', '设置帧率和宽度', '选择输出路径，点击开始'], tips: ['GIF 文件通常较大，建议控制时长和宽度'] },
  { id: 'video-trim', icon: VideoCamera, title: '截取片段', category: '视频工具箱', description: '按起止时间截取视频', steps: ['选择视频', '填写开始和结束时间（如 00:00:02）', '选择输出路径，点击开始'], tips: [] },
  { id: 'video-extract-audio', icon: VideoCamera, title: '提取音频', category: '视频工具箱', description: '从视频中提取音轨', steps: ['选择视频', '选择输出音频路径', '点击开始'], tips: ['默认流复制，不重新编码，速度快'] },
  { id: 'video-merge', icon: VideoCamera, title: '视频合并', category: '视频工具箱', description: '把多个视频拼接成一个', steps: ['选择多个视频', '选择输出路径', '点击开始'], tips: ['建议拼接参数一致的视频'] },
  { id: 'video-subtitle', icon: VideoCamera, title: '字幕烧录', category: '视频工具箱', description: '把 SRT 字幕压进视频画面', steps: ['选择视频和 SRT 字幕', '设置字号和底部留白', '选择输出路径，点击开始'], tips: ['烧录后字幕无法关闭'] },
  { id: 'video-mask', icon: VideoCamera, title: '添加蒙版', category: '视频工具箱', description: '在视频上下加黑边', steps: ['选择视频', '设置上下蒙版高度', '选择输出路径，点击开始'], tips: ['常用于竖屏视频适配横屏'] },
  { id: 'video-info', icon: VideoCamera, title: '视频信息', category: '视频工具箱', description: '查看分辨率、时长、码率', steps: ['选择视频', '查看信息'], tips: [] },
  // ===== 音频与语音 =====
  { id: 'audio-convert', icon: Waveform, title: '音频格式转换', category: '音频与语音工具', description: '在 MP3/WAV/FLAC 等格式间转换', steps: ['选择音频', '选择输出格式和码率', '选择输出路径，点击开始'], tips: [] },
  { id: 'audio-compress', icon: Waveform, title: '音频压缩', category: '音频与语音工具', description: '降低码率减小体积', steps: ['选择音频', '选择码率', '选择输出路径，点击开始'], tips: ['码率越低体积越小、音质越差'] },
  { id: 'audio-trim', icon: Waveform, title: '音频裁剪', category: '音频与语音工具', description: '截取音频片段', steps: ['选择音频', '填写开始时间和时长', '选择输出路径，点击开始'], tips: [] },
  { id: 'audio-merge', icon: Waveform, title: '音频拼接', category: '音频与语音工具', description: '把多段音频合成一段', steps: ['选择多个音频', '选择输出路径', '点击开始'], tips: ['按列表顺序拼接'] },
  { id: 'audio-speed', icon: Waveform, title: '变速', category: '音频与语音工具', description: '加快或放慢音频', steps: ['选择音频', '填写速度倍率', '选择是否保持音调，点击开始'], tips: ['保持音调可避免变声效果'] },
  { id: 'audio-info', icon: Waveform, title: '音频信息', category: '音频与语音工具', description: '查看时长、采样率、码率', steps: ['选择音频', '查看信息'], tips: [] },
  { id: 'audio-stt', icon: Waveform, title: '语音转文字', category: '音频与语音工具', description: '把语音识别为 SRT 字幕', steps: ['选择音频或视频文件', '选择输出 srt 路径，点击开始'], tips: ['使用内置 base 模型，中文识别开箱可用', '识别耗时与音频长度成正比'] },
  // ===== OCR =====
  { id: 'ocr-img-text', icon: Scan, title: '图片转文字', category: 'OCR 工具箱', description: '识别图片中的文字', steps: ['选择图片', '选择语言（中/英/中英）', '选择输出 txt 路径，点击开始'], tips: ['内置 RapidOCR，开箱可用'] },
  { id: 'ocr-img-word', icon: Scan, title: '图片转 Word', category: 'OCR 工具箱', description: '识别图片文字并生成 Word', steps: ['选择图片', '选择语言', '选择输出路径，点击开始'], tips: ['无 LibreOffice 时保存为 txt'] },
  { id: 'ocr-batch', icon: Scan, title: '批量 OCR', category: 'OCR 工具箱', description: '一次识别多张图片', steps: ['选择多张图片', '选择输出目录和格式', '点击开始'], tips: [] },
  { id: 'ocr-pdf', icon: Scan, title: 'PDF OCR', category: 'OCR 工具箱', description: '整本识别扫描 PDF', steps: ['选择 PDF', '选择语言和 DPI（默认 300）', '选择输出 txt 路径，点击开始'], tips: ['页数多时耗时较长', 'DPI 越高越清晰但越慢'] },
  { id: 'ocr-searchable', icon: Scan, title: '图片转可搜索 PDF', category: 'OCR 工具箱', description: '生成带文字层的可搜索 PDF', steps: ['选择图片', '选择语言', '选择输出 PDF 路径，点击开始'], tips: ['生成后可在 PDF 中搜索和复制文字'] },
  // ===== 网页 =====
  { id: 'web-text', icon: Globe, title: '文本转网页', category: '网页工具箱', description: '把纯文本排版为美观网页', steps: ['选择文本文件', '填写标题、作者', '选择主题，点击生成'], tips: ['提供 4 种主题'] },
  { id: 'web-pdf', icon: Globe, title: '网页转 PDF', category: '网页工具箱', description: '把本地网页或 HTML 转为 PDF', steps: ['选择 HTML 文件', '选择输出 PDF 路径', '点击开始'], tips: ['调用系统中已安装的 Chrome 或 Edge 渲染'] },
  { id: 'web-shot', icon: Globe, title: '网页截图', category: '网页工具箱', description: '把 HTML 渲染为 PNG 图片', steps: ['选择 HTML 文件', '可设置宽高', '选择输出图片路径，点击开始'], tips: [] },
  { id: 'web-video', icon: Globe, title: 'HTML 转视频', category: '网页工具箱', description: '录制网页动画为视频', steps: ['选择 HTML 文件', '设置时长、宽高', '可加背景音，选择输出路径'], tips: ['使用 Playwright 动态录制'] },
  { id: 'web-slides', icon: Globe, title: '幻灯片转视频', category: '网页工具箱', description: '把多页 HTML 合成为视频', steps: ['选择多个 HTML 页面', '设置每页时长和尺寸', '选择输出路径，点击开始'], tips: [] },
]

const installGuides: InstallCard[] = [
  {
    id: 'libreoffice',
    name: 'LibreOffice',
    description: '免费的办公套件，用于 Office 文件格式转换',
    icon: FileDoc,
    downloadUrl: 'https://www.libreoffice.org/download/',
    steps: [
      '访问 LibreOffice 官网下载安装包',
      '运行安装程序，按默认选项安装',
      '安装完成后重启 FileTools',
      '在 Office 与 Word 排版中测试转换功能',
    ],
    verifyCommand: 'soffice --version',
    platforms: ['Windows', 'macOS', 'Linux'],
  },
  {
    id: 'ffmpeg',
    name: 'FFmpeg',
    description: '视频处理工具，用于视频压缩和格式转换',
    icon: VideoCamera,
    downloadUrl: 'https://ffmpeg.org/download.html',
    steps: [
      '访问 FFmpeg 官网下载页面',
      'Windows 用户可选择 gyan.dev 的预编译版本',
      '下载后解压，将 bin 目录添加到系统 PATH',
      '打开命令行输入 ffmpeg -version 验证',
    ],
    verifyCommand: 'ffmpeg -version',
    platforms: ['Windows', 'macOS', 'Linux'],
  },
  {
    id: 'python',
    name: 'Python',
    description: '编程语言，用于 Word 排版等高级功能',
    icon: Terminal,
    downloadUrl: 'https://www.python.org/downloads/',
    steps: [
      '访问 Python 官网下载安装包',
      '安装时勾选「Add Python to PATH」',
      '安装完成后打开命令行',
      '输入 pip install python-docx 安装依赖库',
    ],
    verifyCommand: 'python --version',
    platforms: ['Windows', 'macOS', 'Linux'],
  },
  {
    id: 'poppler',
    name: 'Poppler Utils',
    description: 'PDF 处理工具集，用于 PDF 转图片',
    icon: FilePdf,
    downloadUrl: 'https://github.com/oschwartz10612/poppler-windows/releases',
    steps: [
      '访问 GitHub Releases 页面',
      '下载最新版本的 zip 文件',
      '解压后将 bin 目录添加到系统 PATH',
      '在命令行输入 pdftoppm -v 验证',
    ],
    verifyCommand: 'pdftoppm -v',
    platforms: ['Windows', 'Linux'],
  },
  {
    id: 'pandoc',
    name: 'Pandoc',
    description: '文档格式转换工具，用于电子书格式转换（已内置）',
    icon: BookOpen,
    downloadUrl: 'https://pandoc.org/installing.html',
    steps: [
      '应用已内置 Pandoc，开箱即用',
      '如需在系统命令行使用，可从官网下载安装',
      '安装后可在文本与文档工具中测试电子书转换',
    ],
    verifyCommand: 'pandoc --version',
    platforms: ['Windows', 'macOS', 'Linux'],
  },
  {
    id: 'rapidocr',
    name: 'RapidOCR',
    description: 'OCR 文字识别引擎（已内置），用于图片转文字、PDF OCR',
    icon: Scan,
    downloadUrl: 'https://github.com/RapidAI/RapidOCR',
    steps: [
      '应用已内置 RapidOCR 脚本与 ONNX 模型，开箱即用',
      '需依赖 Python 环境（应用已内置 Python）',
      '如需在系统 Python 中使用：pip install rapidocr-onnxruntime',
      '支持中英文、日韩等多语言识别',
    ],
    verifyCommand: 'python -c "import rapidocr_onnxruntime"',
    platforms: ['Windows', 'macOS', 'Linux'],
  },
  {
    id: 'whisper',
    name: 'Whisper (faster-whisper)',
    description: '语音识别引擎（已内置 base/small 模型），用于音频/视频转字幕',
    icon: Waveform,
    downloadUrl: 'https://github.com/SYSTRAN/faster-whisper',
    steps: [
      '应用已内置 faster-whisper 与 base/small 模型',
      '使用 large-v3 等大模型时首次会自动下载到用户缓存目录',
      '需依赖 Python 环境（应用已内置 Python）',
      '支持 GPU 加速（需 NVIDIA CUDA 环境）',
    ],
    verifyCommand: 'python -c "import faster_whisper"',
    platforms: ['Windows', 'macOS', 'Linux'],
  },
  {
    id: '7z',
    name: '7-Zip',
    description: '压缩解压工具，用于 7z/ZIP/RAR/TAR/GZip 格式',
    icon: FileZip,
    downloadUrl: 'https://7-zip.org/download.html',
    steps: [
      '访问 7-Zip 官网下载安装包',
      '运行安装程序，按默认选项安装',
      '应用已内置 7z，无需手动配置 PATH',
      '若需系统命令行使用，可将安装目录加入 PATH',
    ],
    verifyCommand: '7z --help',
    platforms: ['Windows', 'macOS', 'Linux'],
  },
]

const faqItems: FaqItem[] = [
  {
    id: 'faq-1',
    question: '文件会上传到服务器吗？',
    answer: '不会。FileTools 在本机处理文件，所有操作在电脑上完成，文件不离开设备，也不收集用户数据。',
  },
  {
    id: 'faq-2',
    question: '为什么某些功能显示「未检测到工具」？',
    answer: '部分高级功能依赖外部工具（如 LibreOffice、FFmpeg 等）。请在「外部工具安装指南」中查看如何安装这些工具。基础功能（PDF处理、图片处理、文件管理等）不需要额外安装。',
  },
  {
    id: 'faq-3',
    question: '支持哪些文件格式？',
    answer: 'PDF: 合并、拆分、压缩、旋转、水印、加密\n图片: JPG, PNG, WebP, GIF, BMP\nOffice: DOCX, XLSX, PPTX（内置 LibreOffice）\n视频: MP4, AVI, MKV, MOV, WMV, FLV, WEBM（内置 FFmpeg）\n音频: MP3, WAV, M4A, FLAC, OGG, AAC, WMA（内置 FFmpeg）\n文本: TXT, MD, JSON, HTML, CSV\n电子书: EPUB 等（内置 Pandoc）\nOCR: JPG, PNG, BMP, WEBP, TIFF, GIF（内置 RapidOCR）\n语音识别: 常见音频/视频格式（内置 faster-whisper）',
  },
  {
    id: 'faq-4',
    question: '处理大文件会不会很慢？',
    answer: '处理速度取决于文件大小和电脑配置。大部分操作（PDF处理、图片处理）使用 Rust 原生代码，速度很快。视频处理依赖 FFmpeg，时间与视频长度成正比。建议处理大文件时耐心等待。',
  },
  {
    id: 'faq-5',
    question: '处理后的文件保存在哪里？',
    answer: '每次操作时您都可以选择输出路径。建议选择一个容易找到的文件夹。处理完成后，应用会显示成功信息，您可以在指定的输出目录找到文件。',
  },
  {
    id: 'faq-6',
    question: '可以在手机上使用吗？',
    answer: '目前 FileTools 只支持桌面端（Windows、macOS、Linux）。移动端版本可能会在未来考虑。',
  },
  {
    id: 'faq-7',
    question: '软件是免费的吗？',
    answer: '是的，FileTools 免费且开源，没有付费功能限制或广告。',
  },
  {
    id: 'faq-8',
    question: '处理过程中出错了怎么办？',
    answer: '1. 检查文件是否被其他程序占用\n2. 确认有足够的磁盘空间\n3. 检查是否安装了必要的外部工具\n4. 尝试用较小的文件测试\n5. 如果问题持续，请在 GitHub 提交 Issue',
  },
]

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)

  const handleCopy = () => {
    navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <button
      onClick={handleCopy}
      className="ml-2 p-1 rounded hover:bg-slate-200 transition-colors"
      title="复制命令"
    >
      {copied ? (
        <CheckCircle size={14} className="text-green-500" />
      ) : (
        <Copy size={14} className="text-slate-400" />
      )}
    </button>
  )
}

function TutorialCardView({ card, isExpanded, onToggle }: { card: TutorialCard; isExpanded: boolean; onToggle: () => void }) {
  const Icon = card.icon

  return (
    <motion.div
      layout
      className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm hover:shadow-md transition-shadow"
    >
      <div
        onClick={onToggle}
        className="p-5 cursor-pointer flex items-start gap-4"
      >
        <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center flex-shrink-0">
          <Icon size={20} className="text-white" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <h3 className="font-semibold text-slate-800">{card.title}</h3>
            <span className="px-2 py-0.5 bg-slate-100 text-slate-500 text-xs rounded">{card.category}</span>
          </div>
          <p className="text-sm text-slate-500">{card.description}</p>
        </div>
        <div className="flex-shrink-0 mt-1">
          {isExpanded ? (
            <CaretUp size={18} className="text-slate-400" />
          ) : (
            <CaretDown size={18} className="text-slate-400" />
          )}
        </div>
      </div>

      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-5 pb-5 border-t border-slate-100 pt-4">
              <h4 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
                <BookOpen size={16} className="text-blue-500" />
                操作步骤
              </h4>
              <ol className="space-y-2 mb-4">
                {card.steps.map((step, i) => (
                  <li key={i} className="flex items-start gap-3 text-sm text-slate-600">
                    <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-600 text-xs flex items-center justify-center flex-shrink-0 mt-0.5">
                      {i + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>

              {card.tips && card.tips.length > 0 && (
                <>
                  <h4 className="text-sm font-semibold text-slate-700 mb-2 flex items-center gap-2">
                    <Info size={16} className="text-amber-500" />
                    小贴士
                  </h4>
                  <ul className="space-y-1">
                    {card.tips.map((tip, i) => (
                      <li key={i} className="text-sm text-slate-500 flex items-start gap-2">
                        <span className="text-amber-500 mt-1">•</span>
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

function InstallCardView({ card, isExpanded, onToggle }: { card: InstallCard; isExpanded: boolean; onToggle: () => void }) {
  const Icon = card.icon

  return (
    <motion.div
      layout
      className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm hover:shadow-md transition-shadow"
    >
      <div
        onClick={onToggle}
        className="p-5 cursor-pointer flex items-start gap-4"
      >
        <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-green-500 to-emerald-500 flex items-center justify-center flex-shrink-0">
          <Icon size={20} className="text-white" />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-slate-800 mb-1">{card.name}</h3>
          <p className="text-sm text-slate-500">{card.description}</p>
          <div className="flex flex-wrap gap-1 mt-2">
            {card.platforms.map((p) => (
              <span key={p} className="px-2 py-0.5 bg-green-50 text-green-600 text-xs rounded">
                {p}
              </span>
            ))}
          </div>
        </div>
        <div className="flex-shrink-0 mt-1">
          {isExpanded ? (
            <CaretUp size={18} className="text-slate-400" />
          ) : (
            <CaretDown size={18} className="text-slate-400" />
          )}
        </div>
      </div>

      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-5 pb-5 border-t border-slate-100 pt-4">
              <button
                onClick={() => open(card.downloadUrl)}
                className="inline-flex items-center gap-2 px-4 py-2 bg-green-500 text-white rounded-lg text-sm font-medium hover:bg-green-600 transition-colors mb-4"
              >
                <ArrowSquareOut size={16} />
                前往下载
              </button>

              <h4 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
                <Download size={16} className="text-green-500" />
                安装步骤
              </h4>
              <ol className="space-y-2 mb-4">
                {card.steps.map((step, i) => (
                  <li key={i} className="flex items-start gap-3 text-sm text-slate-600">
                    <span className="w-5 h-5 rounded-full bg-green-100 text-green-600 text-xs flex items-center justify-center flex-shrink-0 mt-0.5">
                      {i + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>

              <h4 className="text-sm font-semibold text-slate-700 mb-2 flex items-center gap-2">
                <Terminal size={16} className="text-slate-500" />
                验证安装
              </h4>
              <div className="bg-slate-900 rounded-lg p-3 flex items-center">
                <code className="text-green-400 text-sm font-mono">{card.verifyCommand}</code>
                <CopyButton text={card.verifyCommand} />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

function FaqCardView({ item, isExpanded, onToggle }: { item: FaqItem; isExpanded: boolean; onToggle: () => void }) {
  return (
    <motion.div
      layout
      className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm hover:shadow-md transition-shadow"
    >
      <div
        onClick={onToggle}
        className="p-5 cursor-pointer flex items-start gap-4"
      >
        <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-purple-500 to-violet-500 flex items-center justify-center flex-shrink-0">
          <Question size={20} className="text-white" />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-slate-800">{item.question}</h3>
        </div>
        <div className="flex-shrink-0 mt-1">
          {isExpanded ? (
            <CaretUp size={18} className="text-slate-400" />
          ) : (
            <CaretDown size={18} className="text-slate-400" />
          )}
        </div>
      </div>

      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-5 pb-5 border-t border-slate-100 pt-4">
              <p className="text-sm text-slate-600 whitespace-pre-line">{item.answer}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

export default function HelpDocs() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [activeCategory, setActiveCategory] = useState<Category>('tutorials')
  const [expandedId, setExpandedId] = useState<string | null>(null)

  const categories = [
    { id: 'tutorials' as Category, label: '工具使用教程', icon: BookOpen, color: 'blue' },
    { id: 'install' as Category, label: '外部工具安装', icon: Download, color: 'green' },
    { id: 'faq' as Category, label: '常见问题', icon: Question, color: 'purple' },
    { id: 'privacy' as Category, label: '隐私与安全', icon: ShieldCheck, color: 'teal' },
  ]

  const toggleExpand = (id: string) => {
    setExpandedId(expandedId === id ? null : id)
  }

  const renderContent = () => {
    switch (activeCategory) {
      case 'tutorials':
        return (
          <div className="space-y-3">
            {tutorials.map((card) => (
              <TutorialCardView
                key={card.id}
                card={card}
                isExpanded={expandedId === card.id}
                onToggle={() => toggleExpand(card.id)}
              />
            ))}
          </div>
        )
      case 'install':
        return (
          <div className="space-y-3">
            {installGuides.map((card) => (
              <InstallCardView
                key={card.id}
                card={card}
                isExpanded={expandedId === card.id}
                onToggle={() => toggleExpand(card.id)}
              />
            ))}
          </div>
        )
      case 'faq':
        return (
          <div className="space-y-3">
            {faqItems.map((item) => (
              <FaqCardView
                key={item.id}
                item={item}
                isExpanded={expandedId === item.id}
                onToggle={() => toggleExpand(item.id)}
              />
            ))}
          </div>
        )
      case 'privacy':
        return (
          <div className="space-y-4">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm"
            >
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-teal-500 to-cyan-500 flex items-center justify-center">
                  <ShieldCheck size={24} className="text-white" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-800">隐私与数据处理</h3>
                  <p className="text-sm text-slate-500">FileTools 的数据处理方式</p>
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex items-start gap-3 p-4 bg-green-50 rounded-lg">
                  <CheckCircle size={20} className="text-green-500 flex-shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-semibold text-green-800">100% 本地处理</h4>
                    <p className="text-sm text-green-700">所有文件操作在本机完成，文件不离开设备。</p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-4 bg-green-50 rounded-lg">
                  <CheckCircle size={20} className="text-green-500 flex-shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-semibold text-green-800">无数据收集</h4>
                    <p className="text-sm text-green-700">不收集使用数据、文件信息或个人资料。</p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-4 bg-green-50 rounded-lg">
                  <CheckCircle size={20} className="text-green-500 flex-shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-semibold text-green-800">无网络请求</h4>
                    <p className="text-sm text-green-700">除检查外部工具状态外，应用不主动发起网络请求。</p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-4 bg-green-50 rounded-lg">
                  <CheckCircle size={20} className="text-green-500 flex-shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-semibold text-green-800">开源透明</h4>
                    <p className="text-sm text-green-700">源代码公开，可自行审查。</p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-4 bg-amber-50 rounded-lg">
                  <WarningCircle size={20} className="text-amber-500 flex-shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-semibold text-amber-800">关于外部工具</h4>
                    <p className="text-sm text-amber-700">部分功能依赖外部工具（如 LibreOffice、FFmpeg），这些工具的行为不受本应用控制，请从官方渠道获取。</p>
                  </div>
                </div>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm"
            >
              <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
                <Globe size={20} className="text-teal-500" />
                技术原理
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                应用基于 Tauri 框架构建。文件处理逻辑用 Rust 编写并编译为本地机器码，界面用 React 渲染。
                所有文件操作通过 Tauri IPC 调用本地代码，不经过远程服务。
              </p>
            </motion.div>
          </div>
        )
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
      <header className="px-6 py-6 border-b border-slate-200 bg-white sticky top-0 z-10">
        <div className="max-w-5xl mx-auto flex items-center gap-4">
          <button
            onClick={() => navigate('/')}
            className="p-2 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <ArrowLeft size={20} className="text-slate-600" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-slate-800">帮助文档</h1>
            <p className="text-sm text-slate-500">使用教程、安装指南、常见问题</p>
          </div>
        </div>
      </header>

      <main className="px-6 py-8">
        <div className="max-w-5xl mx-auto">
          {/* 分类标签 */}
          <div className="flex flex-wrap gap-2 mb-8">
            {categories.map((cat) => {
              const Icon = cat.icon
              const isActive = activeCategory === cat.id
              return (
                <button
                  key={cat.id}
                  onClick={() => {
                    setActiveCategory(cat.id)
                    setExpandedId(null)
                  }}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-slate-800 text-white shadow-lg'
                      : 'bg-white text-slate-600 border border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <Icon size={16} />
                  {cat.label}
                </button>
              )
            })}
          </div>

          {/* 内容区域 */}
          <AnimatePresence mode="wait">
            <motion.div
              key={activeCategory}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              {renderContent()}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>
    </div>
  )
}
