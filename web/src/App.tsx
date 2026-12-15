import { BrowserRouter, Routes, Route, useNavigate, Navigate } from 'react-router-dom'
import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { motion, AnimatePresence } from 'framer-motion'
import {
    FilePdf,
    Image,
    Files,
    ArrowRight,
    Sparkle,
    FileDoc,
    Textbox,
    VideoCamera,
    FileText,
    TextAlignLeft,
    Scan,
    MusicNote,
    FileZip,
    Question,
    Globe,
    Waveform,
    Wrench,
    Gear,
    X
} from '@phosphor-icons/react'
import PdfTools from './pages/PdfTools'
import ImageTools from './pages/ImageTools'
import FileTools from './pages/FileTools'
import OfficeTools from './pages/OfficeTools'
import TextTools from './pages/TextTools'
import VideoTools from './pages/VideoTools'
import AudioTools from './pages/AudioTools'
import OCRTools from './pages/OCRTools'
import ArchiveTools from './pages/ArchiveTools'
import WebpageTools from './pages/WebpageTools'
import ErrorBoundary from './components/ErrorBoundary'
import ToolsCheck from './pages/ToolsCheck'
import HelpDocs from './pages/HelpDocs'

const tools = [
    {
        id: 'pdf',
        icon: FilePdf,
        title: 'PDF 工具箱',
        description: '合并、拆分、压缩、旋转、删除页面、图片转PDF、添加水印、PDF加密、PDF转图片、提取文字、页面合并',
        color: 'red',
        features: ['PDF合并', 'PDF拆分', 'PDF压缩', 'PDF旋转', '删除页面', '图片转PDF', '添加水印', 'PDF加密', 'PDF转图片', '提取文字', '页面合并'],
    },
    {
        id: 'image',
        icon: Image,
        title: '图片工具箱',
        description: '压缩、格式转换、调整尺寸、裁剪、旋转、灰度、翻转、亮度、对比度、边框、模糊、锐化、拼接、水印、图片信息',
        color: 'blue',
        features: ['图片压缩', '格式转换', '调整尺寸', '按比例缩放', '裁剪', '旋转', '灰度', '翻转', '亮度调整', '对比度调整', '添加边框', '模糊', '锐化', '图片拼接', '添加水印', '文字水印', '图片信息'],
    },
    {
        id: 'file',
        icon: Files,
        title: '文件与文件夹管理',
        description: '批量重命名、文件哈希校验、重复文件查找、文件分类、文件搜索、内容搜索、文件夹对比、同步、文件夹大小',
        color: 'green',
        features: ['批量重命名', 'MD5校验', 'SHA256校验', '重复文件查找', '文件分类', '文件搜索', '内容搜索', '文件夹大小', '文件夹对比', '文件夹同步'],
    },
    {
        id: 'archive',
        icon: FileZip,
        title: '压缩与解压',
        description: '7z/ZIP/RAR/TAR/GZip压缩解压、批量ZIP打包、压缩包预览、完整性校验',
        color: 'amber',
        features: ['压缩(7z/zip/tar/gzip)', '解压(全格式)', '批量ZIP打包', '浏览压缩包内容', '校验完整性'],
    },
    {
        id: 'office',
        icon: FileDoc,
        title: 'Office 与 Word 排版',
        description: 'Word转PDF、Excel转PDF、PPT转PDF、PDF转文本、PDF转Excel、图片转Excel、Word一键排版',
        color: 'purple',
        features: ['Word转PDF', 'Excel转PDF', 'PPT转PDF', 'PDF转文本', 'PDF转Excel', '图片转Excel', 'Word排版'],
    },
    {
        id: 'text',
        icon: Textbox,
        title: '文本与文档工具',
        description: 'JSON格式化、HTML格式化、Markdown生成、文本格式化、CSV处理、批量替换、编码转换、字数统计、Markdown转HTML、HTML转Markdown、电子书转换、文档合并',
        color: 'indigo',
        features: ['JSON格式化', 'HTML格式化', 'Markdown生成', 'CSV处理', '批量替换', '编码转换', '字数统计', 'Markdown转HTML', 'HTML转Markdown', '电子书转换', '文档合并'],
    },
    {
        id: 'video',
        icon: VideoCamera,
        title: '视频工具箱',
        description: '视频压缩、格式转换、转GIF、截取、提取音频、合并、字幕烧录、蒙版添加、视频信息',
        color: 'rose',
        features: ['视频压缩', '格式转换', '视频转GIF', '截取片段', '提取音频', '视频合并', '字幕烧录', '添加蒙版', '视频信息'],
    },
    {
        id: 'audio',
        icon: MusicNote,
        title: '音频与语音工具',
        description: '格式转换、压缩、裁剪、拼接、变速、音频信息、语音转文字（SRT字幕）',
        color: 'fuchsia',
        features: ['格式转换', '压缩', '裁剪', '拼接', '变速', '音频信息', '语音转文字'],
    },
    {
        id: 'ocr',
        icon: Scan,
        title: 'OCR 工具箱',
        description: '图片转文字、图片转Word、批量OCR、PDF文字提取、图片转搜索PDF',
        color: 'violet',
        features: ['图片转文字', '图片转Word', '批量OCR', 'PDF文字提取', '图片转搜索PDF'],
    },
    {
        id: 'webpage',
        icon: Globe,
        title: '网页工具箱',
        description: '文本转网页、网页转PDF/截图/视频、多页幻灯片转视频（Playwright 动态录制）',
        color: 'teal',
        features: ['文本转网页', '网页转PDF', '网页截图', 'HTML转视频', '幻灯片视频', 'HTML压缩', 'HTML美化'],
    },
]

