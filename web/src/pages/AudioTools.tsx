import { useTranslation } from 'react-i18next'
import type { ElementType } from 'react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
    ArrowLeft,
    CheckCircle,
    Spinner,
    Swap,
    FileArchive,
    Scissors,
    ArrowsMerge,
    Microphone,
    Speedometer,
    Info,
    MusicNote,
} from '@phosphor-icons/react'
import { invoke } from '@tauri-apps/api/core'
import { open, save } from '@tauri-apps/plugin-dialog'
import PreviewPanel from '../components/PreviewPanel'
import MediaPreview from '../components/MediaPreview'

type AudioTab =
    | 'convert' | 'compress' | 'trim' | 'merge'
    | 'speed' | 'info' | 'transcribe'

const tabs: { id: AudioTab; label: string; icon: ElementType }[] = [
    { id: 'convert', label: '格式转换', icon: Swap },
    { id: 'compress', label: '压缩', icon: FileArchive },
    { id: 'trim', label: '裁剪', icon: Scissors },
    { id: 'merge', label: '拼接', icon: ArrowsMerge },
    { id: 'speed', label: '变速', icon: Speedometer },
    { id: 'info', label: '音频信息', icon: Info },
    { id: 'transcribe', label: '语音转文字', icon: Microphone },
]

const formatOptions: Record<string, string[]> = {
    convert: ['mp3', 'wav', 'flac', 'aac', 'ogg', 'opus', 'wma'],
    compress: ['mp3'],
}

