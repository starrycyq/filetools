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

const formatOptions: Record<string, string[]> = {
    convert: ['mp3', 'wav', 'flac', 'aac', 'ogg', 'opus', 'wma'],
    compress: ['mp3'],
}

export default function AudioTools() {
  const { t } = useTranslation()
    const navigate = useNavigate()

    const tabs: { id: AudioTab; label: string; icon: ElementType }[] = [
        { id: 'convert', label: t('audioTools.tabs.convert'), icon: Swap },
        { id: 'compress', label: t('audioTools.tabs.compress'), icon: FileArchive },
        { id: 'trim', label: t('audioTools.tabs.trim'), icon: Scissors },
        { id: 'merge', label: t('audioTools.tabs.merge'), icon: ArrowsMerge },
        { id: 'speed', label: t('audioTools.tabs.speed'), icon: Speedometer },
        { id: 'info', label: t('audioTools.tabs.info'), icon: Info },
        { id: 'transcribe', label: t('audioTools.tabs.transcribe'), icon: Microphone },
    ]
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
        const filter = [{ name: isTranscribe ? t('audioTools.filterMedia') : t('audioTools.filterAudio'), extensions: isTranscribe ? ['mp3', 'wav', 'm4a', 'flac', 'ogg', 'aac', 'wma', 'mp4', 'mkv', 'avi', 'mov', 'wmv', 'flv', 'webm'] : ['mp3', 'wav', 'flac', 'aac', 'ogg', 'opus', 'wma', 'm4a', 'wv', 'aiff'] }]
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
                    if (files.length < 2) { setError(t('audioTools.errMergeMin')); setIsProcessing(false); return }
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
            setError(typeof e === 'string' ? e : (e as Error).message || t('audioTools.processFail'))
        } finally {
            setIsProcessing(false)
        }
    }

    return (
        <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
            <header className="px-6 py-4 border-b border-slate-200 bg-white flex items-center gap-4">
                <button onClick={() => navigate('/')} className="flex items-center gap-2 p-2 hover:bg-slate-100 rounded-lg transition-colors">
                    <ArrowLeft size={20} className="text-slate-600" />
                    <span className="font-medium text-slate-600">{t('common.backHome')}</span>
                </button>
                <h1 className="text-xl font-bold text-slate-800">{t('audioTools.title')}</h1>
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
                                <h3 className="text-sm font-semibold text-slate-700 mb-2">{t('audioTools.targetFormat')}</h3>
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
                                    <label className="text-xs text-slate-500 block mb-1">{t('audioTools.bitrateLabel')}</label>
                                    <input type="text" value={bitrate} onChange={e => setBitrate(e.target.value)}
                                        className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-rose-300" placeholder="192k" />
                                </div>
                                <div>
                                    <label className="text-xs text-slate-500 block mb-1">{t('audioTools.sampleRateLabel')}</label>
                                    <input type="text" value={sampleRate} onChange={e => setSampleRate(e.target.value)}
                                        className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-rose-300" placeholder="44100" />
                                </div>
                            </div>
                        </motion.div>
                    )}

                    {/* Compress params */}
                    {activeTab === 'compress' && (
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="p-4 bg-white rounded-xl border border-slate-200">
                            <label className="text-sm font-semibold text-slate-700 block mb-2">{t('audioTools.targetBitrate')}</label>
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
                                <label className="text-xs text-slate-500 block mb-1">{t('audioTools.startTimeLabel')}</label>
                                <input type="text" value={startTime} onChange={e => setStartTime(e.target.value)}
                                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-rose-300" placeholder="00:30" />
                            </div>
                            <div>
                                <label className="text-xs text-slate-500 block mb-1">{t('audioTools.durationLabel')}</label>
                                <input type="text" value={duration} onChange={e => setDuration(e.target.value)}
                                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-rose-300" placeholder="00:15" />
                            </div>
                        </motion.div>
                    )}

                    {/* Merge: show multi-select hint */}
                    {activeTab === 'merge' && (
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="p-4 bg-white rounded-xl border border-slate-200">
                            <p className="text-sm text-slate-500">{t('audioTools.mergeHint')}</p>
                        </motion.div>
                    )}

                    {/* Speed params */}
                    {activeTab === 'speed' && (
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="p-4 bg-white rounded-xl border border-slate-200 space-y-4">
                            <div>
                                <label className="text-sm font-semibold text-slate-700 block mb-2">{t('audioTools.speedLabel', { value: speed })}</label>
                                <input type="range" min="0.1" max="3" step="0.1" value={speed} onChange={e => setSpeed(Number(e.target.value))} className="w-full" />
                                <div className="flex justify-between text-xs text-slate-400 mt-1">
                                    <span>{t('audioTools.speedSlow')}</span><span>{t('audioTools.speedNormal')}</span><span>{t('audioTools.speedFast')}</span>
                                </div>
                            </div>
                            <label className="flex items-center gap-2 cursor-pointer">
                                <input type="checkbox" checked={preservePitch} onChange={e => setPreservePitch(e.target.checked)}
                                    className="w-4 h-4 accent-rose-500" />
                                <span className="text-sm text-slate-700">{t('audioTools.preservePitch')}</span>
                            </label>
                        </motion.div>
                    )}

                    {/* Info: no extra params needed */}

                    {/* File selection */}
                    <motion.div layout className="p-4 bg-white rounded-xl border border-slate-200">
                        <div className="flex items-center justify-between mb-3">
                            <h3 className="text-sm font-semibold text-slate-700">
                                {activeTab === 'merge' ? t('audioTools.selectAudioMulti') : activeTab === 'transcribe' ? t('audioTools.selectMedia') : t('audioTools.selectAudio')}
                            </h3>
                            <button onClick={() => pickFile(activeTab === 'merge')}
                                className="px-4 py-2 bg-rose-500 text-white text-sm rounded-lg hover:bg-rose-600 transition-colors">
                                {activeTab === 'merge' ? t('audioTools.selectMultiple') : t('common.selectFile')}
                            </button>
                        </div>
                        {files.length > 0 && (
                            <div className="space-y-2">
                                {files.map(f => (
                                    <div key={f.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                                        <span className="text-sm text-slate-700 truncate">{f.name}</span>
                                        {!isProcessing && (
                                            <button onClick={() => setFiles(fs => fs.filter(x => x.id !== f.id))} className="text-slate-400 hover:text-red-500 text-xs">{t('audioTools.remove')}</button>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </motion.div>

                    {/* 音频预览 */}
                    {files.length > 0 && (
                        <motion.div layout>
                            <PreviewPanel title={t('audioTools.preview')}>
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
                            <span className="flex items-center justify-center gap-2"><Spinner size={18} className="animate-spin" />{t('common.processing')}</span>
                        ) : activeTab === 'info' ? t('audioTools.getInfo') : t('common.start')}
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