function App() {
    const wrap = (el: ReactNode) => <ErrorBoundary>{el}</ErrorBoundary>
    return (
        <BrowserRouter>
            <div className="app">
                <Routes>
                    <Route path="/" element={wrap(<Home />)} />
                    <Route path="/pdf" element={wrap(<PdfTools />)} />
                    <Route path="/image" element={wrap(<ImageTools />)} />
                    <Route path="/file" element={wrap(<FileTools />)} />
                    <Route path="/archive" element={wrap(<ArchiveTools />)} />
                    <Route path="/office" element={wrap(<OfficeTools />)} />
                    <Route path="/text" element={wrap(<TextTools />)} />
                    <Route path="/video" element={wrap(<VideoTools />)} />
                    <Route path="/audio" element={wrap(<AudioTools />)} />
                    <Route path="/ocr" element={wrap(<OCRTools />)} />
                    <Route path="/webpage" element={wrap(<WebpageTools />)} />
                    {/* 旧路由重定向 */}
                    <Route path="/convert" element={<Navigate to="/image" replace />} />
                    <Route path="/word-format" element={<Navigate to="/office" replace />} />
                    <Route path="/doc" element={<Navigate to="/text" replace />} />
                    <Route path="/whisper" element={<Navigate to="/audio" replace />} />
                    <Route path="/tools-check" element={wrap(<ToolsCheck />)} />
                    <Route path="/help" element={wrap(<HelpDocs />)} />
                </Routes>
            </div>
        </BrowserRouter>
    )
}

function Home() {
    const navigate = useNavigate()
    const { t, i18n } = useTranslation()
    const [showSettings, setShowSettings] = useState(false)

    const changeLang = (lng: string) => {
        i18n.changeLanguage(lng)
    }

    useEffect(() => {
        if (!showSettings) return
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setShowSettings(false)
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [showSettings])

    return (
        <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
            <header className="px-6 py-8 border-b border-slate-200 bg-white">
                <div className="max-w-7xl mx-auto">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                            <img src="./logo.png" alt="FileTools" className="w-12 h-12 rounded-xl shadow-lg" />
                            <div>
                                <h1 className="text-2xl font-bold text-slate-800">{t('app.name')}</h1>
                                <p className="text-slate-500">{t('app.slogan')}</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-2">
                            <button
                                onClick={() => setShowSettings(true)}
                                className="flex items-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 rounded-lg text-slate-600 text-sm font-medium transition-colors"
                                title={t('settings.title')}
                            >
                                <Gear size={18} />
                                {t('settings.title')}
                            </button>
                            <button
                                onClick={() => navigate('/help')}
                                className="flex items-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 rounded-lg text-slate-600 text-sm font-medium transition-colors"
                            >
                                <Question size={18} />
                                {t('home.helpBtn')}
                            </button>
                        </div>
                    </div>
                </div>
            </header>

            <AnimatePresence>
                {showSettings && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
                        onClick={() => setShowSettings(false)}
                    >
                        <motion.div
                            initial={{ scale: 0.95, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.95, opacity: 0 }}
                            onClick={(e) => e.stopPropagation()}
                            role="dialog"
                            aria-modal="true"
                            aria-label={t('settings.title')}
                            className="w-full max-w-sm bg-white rounded-2xl shadow-2xl p-6"
                        >
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="text-lg font-bold text-slate-800">{t('settings.title')}</h3>
                                <button
                                    onClick={() => setShowSettings(false)}
                                    aria-label={t('settings.close')}
                                    title={t('settings.close')}
                                    className="p-1 rounded-lg hover:bg-slate-100 text-slate-500"
                                >
                                    <X size={20} />
                                </button>
                            </div>
                            <div>
                                <p className="text-sm font-medium text-slate-600 mb-2">{t('settings.language')}</p>
                                <div className="flex gap-2">
                                    <button
                                        onClick={() => changeLang('zh')}
                                        aria-pressed={i18n.language === 'zh'}
                                        className={`flex-1 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${i18n.language === 'zh' ? 'bg-blue-500 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
                                    >
                                        中文
                                    </button>
                                    <button
                                        onClick={() => changeLang('en')}
                                        aria-pressed={i18n.language === 'en'}
                                        className={`flex-1 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${i18n.language === 'en' ? 'bg-blue-500 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
                                    >
                                        English
                                    </button>
                                </div>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            <main className="px-6 py-12">
                <div className="max-w-7xl mx-auto">
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="text-center mb-12"
                    >
                        <h2 className="text-3xl font-bold text-slate-800 mb-4">{t('home.title')}</h2>
                        <p className="text-lg text-slate-500">{t('home.subtitle')}</p>
                    </motion.div>

                    <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
                        {tools.map((tool, index) => (
                            <ToolCard key={tool.id} tool={tool} onClick={() => navigate(`/${tool.id}`)} index={index} />
                        ))}
                    </div>

                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.2 }}
                        className="mt-12 p-6 bg-gradient-to-r from-blue-50 to-cyan-50 rounded-2xl border border-blue-200"
                    >
                        <div className="flex items-start gap-4">
                            <div className="w-12 h-12 bg-blue-500 rounded-xl flex items-center justify-center flex-shrink-0">
                                <Sparkle size={24} className="text-white" />
                            </div>
                            <div>
                                <h3 className="text-lg font-semibold text-slate-800 mb-2">{t('home.featureTitle')}</h3>
                                <ul className="text-sm text-slate-600 space-y-1">
                                    <li>{t('home.feature1')}</li>
                                    <li>{t('home.feature2')}</li>
                                    <li>{t('home.feature3')}</li>
                                    <li>{t('home.feature4')}</li>
                                </ul>
                            </div>
                        </div>
                    </motion.div>

                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.3 }}
                        className="mt-16 text-center"
                    >
                        <div className="flex flex-wrap justify-center gap-6 text-sm text-slate-600">
                            <span className="flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-green-500"></span>
                                {t('home.badge1')}
                            </span>
                            <span className="flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                                {t('home.badge2')}
                            </span>
                            <span className="flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-orange-500"></span>
                                {t('home.badge3')}
                            </span>
                            <span className="flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-purple-500"></span>
                                {t('home.badge4')}
                            </span>
                        </div>
                    </motion.div>
                </div>
            </main>

            <footer className="px-6 py-8 border-t border-slate-200">
                <div className="max-w-7xl mx-auto flex items-center justify-between">
                    <p className="text-sm text-slate-500">{t('home.footer')}</p>
                    <button
                        onClick={() => navigate('/tools-check')}
                        className="flex items-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 rounded-lg text-slate-600 text-sm font-medium transition-colors"
                    >
                        <Wrench size={16} />
                        {t('home.toolsCheck')}
                    </button>
                </div>
            </footer>
        </div>
    )
}