export default function AudioTools() {
  const { t } = useTranslation()
    const navigate = useNavigate()
    const [activeTab, setActiveTab] = useState<AudioTab>('convert')
    const [files, setFiles] = useState<{ id: string; name: string; path: string }[]>([])
    const [isProcessing, setIsProcessing] = useState(false)
    const [result, setResult] = useState<string | null>(null)
    const [error, setError] = useState<string | null>(null)

    // Convert params
    const [targetFormat, setTargetFormat] = useState('mp3')
    const [bitrate, setBitrate] = useState('192k')
    const [sampleRate, setSampleRate] = useState('')

    // Trim params
    const [startTime, setStartTime] = useState('')
    const [duration, setDuration] = useState('')

    // Speed params
    const [speed, setSpeed] = useState(1.5)
    const [preservePitch, setPreservePitch] = useState(true)

    // Transcribe params
    const [modelSize, setModelSize] = useState('base')
    const [language, setLanguage] = useState('zh')


    const pickFile = async (multiple = false) => {
        const isTranscribe = activeTab === 'transcribe'
        const filter = [{ name: isTranscribe ? '媒体文件' : '音频文件', extensions: isTranscribe ? ['mp3', 'wav', 'm4a', 'flac', 'ogg', 'aac', 'wma', 'mp4', 'mkv', 'avi', 'mov', 'wmv', 'flv', 'webm'] : ['mp3', 'wav', 'flac', 'aac', 'ogg', 'opus', 'wma', 'm4a', 'wv', 'aiff'] }]
        const result = await open({ multiple, filters: filter })
        if (result) {
            const paths = Array.isArray(result) ? result : [result]
            setFiles(paths.map((p, i) => ({ id: String(i), name: p.split(/[/\\]/).pop() || '', path: p })))
        }
    }

    const pickSave = async (ext: string) => {
        const name = files[0]?.name.replace(/\.[^.]+$/, `.${ext}`) || `output.${ext}`
        return await save({ defaultPath: name, filters: [{ name: `*.${ext}`, extensions: [ext] }] })
    }

    const process = async () => {
        if (files.length === 0) return
        setIsProcessing(true); setResult(null); setError(null)

        try {
            let res = ''
            switch (activeTab) {
                case 'convert': {
                    const out = await pickSave(targetFormat)
                    if (!out) { setIsProcessing(false); return }
                    res = await invoke<string>('convert_audio_format', {
                        inputPath: files[0].path, outputPath: out, bitrate, sampleRate,
                    })
                    break
                }
                case 'compress': {
                    const out = await pickSave('mp3')
                    if (!out) { setIsProcessing(false); return }
                    res = await invoke<string>('compress_audio', {
                        inputPath: files[0].path, outputPath: out, bitrate,
                    })
                    break
                }
                case 'trim': {
                    const out = await pickSave(files[0].name.split('.').pop() || 'mp3')
                    if (!out) { setIsProcessing(false); return }
                    res = await invoke<string>('trim_audio', {
                        inputPath: files[0].path, outputPath: out, start: startTime, duration,
                    })
                    break
                }
                case 'merge': {
                    if (files.length < 2) { throw new Error('请至少选择2个音频文件') }
                    const out = await pickSave(files[0].name.split('.').pop() || 'mp3')
                    if (!out) { setIsProcessing(false); return }
                    res = await invoke<string>('merge_audio', {
                        inputPaths: files.map(f => f.path), outputPath: out,
                    })
                    break
                }
                case 'speed': {
                    const out = await pickSave(files[0].name.split('.').pop() || 'mp3')
                    if (!out) { setIsProcessing(false); return }
                    res = await invoke<string>('change_audio_speed', {
                        inputPath: files[0].path, outputPath: out, speed, preservePitch,
                    })
                    break
                }
                case 'info': {
                    res = await invoke<string>('get_audio_info', { inputPath: files[0].path })
                    break
                }
                case 'transcribe': {
                    const out = await pickSave('srt')
                    if (!out) { setIsProcessing(false); return }
                    res = await invoke<string>('transcribe', {
                        inputPath: files[0].path, outputPath: out, modelSize, language,
                    })
                    break
                }
            }
            setResult(res)
        } catch (e: unknown) {
            setError(typeof e === 'string' ? e : (e as Error).message || '处理失败')
        } finally {
            setIsProcessing(false)
        }
    }

    return (
        <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
            <header className="px-6 py-4 border-b border-slate-200 bg-white flex items-center gap-4">
                <button onClick={() => navigate('/')} className="flex items-center gap-2 p-2 hover:bg-slate-100 rounded-lg transition-colors">
                    <ArrowLeft size={20} className="text-slate-600" />
                    <span className="font-medium text-slate-600">返回首页</span>
                </button>
                <h1 className="text-xl font-bold text-slate-800">音频与语音工具</h1>
                <span className="flex items-center gap-1 px-2 py-0.5 bg-rose-100 text-rose-700 text-xs rounded-full font-medium">
                    <MusicNote size={12} /> FFmpeg
                </span>
            </header>

            <div className="max-w-4xl mx-auto p-6">
                <div className="flex flex-wrap gap-2 mb-6">
                    {tabs.map(tab => {
                        const Icon = tab.icon
                        const isActive = activeTab === tab.id
                        return (
                            <button key={tab.id} onClick={() => { setActiveTab(tab.id); setFiles([]); setResult(null); setError(null) }}
                                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${isActive
                                        ? 'bg-rose-500 text-white shadow-lg shadow-rose-200'
                                        : 'bg-white text-slate-600 border border-slate-200 hover:border-rose-300'
                                    }`}
                            >
                                <Icon size={16} weight={isActive ? 'fill' : 'regular'} />
                                {tab.label}
                            </button>
                        )
                    })}
                </div>

                <div className="space-y-6">
                    {/* Convert params */}
                    {activeTab === 'convert' && (
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="p-4 bg-white rounded-xl border border-slate-200 space-y-4">
                            <div>
                                <h3 className="text-sm font-semibold text-slate-700 mb-2">目标格式</h3>
                                <div className="flex flex-wrap gap-2">
                                    {formatOptions.convert.map(f => (
                                        <button key={f} onClick={() => setTargetFormat(f)}
                                            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${targetFormat === f ? 'bg-rose-500 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                                }`}>{f.toUpperCase()}</button>
                                    ))}
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="text-xs text-slate-500 block mb-1">比特率（留空自动）</label>
                                    <input type="text" value={bitrate} onChange={e => setBitrate(e.target.value)}
                                        className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-rose-300" placeholder="192k" />
                                </div>
                                <div>
                                    <label className="text-xs text-slate-500 block mb-1">采样率 Hz（留空自动）</label>
                                    <input type="text" value={sampleRate} onChange={e => setSampleRate(e.target.value)}
                                        className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-rose-300" placeholder="44100" />
                                </div>
                            </div>
                        </motion.div>
                    )}

                    {/* Compress params */}
                    {activeTab === 'compress' && (
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="p-4 bg-white rounded-xl border border-slate-200">
                            <label className="text-sm font-semibold text-slate-700 block mb-2">目标比特率</label>
                            <div className="flex flex-wrap gap-2">
                                {['128k', '192k', '256k', '320k'].map(rate => (
                                    <button key={rate} onClick={() => setBitrate(rate)}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${bitrate === rate ? 'bg-rose-500 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                            }`}>{rate}</button>
                                ))}
                            </div>
                        </motion.div>
                    )}

                    {/* Trim params */}
                    {activeTab === 'trim' && (
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="p-4 bg-white rounded-xl border border-slate-200 grid grid-cols-2 gap-4">
                            <div>
                                <label className="text-xs text-slate-500 block mb-1">开始时间（留空=开头）</label>
                                <input type="text" value={startTime} onChange={e => setStartTime(e.target.value)}
                                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-rose-300" placeholder="00:30" />
                            </div>
                            <div>
                                <label className="text-xs text-slate-500 block mb-1">持续时长（留空=到末尾）</label>
                                <input type="text" value={duration} onChange={e => setDuration(e.target.value)}
                                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-rose-300" placeholder="00:15" />
                            </div>
                        </motion.div>
                    )}

                    {/* Merge: show multi-select hint */}
                    {activeTab === 'merge' && (
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="p-4 bg-white rounded-xl border border-slate-200">
                            <p className="text-sm text-slate-500">请选择多个音频文件（至少2个），将按顺序拼接</p>
                        </motion.div>
                    )}

                    {/* Speed params */}
                    {activeTab === 'speed' && (
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="p-4 bg-white rounded-xl border border-slate-200 space-y-4">
                            <div>
                                <label className="text-sm font-semibold text-slate-700 block mb-2">速度: {speed}x</label>
                                <input type="range" min="0.1" max="3" step="0.1" value={speed} onChange={e => setSpeed(Number(e.target.value))} className="w-full" />
                                <div className="flex justify-between text-xs text-slate-400 mt-1">
                                    <span>0.1x 慢速</span><span>1x 正常</span><span>3x 快速</span>
                                </div>
                            </div>
                            <label className="flex items-center gap-2 cursor-pointer">
                                <input type="checkbox" checked={preservePitch} onChange={e => setPreservePitch(e.target.checked)}
                                    className="w-4 h-4 accent-rose-500" />
                                <span className="text-sm text-slate-700">保持音调不变</span>
                            </label>
                        </motion.div>
                    )}

                    {/* Info: no extra params needed */}

                    {/* File selection */}
                    <motion.div layout className="p-4 bg-white rounded-xl border border-slate-200">
                        <div className="flex items-center justify-between mb-3">
                            <h3 className="text-sm font-semibold text-slate-700">
                                {activeTab === 'merge' ? '选择音频文件（多选）' : activeTab === 'transcribe' ? '选择音频或视频文件' : '选择音频文件'}
                            </h3>
                            <button onClick={() => pickFile(activeTab === 'merge')}
                                className="px-4 py-2 bg-rose-500 text-white text-sm rounded-lg hover:bg-rose-600 transition-colors">
                                {activeTab === 'merge' ? '选择多个文件' : '选择文件'}
                            </button>
                        </div>
                        {files.length > 0 && (
                            <div className="space-y-2">
                                {files.map(f => (
                                    <div key={f.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                                        <span className="text-sm text-slate-700 truncate">{f.name}</span>
                                        {!isProcessing && (
                                            <button onClick={() => setFiles(fs => fs.filter(x => x.id !== f.id))} className="text-slate-400 hover:text-red-500 text-xs">移除</button>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </motion.div>

                    {/* 音频预览 */}
                    {files.length > 0 && (
                        <motion.div layout>
                            <PreviewPanel title="音频预览">
                                <MediaPreview filePath={files[0].path} fileName={files[0].name} type="audio" />
                            </PreviewPanel>
                        </motion.div>
                    )}

                    {/* Process */}
                    <button onClick={process} disabled={files.length === 0 || isProcessing}
                        className={`w-full py-3 rounded-xl text-sm font-semibold transition-all ${files.length === 0 || isProcessing
                                ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                                : 'bg-rose-500 text-white hover:bg-rose-600 shadow-lg shadow-rose-200'
                            }`}>
                        {isProcessing ? (
                            <span className="flex items-center justify-center gap-2"><Spinner size={18} className="animate-spin" />处理中...</span>
                        ) : activeTab === 'info' ? '获取音频信息' : '开始处理'}
                    </button>

                    {/* Result */}
                    {result && (
                        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                            className="p-4 bg-green-50 border border-green-200 rounded-xl flex items-start gap-3">
                            <CheckCircle size={20} className="text-green-500 flex-shrink-0 mt-0.5" />
                            <pre className="text-sm text-green-700 whitespace-pre-wrap">{result}</pre>
                        </motion.div>
                    )}
                    {error && (
                        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                            className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600">{error}</motion.div>
                    )}
                </div>
            </div>
        </div>
    )
}
