import { useTranslation } from 'react-i18next'
import type { ElementType } from 'react'
import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { invoke } from '@tauri-apps/api/core'
import { open } from '@tauri-apps/plugin-shell'
import {
    ArrowLeft,
    CheckCircle,
    XCircle,
    Download,
    Wrench,
    FileDoc,
    VideoCamera,
    Terminal,
    Scan,
    FilePdf,
    BookOpen,
    FileZip,
    Waveform,
    Package,
    ArrowClockwise,
    Info,
} from '@phosphor-icons/react'

interface ToolStatus {
    bundled: boolean
    libreoffice: boolean
    ffmpeg: boolean
    python: boolean
    rapidocr: boolean
    whisper: boolean
    poppler: boolean
    pandoc: boolean
    '7z': boolean
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const toolIcons: Record<string, { name: string; icon: ElementType; category: 'office' | 'media' | 'ocr' | 'archive' | 'lang' }> = {
    libreoffice: { name: 'LibreOffice', icon: FileDoc, category: 'office' },
    ffmpeg: { name: 'FFmpeg', icon: VideoCamera, category: 'media' },
    poppler: { name: 'Poppler', icon: FilePdf, category: 'office' },
    pandoc: { name: 'Pandoc', icon: BookOpen, category: 'office' },
    python: { name: 'Python', icon: Terminal, category: 'lang' },
    rapidocr: { name: 'RapidOCR', icon: Scan, category: 'ocr' },
    whisper: { name: 'Whisper', icon: Waveform, category: 'ocr' },
    '7z': { name: '7-Zip', icon: FileZip, category: 'archive' },
}

export default function ToolsCheck() {
  const { t } = useTranslation()
    const navigate = useNavigate()

    const toolMeta: Record<string, { name: string; description: string; icon: ElementType; category: 'office' | 'media' | 'ocr' | 'archive' | 'lang' }> = Object.fromEntries(
        Object.entries(toolIcons).map(([key, meta]) => [key, { ...meta, description: t(`toolsCheck.tools.${key}`) }])
    )

    const categoryLabels: Record<string, string> = {
        office: t('toolsCheck.categories.office'),
        media: t('toolsCheck.categories.media'),
        ocr: t('toolsCheck.categories.ocr'),
        archive: t('toolsCheck.categories.archive'),
        lang: t('toolsCheck.categories.lang'),
    }
    const [status, setStatus] = useState<ToolStatus | null>(null)
    const [loading, setLoading] = useState(true)
    const [checking, setChecking] = useState(false)

    const checkTools = async () => {
        setChecking(true)
        try {
            const s = await invoke<ToolStatus>('check_external_tools')
            setStatus(s)
        } catch (e) {
            console.error('检测工具失败:', e)
        } finally {
            setLoading(false)
            setChecking(false)
        }
    }

    useEffect(() => {
        checkTools()
    }, [])

    const getDownloadUrl = (toolName: string) => {
        const urls: Record<string, string> = {
            libreoffice: 'https://www.libreoffice.org/download/download/',
            ffmpeg: 'https://ffmpeg.org/download.html',
            python: 'https://www.python.org/downloads/',
            rapidocr: 'https://github.com/RapidAI/RapidOCR',
            whisper: 'https://github.com/SYSTRAN/faster-whisper',
            poppler: 'https://github.com/oschwartz10612/poppler-windows/releases',
            pandoc: 'https://pandoc.org/',
            '7z': 'https://7-zip.org/download.html',
        }
        const url = urls[toolName] || ''
        if (url) {
            open(url)
        }
    }

    const toolEntries = status
        ? Object.entries(status).filter(([k]) => k !== 'bundled')
        : []
    const installedCount = toolEntries.filter(([, v]) => v).length
    const totalCount = toolEntries.length

    // 按 category 分组
    const grouped: Record<string, { key: string; installed: boolean }[]> = {}
    toolEntries.forEach(([key, installed]) => {
        const meta = toolMeta[key]
        if (!meta) return
        if (!grouped[meta.category]) grouped[meta.category] = []
        grouped[meta.category].push({ key, installed })
    })

    return (
        <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
            <header className="px-6 py-4 border-b border-slate-200 bg-white sticky top-0 z-10">
                <div className="max-w-5xl mx-auto flex items-center justify-between">
                    <button onClick={() => navigate('/')} className="flex items-center gap-2 text-slate-600 hover:text-slate-900 transition-colors">
                        <ArrowLeft size={20} />
                        <span className="font-medium">{t('common.backHome')}</span>
                    </button>
                    <h1 className="text-lg font-bold text-slate-800">{t('toolsCheck.title')}</h1>
                    <button
                        onClick={checkTools}
                        disabled={checking}
                        className="flex items-center gap-2 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-slate-600 text-sm font-medium transition-colors disabled:opacity-50"
                    >
                        <ArrowClockwise size={16} className={checking ? 'animate-spin' : ''} />
                        {t('toolsCheck.recheck')}
                    </button>
                </div>
            </header>

            <main className="px-6 py-8">
                <div className="max-w-5xl mx-auto space-y-6">
                    {loading ? (
                        <div className="p-12 bg-white rounded-2xl border border-slate-200 flex flex-col items-center gap-3">
                            <div className="w-8 h-8 border-3 border-slate-200 border-t-blue-500 rounded-full animate-spin"></div>
                            <span className="text-sm text-slate-500">{t('toolsCheck.checking')}</span>
                        </div>
                    ) : status ? (
                        <>
                            {/* 总览卡片 */}
                            <motion.div
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                className={`p-6 rounded-2xl border ${
                                    installedCount === totalCount
                                        ? 'bg-green-50 border-green-200'
                                        : 'bg-amber-50 border-amber-200'
                                }`}
                            >
                                <div className="flex items-start gap-4">
                                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${
                                        installedCount === totalCount ? 'bg-green-500' : 'bg-amber-500'
                                    }`}>
                                        {installedCount === totalCount ? (
                                            <CheckCircle size={24} className="text-white" />
                                        ) : (
                                            <Wrench size={24} className="text-white" />
                                        )}
                                    </div>
                                    <div className="flex-1">
                                        <h2 className="text-lg font-bold text-slate-800 mb-1">
                                            {installedCount === totalCount ? t('toolsCheck.allReady') : t('toolsCheck.someMissing')}
                                        </h2>
                                        <p className="text-sm text-slate-600 mb-3">
                                            {t('toolsCheck.installedLabel')} <b className="text-slate-800">{installedCount}</b> / {totalCount} {t('toolsCheck.externalToolsUnit')}
                                            {status.bundled && <span className="ml-2 text-green-600">{t('toolsCheck.bundledEnabled')}</span>}
                                        </p>
                                        {/* 进度条 */}
                                        <div className="w-full h-2 bg-white rounded-full overflow-hidden">
                                            <motion.div
                                                initial={{ width: 0 }}
                                                animate={{ width: `${(installedCount / totalCount) * 100}%` }}
                                                transition={{ duration: 0.5 }}
                                                className={`h-full ${
                                                    installedCount === totalCount ? 'bg-green-500' : 'bg-amber-500'
                                                }`}
                                            />
                                        </div>
                                    </div>
                                </div>
                            </motion.div>

                            {/* 内置工具提示 */}
                            {status.bundled && (
                                <motion.div
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    className="p-4 bg-blue-50 border border-blue-200 rounded-xl flex items-start gap-3"
                                >
                                    <Package size={20} className="text-blue-500 flex-shrink-0 mt-0.5" />
                                    <div className="text-sm text-blue-700">
                                        <b>{t('toolsCheck.bundledTitle')}</b>{t('toolsCheck.bundledDesc')}
                                    </div>
                                </motion.div>
                            )}

                            {/* 按类别分组的工具列表 */}
                            {Object.entries(grouped).map(([cat, tools]) => (
                                <motion.div
                                    key={cat}
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    className="bg-white rounded-2xl border border-slate-200 p-6"
                                >
                                    <h3 className="font-semibold text-slate-800 mb-4 flex items-center gap-2">
                                        <span className="w-1 h-5 bg-blue-500 rounded-full"></span>
                                        {categoryLabels[cat] || cat}
                                    </h3>
                                    <div className="grid md:grid-cols-2 gap-3">
                                        {tools.map(({ key, installed }) => {
                                            const meta = toolMeta[key]
                                            if (!meta) return null
                                            const Icon = meta.icon
                                            return (
                                                <div
                                                    key={key}
                                                    className={`flex items-start gap-3 p-4 rounded-xl border ${
                                                        installed
                                                            ? 'bg-green-50/50 border-green-200'
                                                            : 'bg-red-50/50 border-red-200'
                                                    }`}
                                                >
                                                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${
                                                        installed ? 'bg-green-100' : 'bg-red-100'
                                                    }`}>
                                                        <Icon size={20} className={installed ? 'text-green-600' : 'text-red-500'} />
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <div className="flex items-center gap-2 mb-1">
                                                            <p className="font-medium text-slate-800">{meta.name}</p>
                                                            {installed ? (
                                                                <span className="flex items-center gap-1 text-xs text-green-600">
                                                                    <CheckCircle size={12} /> {t('toolsCheck.ready')}
                                                                </span>
                                                            ) : (
                                                                <span className="flex items-center gap-1 text-xs text-red-500">
                                                                    <XCircle size={12} /> {t('toolsCheck.notInstalled')}
                                                                </span>
                                                            )}
                                                        </div>
                                                        <p className="text-xs text-slate-500 mb-2">{meta.description}</p>
                                                        {!installed && (
                                                            <button
                                                                onClick={() => getDownloadUrl(key)}
                                                                className="flex items-center gap-1 px-2 py-1 bg-blue-500 text-white text-xs rounded hover:bg-blue-600 transition-colors"
                                                            >
                                                                <Download size={12} />
                                                                {t('toolsCheck.downloadInstall')}
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                            )
                                        })}
                                    </div>
                                </motion.div>
                            ))}

                            {/* 说明 */}
                            <motion.div
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="p-6 bg-gradient-to-r from-teal-50 to-cyan-50 rounded-2xl border border-teal-200"
                            >
                                <h3 className="font-semibold text-slate-800 mb-2 flex items-center gap-2">
                                    <Info size={18} className="text-teal-500" />
                                    {t('toolsCheck.aboutTitle')}
                                </h3>
                                <div className="text-sm text-slate-600 space-y-1">
                                    <p>• <b>{t('toolsCheck.termBundled')}</b>{t('toolsCheck.aboutBundled')}</p>
                                    <p>• <b>{t('toolsCheck.termExternal')}</b>{t('toolsCheck.aboutExternal')}</p>
                                    <p>• <b>RapidOCR / Whisper</b>{t('toolsCheck.aboutOcr')}</p>
                                    <p>• {t('toolsCheck.aboutMethodPrefix')}<code className="bg-slate-200 px-1 rounded">soffice --version</code>{t('toolsCheck.aboutMethodSuffix')}</p>
                                </div>
                            </motion.div>
                        </>
                    ) : (
                        <div className="p-12 bg-red-50 border border-red-200 rounded-2xl text-center text-red-700">
                            {t('toolsCheck.checkFailed')}
                        </div>
                    )}
                </div>
            </main>
        </div>
    )
}
