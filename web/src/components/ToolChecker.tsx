import type { ElementType } from 'react'
import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
    CheckCircle,
    XCircle,
    Download,
    ArrowSquareOut,
    Wrench,
    Warning,
    FileDoc,
    VideoCamera,
    Terminal,
    Scan,
    FilePdf,
    BookOpen,
    FileZip,
    Waveform,
} from '@phosphor-icons/react'
import { invoke } from '@tauri-apps/api/core'
import { open } from '@tauri-apps/plugin-shell'

interface ToolStatus {
    bundled: boolean
    libreoffice: boolean
    ffmpeg: boolean
    python: boolean
    rapidocr: boolean
    whisper: boolean
    poppler: boolean
    calibre: boolean
    '7z': boolean
}

interface ToolCheckerProps {
    requiredTools: string[]
    onToolsReady?: () => void
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const toolInfo: Record<string, { name: string; description: string; icon: ElementType }> = {
    libreoffice: {
        name: 'LibreOffice',
        description: '用于Office文档转换（Word/Excel/PPT转PDF）',
        icon: FileDoc,
    },
    ffmpeg: {
        name: 'FFmpeg',
        description: '用于视频处理（压缩、格式转换、转GIF等）',
        icon: VideoCamera,
    },
    python: {
        name: 'Python',
        description: '用于Word文档格式化、RapidOCR、Whisper 语音识别',
        icon: Terminal,
    },
    rapidocr: {
        name: 'RapidOCR',
        description: '用于图片文字识别（OCR），基于 ONNX 运行时',
        icon: Scan,
    },
    whisper: {
        name: 'Whisper',
        description: '用于语音识别（音频/视频转字幕），基于 faster-whisper',
        icon: Waveform,
    },
    poppler: {
        name: 'Poppler',
        description: '用于PDF转图片',
        icon: FilePdf,
    },
    calibre: {
        name: 'Calibre',
        description: '用于电子书格式转换',
        icon: BookOpen,
    },
    '7z': {
        name: '7-Zip',
        description: '用于压缩解压（7z/ZIP/RAR/TAR等）',
        icon: FileZip,
    },
}

export default function ToolChecker({ requiredTools, onToolsReady }: ToolCheckerProps) {
    const [toolStatus, setToolStatus] = useState<ToolStatus | null>(null)
    const [loading, setLoading] = useState(true)
    const [showDetails, setShowDetails] = useState(false)

    useEffect(() => {
        checkTools()
    }, [])

    const checkTools = async () => {
        setLoading(true)
        try {
            const status = await invoke<ToolStatus>('check_external_tools')
            setToolStatus(status)

            // 检查所有必需的工具是否都已安装
            const allReady = requiredTools.every(tool => status[tool as keyof ToolStatus])
            if (allReady && onToolsReady) {
                onToolsReady()
            }
        } catch (e) {
            console.error('检测工具失败:', e)
        } finally {
            setLoading(false)
        }
    }

    const getDownloadUrl = (toolName: string) => {
        const urls: Record<string, string> = {
            libreoffice: 'https://www.libreoffice.org/download/download/',
            ffmpeg: 'https://ffmpeg.org/download.html',
            python: 'https://www.python.org/downloads/',
            rapidocr: 'https://github.com/RapidAI/RapidOCR',
            whisper: 'https://github.com/SYSTRAN/faster-whisper',
            poppler: 'https://github.com/oschwartz10612/poppler-windows/releases',
            calibre: 'https://calibre-ebook.com/',
            '7z': 'https://7-zip.org/download.html',
        }
        const url = urls[toolName] || ''
        if (url) {
            open(url)
        }
    }

    if (loading) {
        return (
            <div className="p-4 bg-slate-50 rounded-xl">
                <div className="flex items-center gap-2">
                    <div className="w-4 h-4 border-2 border-slate-300 border-t-blue-500 rounded-full animate-spin"></div>
                    <span className="text-sm text-slate-600">正在检测外部工具...</span>
                </div>
            </div>
        )
    }

    if (!toolStatus) {
        return null
    }

    const missingTools = requiredTools.filter(tool => !toolStatus[tool as keyof ToolStatus])
    const allReady = missingTools.length === 0

    if (allReady) {
        return (
            <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-4 bg-green-50 border border-green-200 rounded-xl"
            >
                <div className="flex items-center gap-2">
                    <CheckCircle size={20} className="text-green-500" />
                    <span className="text-sm text-green-700">
                        {toolStatus.bundled ? '所有工具已内置，无需额外安装' : '所有必需的外部工具已安装'}
                    </span>
                </div>
            </motion.div>
        )
    }

    // bundled 模式下需要重新构建才能生效的工具
    const bundledTools = ['ffmpeg', 'poppler', 'rapidocr', 'whisper']
    const needDownload = missingTools.filter(t => !bundledTools.includes(t) && t !== '7z')
    const needBundle = missingTools.filter(t => bundledTools.includes(t))
    const needInstall = missingTools.filter(t => t === '7z')

    const renderToolRow = (tool: string, action: 'bundle' | 'download') => {
        const info = toolInfo[tool]
        if (!info) return null
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const Icon: ElementType = info.icon
        return (
            <div key={tool} className="flex items-center justify-between p-3 bg-white rounded-lg border border-amber-200">
                <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center flex-shrink-0">
                        <Icon size={18} className="text-slate-600" />
                    </div>
                    <div>
                        <p className="font-medium text-slate-800">{info.name}</p>
                        <p className="text-xs text-slate-500">{info.description}</p>
                    </div>
                </div>
                {action === 'bundle' ? (
                    <span className="px-3 py-1.5 bg-slate-100 text-slate-500 text-sm rounded-lg">需重新构建</span>
                ) : (
                    <button
                        onClick={() => getDownloadUrl(tool)}
                        className="flex items-center gap-1 px-3 py-1.5 bg-blue-500 text-white text-sm rounded-lg hover:bg-blue-600 transition-colors"
                    >
                        <Download size={14} />
                        下载安装
                    </button>
                )}
            </div>
        )
    }

    return (
        <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="p-4 bg-amber-50 border border-amber-200 rounded-xl"
        >
            <div className="flex items-start gap-3">
                <Warning size={20} className="text-amber-500 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                    <h4 className="font-medium text-amber-800 mb-2">需要安装外部工具</h4>
                    <p className="text-sm text-amber-700 mb-3">
                        {needBundle.length > 0 ? '工具未内置，请运行 tools-bundle/download-tools.ps1 下载打包' : '此功能需要以下外部工具，请安装后重试：'}
                    </p>

                    <div className="space-y-2">
                        {needBundle.map(tool => renderToolRow(tool, 'bundle'))}
                        {needInstall.map(tool => renderToolRow(tool, 'download'))}
                        {needDownload.map(tool => renderToolRow(tool, 'download'))}
                    </div>

                    <button
                        onClick={() => setShowDetails(!showDetails)}
                        className="mt-3 text-sm text-amber-600 hover:text-amber-700 flex items-center gap-1"
                    >
                        <Wrench size={14} />
                        {showDetails ? '隐藏' : '查看'}所有工具状态
                    </button>

                    <AnimatePresence>
                        {showDetails && (
                            <motion.div
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: 'auto' }}
                                exit={{ opacity: 0, height: 0 }}
                                className="mt-3 overflow-hidden"
                            >
                                <div className="grid grid-cols-2 gap-2">
                                    {Object.entries(toolStatus).map(([tool, installed]) => {
                                        const info = toolInfo[tool]
                                        if (!info) return null
                                        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const Icon: ElementType = info.icon

                                        return (
                                            <div
                                                key={tool}
                                                className={`flex items-center gap-2 p-2 rounded-lg ${installed ? 'bg-green-50' : 'bg-red-50'
                                                    }`}
                                            >
                                                {installed ? (
                                                    <CheckCircle size={16} className="text-green-500" />
                                                ) : (
                                                    <XCircle size={16} className="text-red-500" />
                                                )}
                                                <Icon size={14} className="text-slate-500" />
                                                <span className="text-sm">{info.name}</span>
                                            </div>
                                        )
                                    })}
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    <button
                        onClick={checkTools}
                        className="mt-3 text-sm text-blue-600 hover:text-blue-700 flex items-center gap-1"
                    >
                        <ArrowSquareOut size={14} />
                        重新检测
                    </button>
                </div>
            </div>
        </motion.div>
    )
}