function ToolCard({ tool, onClick, index }: {
    tool: typeof tools[0]
    onClick: () => void
    index: number
}) {
    const Icon = tool.icon
    const { t } = useTranslation()
    const rawFeatures = t(`tools.${tool.id}.features`, { returnObjects: true })
    const features = Array.isArray(rawFeatures) ? (rawFeatures as string[]) : tool.features

    const colorClasses: Record<string, string> = {
        red: 'from-red-500 to-orange-500',
        blue: 'from-blue-500 to-cyan-500',
        green: 'from-green-500 to-emerald-500',
        purple: 'from-purple-500 to-violet-500',
        indigo: 'from-indigo-500 to-blue-500',
        amber: 'from-amber-500 to-yellow-500',
        rose: 'from-rose-500 to-pink-500',
        fuchsia: 'from-fuchsia-500 to-pink-500',
        teal: 'from-teal-500 to-cyan-500',
        violet: 'from-violet-500 to-fuchsia-500',
        slate: 'from-slate-500 to-slate-600',
    }

    return (
        <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 * index }}
            whileHover={{ y: -8 }}
            onClick={onClick}
            className="group relative bg-white rounded-2xl border border-slate-200 p-6 cursor-pointer shadow-sm hover:shadow-xl overflow-hidden transition-all duration-300"
        >
            <div className={`absolute top-0 left-0 right-0 h-1 bg-gradient-to-r ${colorClasses[tool.color]}`}></div>

            <div className={`inline-flex items-center justify-center w-14 h-14 rounded-xl bg-gradient-to-br ${colorClasses[tool.color]} mb-4 shadow-lg`}>
                <Icon weight="fill" size={28} className="text-white" />
            </div>

            <h3 className="text-lg font-bold text-slate-800 mb-2">{t(`tools.${tool.id}.title`, tool.title)}</h3>
            <p className="text-slate-500 text-sm mb-4">{t(`tools.${tool.id}.desc`, tool.description)}</p>

            <div className="flex flex-wrap gap-2 mb-4">
                {features.slice(0, 4).map((feature, i) => (
                    <span key={i} className="px-2 py-1 bg-slate-100 text-slate-600 text-xs rounded">
                        {feature}
                    </span>
                ))}
                {features.length > 4 && (
                    <span className="px-2 py-1 bg-slate-100 text-slate-400 text-xs rounded">
                        +{features.length - 4}
                    </span>
                )}
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-slate-100">
                <span className="text-sm font-medium text-slate-600">{t('home.useNow')}</span>
                <ArrowRight weight="bold" size={18} className="text-slate-400 group-hover:translate-x-1 transition-all" />
            </div>
        </motion.div>
    )
}

export default App
