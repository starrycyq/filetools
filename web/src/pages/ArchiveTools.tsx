import { useTranslation } from 'react-i18next'
import type { ElementType } from 'react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
    ArrowLeft,
    CheckCircle,
    Spinner,
    FileZip,
    FileArrowUp,
    FileArrowDown,
    Eye,
    SealCheck,
    Warning
} from '@phosphor-icons/react'
import { invoke } from '@tauri-apps/api/core'
import { open, save } from '@tauri-apps/plugin-dialog'
import PreviewPanel from '../components/PreviewPanel'
import ArchivePreview from '../components/ArchivePreview'
import ToolChecker from '../components/ToolChecker'

type ArchiveTab = 'compress' | 'extract' | 'list' | 'test' | 'batch_zip'

export default function ArchiveTools() {
    const { t } = useTranslation()
    const navigate = useNavigate()
    const [activeTab, setActiveTab] = useState<ArchiveTab>('compress')

    const tabs: { id: ArchiveTab; label: string; icon: ElementType; desc: string }[] = [
        { id: 'compress', label: t('archiveTools.tabs.compress'), icon: FileArrowUp, desc: '7z / ZIP / TAR / GZip' },
        { id: 'extract', label: t('archiveTools.tabs.extract'), icon: FileArrowDown, desc: '7z / ZIP / RAR / TAR / GZip' },
        { id: 'list', label: t('archiveTools.tabs.list'), icon: Eye, desc: t('archiveTools.tabDescs.list') },
        { id: 'test', label: t('archiveTools.tabs.test'), icon: SealCheck, desc: t('archiveTools.tabDescs.test') },
        { id: 'batch_zip', label: t('archiveTools.tabs.batchZip'), icon: FileZip, desc: t('archiveTools.tabDescs.batchZip') },
    ]

    const [file, setFile] = useState<{ name: string; path: string } | null>(null)
    const [isProcessing, setIsProcessing] = useState(false)
    const [result, setResult] = useState<string | null>(null)
    const [error, setError] = useState<string | null>(null)

    // Compress params
    const [archiveFormat, setArchiveFormat] = useState('zip')
    const [batchFiles, setBatchFiles] = useState<string[]>([])

    const pickFile = async (multiple = false) => {
        const filter = activeTab === 'compress' || activeTab === 'batch_zip'
            ? [{ name: t('archiveTools.filterAll'), extensions: ['*'] }]
            : [{ name: t('archiveTools.filterArchive'), extensions: ['7z', 'zip', 'rar', 'tar', 'gz', 'bz2', 'xz'] }]
        const result = await open({ multiple, filters: filter })
        if (result) {
            if (activeTab === 'batch_zip' && multiple) {
                setBatchFiles(Array.isArray(result) ? result : [result])
            } else {
                const paths = Array.isArray(result) ? result : [result]
                const p = paths[0]
                setFile({ name: p.split(/[/\\]/).pop() || '', path: p })
            }
            setResult(null); setError(null)
        }
    }

    const pickDir = async () => {
        const result = await open({ directory: true, title: t('archiveTools.outDirTitle') })
        return result as string | null
    }

    const pickSave = async (ext: string) => {
        const name = file?.name.replace(/\.[^.]+$/, `.${ext}`) || `archive.${ext}`
        return await save({ defaultPath: name, filters: [{ name: `*.${ext}`, extensions: [ext] }] })
    }

    const process = async () => {
        if (!file) return
        setIsProcessing(true); setResult(null); setError(null)

        try {
            let res = ''
            switch (activeTab) {
                case 'compress': {
                    const out = await pickSave(archiveFormat)
                    if (!out) { setIsProcessing(false); return }
                    res = await invoke<string>('compress_file', { inputPath: file.path, outputPath: out, format: archiveFormat })
                    break
                }
                case 'extract': {
                    const outDir = await pickDir()
                    if (!outDir) { setIsProcessing(false); return }
                    res = await invoke<string>('extract_archive', { inputPath: file.path, outputDir: outDir })
                    break
                }
                case 'list': {
                    res = await invoke<string>('list_archive', { archivePath: file.path })
                    break
                }
                case 'test': {
                    res = await invoke<string>('test_archive', { inputPath: file.path })
                    break
                }
                case 'batch_zip': {
                    if (batchFiles.length === 0) { setIsProcessing(false); return }
                    const out = await save({ defaultPath: 'archive.zip', filters: [{ name: '*.zip', extensions: ['zip'] }] })
                    if (!out) { setIsProcessing(false); return }
                    res = await invoke<string>('batch_compress_zip', { files: batchFiles, outputPath: out })
                    break
                }
            }
            setResult(res)
        } catch (e: unknown) {
            setError(typeof e === 'string' ? e : (e as Error).message || t('archiveTools.opFailed'))
        } finally {
            setIsProcessing(false)
        }
    }

    const TabIcon = tabs.find(t => t.id === activeTab)?.icon || FileZip

    return (
        <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
            <header className="px-6 py-4 border-b border-slate-200 bg-white flex items-center gap-4">
                <button onClick={() => navigate('/')} className="flex items-center gap-2 p-2 hover:bg-slate-100 rounded-lg transition-colors">
                    <ArrowLeft size={20} className="text-slate-600" />
                    <span className="font-medium text-slate-600">{t('common.backHome')}</span>
                </button>
                    <h1 className="text-xl font-bold text-slate-800">{t('archiveTools.title')}</h1>
                <span className="flex items-center gap-1 px-2 py-0.5 bg-orange-100 text-orange-700 text-xs rounded-full font-medium">
                    <FileZip size={12} /> 7-Zip
                </span>
            </header>

            <div className="max-w-4xl mx-auto p-6 space-y-6">
                {/* 工具检查 */}
                <ToolChecker requiredTools={['7z']} />

                {/* Tabs */}
                <div className="flex flex-wrap gap-2">
                    {tabs.map(tab => {
                        const Icon = tab.icon; const isActive = activeTab === tab.id
                        return (
                            <button key={tab.id} onClick={() => { setActiveTab(tab.id); setFile(null); setBatchFiles([]); setResult(null); setError(null) }}
                                className={`flex flex-col items-start gap-0.5 px-4 py-2.5 rounded-xl text-sm font-medium transition-all ${isActive
                                    ? 'bg-orange-500 text-white shadow-lg shadow-orange-200'
                                    : 'bg-white text-slate-600 border border-slate-200 hover:border-orange-300'
                                    }`}
                            >
                                <span className="flex items-center gap-1.5"><Icon size={16} weight={isActive ? 'fill' : 'regular'} />{tab.label}</span>
                                <span className="text-[10px] opacity-75">{tab.desc}</span>
                            </button>
                        )
                    })}
                </div>

                {/* Compress format selector */}
                {activeTab === 'compress' && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="p-4 bg-white rounded-xl border border-slate-200">
                        <h3 className="text-sm font-semibold text-slate-700 mb-3">{t('archiveTools.compressFormat')}</h3>
                        <div className="flex flex-wrap gap-2">
                            {['zip', '7z', 'tar', 'gzip'].map(f => (
                                <button key={f} onClick={() => setArchiveFormat(f)}
                                    className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${archiveFormat === f ? 'bg-orange-500 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                        }`}>{f.toUpperCase()}</button>
                            ))}
                        </div>
                    </motion.div>
                )}

                {/* File selection */}
                <motion.div layout className="p-4 bg-white rounded-xl border border-slate-200">
                    <div className="flex items-center justify-between mb-3">
                        <h3 className="text-sm font-semibold text-slate-700">
                            {activeTab === 'compress' ? t('archiveTools.selectFileOrDir') : t('archiveTools.selectArchive')}
                        </h3>
                        <button onClick={() => pickFile(activeTab === 'batch_zip')} className="px-4 py-2 bg-orange-500 text-white text-sm rounded-lg hover:bg-orange-600 transition-colors">
                            {t('archiveTools.selectFile')}
                        </button>
                    </div>
                    {batchFiles.length > 0 && activeTab === 'batch_zip' && (
                        <div className="space-y-2">
                            {batchFiles.map((f, i) => (
                                <div key={i} className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg">
                                    <FileZip size={16} className="text-slate-400" />
                                    <span className="flex-1 text-sm text-slate-700 truncate">{f.split(/[/\\]/).pop()}</span>
                                    {!isProcessing && (
                                        <button onClick={() => setBatchFiles(batchFiles.filter((_, idx) => idx !== i))} className="text-xs text-slate-400 hover:text-red-500">{t('archiveTools.remove')}</button>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                    {file && activeTab !== 'batch_zip' && (
                        <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg">
                            <FileZip size={20} className="text-slate-500" />
                            <span className="flex-1 text-sm text-slate-700 truncate">{file.name}</span>
                            {!isProcessing && (
                                <button onClick={() => setFile(null)} className="text-xs text-slate-400 hover:text-red-500">{t('archiveTools.remove')}</button>
                            )}
                        </div>
                    )}
                </motion.div>

                {/* 预览 */}
                {file && activeTab !== 'compress' && (
                    <motion.div layout>
                        <PreviewPanel title={t('archiveTools.preview')}>
                            <ArchivePreview filePath={file.path} fileName={file.name} />
                        </PreviewPanel>
                    </motion.div>
                )}

                {/* Process */}
                <motion.div layout>
                    <button onClick={process} disabled={(activeTab === 'batch_zip' ? batchFiles.length === 0 : !file) || isProcessing}
                        className={`w-full py-3 rounded-xl text-sm font-semibold transition-all ${(activeTab === 'batch_zip' ? batchFiles.length === 0 : !file) || isProcessing
                            ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                            : 'bg-orange-500 text-white hover:bg-orange-600 shadow-lg shadow-orange-200'
                            }`}>
                        {isProcessing ? (
                            <span className="flex items-center justify-center gap-2"><Spinner size={18} className="animate-spin" />{t('common.processing')}</span>
                        ) : activeTab === 'compress' ? t('archiveTools.startCompress') : activeTab === 'extract' ? t('archiveTools.startExtract') : activeTab === 'list' ? t('archiveTools.browse') : activeTab === 'test' ? t('archiveTools.startTest') : t('archiveTools.packZip')}
                    </button>
                </motion.div>

                {/* Result */}
                {result && (
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                        className="p-4 bg-green-50 border border-green-200 rounded-xl">
                        <div className="flex items-start gap-3">
                            <CheckCircle size={20} className="text-green-500 flex-shrink-0 mt-0.5" />
                            <pre className="text-sm text-green-700 whitespace-pre-wrap font-mono text-xs leading-relaxed">{result}</pre>
                        </div>
                    </motion.div>
                )}
                {error && (
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                        className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600">{error}</motion.div>
                )}
            </div>
        </div>
    )
}
