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
      '拖拽文件列表可调整合并顺序',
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
    tips: ['支持 JPG、PNG、WebP 格式', '批量处理可一次选择多张图片', '可调节压缩质量（1-100），质量越高文件越大'],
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
    id: 'office-convert',
    icon: FileDoc,
    title: 'Office 格式转换',
    category: 'Office 与 Word 排版',
    description: '将 Word/Excel/PPT 转换为 PDF',
    steps: [
      '确保已安装 LibreOffice（如未安装会提示）',
      '打开 Office 与 Word 排版',
      '选择要转换的文件',
      '选择输出目录',
      '点击转换按钮，等待完成',
    ],
    tips: ['需要安装 LibreOffice（免费）', '支持 .docx, .xlsx, .pptx 等格式', '转换质量取决于 LibreOffice'],
  },
  {
    id: 'word-format',
    icon: TextAlignLeft,
    title: 'Word 一键排版',
    category: 'Office 与 Word 排版',
    description: '快速统一 Word 文档格式',
    steps: [
      '确保已安装 Python 和 python-docx 库',
      '打开 Office 与 Word 排版页面，点击「Word排版」标签',
      '选择要排版的 Word 文件',
      '设置字体、字号、行距、缩进等参数',
      '点击「开始处理」',
    ],
    tips: ['需要 Python 环境和 python-docx 库', '建议先备份原文档', '支持 .docx 格式'],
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
  {
    id: 'video-compress',
    icon: VideoCamera,
    title: '视频压缩',
    category: '视频工具箱',
    description: '压缩视频文件大小',
    steps: [
      '确保已安装 FFmpeg',
      '打开视频工具箱，点击「视频压缩」标签',
      '选择要压缩的视频文件',
      '选择压缩质量（高/中/低）',
      '选择输出路径，点击「开始压缩」',
    ],
    tips: ['需要安装 FFmpeg', '高质量压缩画质更好但文件更大', '压缩时间取决于视频长度和电脑性能'],
  },
  {
    id: 'markdown-convert',
    icon: FileText,
    title: 'Markdown 转 HTML',
    category: '文本与文档工具',
    description: '将 Markdown 文件转换为 HTML 网页',
    steps: [
      '打开文本与文档工具，点击「Markdown转HTML」标签',
      '选择 Markdown 文件（.md）',
      '选择输出 HTML 文件的保存位置',
      '点击「开始转换」',
    ],
    tips: ['支持标准 Markdown 语法', '转换后的 HTML 可直接在浏览器打开', '代码块、表格等都能正确转换'],
  },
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
    description: '强大的视频处理工具，用于视频压缩和格式转换',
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
    id: 'calibre',
    name: 'Calibre',
    description: '电子书管理工具，用于电子书格式转换',
    icon: BookOpen,
    downloadUrl: 'https://calibre-ebook.com/',
    steps: [
      '访问 Calibre 官网下载安装包',
      '运行安装程序，按默认选项安装',
      '安装完成后重启 FileTools',
      '在文本与文档工具中测试电子书转换',
    ],
    verifyCommand: 'ebook-convert --version',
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
    answer: '不会。FileTools 是 100% 本地处理的桌面应用，所有文件操作都在您的电脑上完成，文件不会离开您的设备。我们不收集任何用户数据。',
  },
  {
    id: 'faq-2',
    question: '为什么某些功能显示「未检测到工具」？',
    answer: '部分高级功能依赖外部工具（如 LibreOffice、FFmpeg 等）。请在「外部工具安装指南」中查看如何安装这些工具。基础功能（PDF处理、图片处理、文件管理等）不需要额外安装。',
  },
  {
    id: 'faq-3',
    question: '支持哪些文件格式？',
    answer: 'PDF: 合并、拆分、压缩、旋转、水印、加密\n图片: JPG, PNG, WebP, GIF, BMP\nOffice: DOCX, XLSX, PPTX（需 LibreOffice）\n视频: MP4, AVI, MKV, MOV, WMV, FLV, WEBM（需 FFmpeg）\n音频: MP3, WAV, M4A, FLAC, OGG, AAC, WMA（需 FFmpeg）\n文本: TXT, MD, JSON, HTML, CSV\n电子书: EPUB, MOBI, AZW3（需 Calibre）\nOCR: JPG, PNG, BMP, WEBP, TIFF, GIF（内置 RapidOCR）\n语音识别: 所有音频/视频格式（内置 faster-whisper）',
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
    answer: '是的，FileTools 完全免费且开源。没有任何隐藏费用、广告或功能限制。我们致力于提供一个纯净、高效的工具。',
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
                  <h3 className="text-lg font-bold text-slate-800">您的隐私，我们守护</h3>
                  <p className="text-sm text-slate-500">FileTools 的隐私保护承诺</p>
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex items-start gap-3 p-4 bg-green-50 rounded-lg">
                  <CheckCircle size={20} className="text-green-500 flex-shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-semibold text-green-800">100% 本地处理</h4>
                    <p className="text-sm text-green-700">所有文件操作都在您的电脑上完成，文件永远不会离开您的设备。</p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-4 bg-green-50 rounded-lg">
                  <CheckCircle size={20} className="text-green-500 flex-shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-semibold text-green-800">无数据收集</h4>
                    <p className="text-sm text-green-700">我们不收集任何使用数据、文件信息或个人资料。</p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-4 bg-green-50 rounded-lg">
                  <CheckCircle size={20} className="text-green-500 flex-shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-semibold text-green-800">无网络请求</h4>
                    <p className="text-sm text-green-700">除了检查外部工具更新外，应用不会进行任何网络请求。</p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-4 bg-green-50 rounded-lg">
                  <CheckCircle size={20} className="text-green-500 flex-shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-semibold text-green-800">开源透明</h4>
                    <p className="text-sm text-green-700">源代码完全公开，任何人都可以审查代码确认安全性。</p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-4 bg-amber-50 rounded-lg">
                  <WarningCircle size={20} className="text-amber-500 flex-shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-semibold text-amber-800">关于外部工具</h4>
                    <p className="text-sm text-amber-700">部分功能依赖外部工具（如 LibreOffice、FFmpeg），这些工具的行为不受我们控制。请从官方渠道下载。</p>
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
                FileTools 使用 Tauri 框架构建，这是一个基于 Rust 的桌面应用框架。
                所有文件处理逻辑都用 Rust 编写，编译为本地机器码执行，不依赖任何远程服务。
                前端界面使用 React 渲染，但所有的文件操作都通过 Tauri 的 IPC 机制
                直接调用本地 Rust 代码，确保数据处理完全在本地完成。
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
