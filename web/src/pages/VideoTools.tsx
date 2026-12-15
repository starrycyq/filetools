import { useTranslation } from 'react-i18next'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
    ArrowLeft,
    VideoCamera,
    FilmStrip,
    Gif,
    Scissors,
    MusicNote,
    GitMerge,
    Info,
    CheckCircle,
    Spinner,
    Subtitles,
    Square
} from '@phosphor-icons/react'
import { invoke } from '@tauri-apps/api/core'
import { open, save } from '@tauri-apps/plugin-dialog'
import ToolChecker from '../components/ToolChecker'
import PreviewPanel from '../components/PreviewPanel'
import MediaPreview from '../components/MediaPreview'

type ToolType = 'compress' | 'convert' | 'gif' | 'segment' | 'audio' | 'merge' | 'videoinfo' | 'burn_subtitle' | 'add_mask'

export default function VideoTools() {
  const { t } = useTranslation()
    const navigate = useNavigate()
    const [activeTool, setActiveTool] = useState<ToolType>('compress')
    const [inputFile, setInputFile] = useState<string | null>(null)
    const [outputFile, setOutputFile] = useState<string | null>(null)
    const [processing, setProcessing] = useState(false)
    const [result, setResult] = useState<string | null>(null)

    // 压缩参数
    const [quality, setQuality] = useState('medium')

    // 格式转换参数
    const [format, setFormat] = useState('mp4')

    // GIF参数
    const [fps, setFps] = useState(10)
    const [width, setWidth] = useState(480)

    // 截取参数
    const [startTime, setStartTime] = useState('00:00:00')
    const [endTime, setEndTime] = useState('00:00:10')

    // 字幕烧录参数
    const [subtitleFile, setSubtitleFile] = useState<string | null>(null)
    const [fontSize, setFontSize] = useState(44)
    const [bottomMask, setBottomMask] = useState(200)

    // 蒙版参数
    const [topMask, setTopMask] = useState(100)

    const [videoInfo, setVideoInfo] = useState<string | null>(null)

    const tools = [
        { id: 'compress' as ToolType, icon: VideoCamera, label: t('videoTools.tabs.compress'), color: 'rose' },
        { id: 'convert' as ToolType, icon: FilmStrip, label: t('videoTools.tabs.convert'), color: 'blue' },
        { id: 'gif' as ToolType, icon: Gif, label: t('videoTools.tabs.gif'), color: 'purple' },
        { id: 'segment' as ToolType, icon: Scissors, label: t('videoTools.tabs.segment'), color: 'orange' },
        { id: 'audio' as ToolType, icon: MusicNote, label: t('videoTools.tabs.audio'), color: 'green' },
        { id: 'merge' as ToolType, icon: GitMerge, label: t('videoTools.tabs.merge'), color: 'cyan' },
        { id: 'burn_subtitle' as ToolType, icon: Subtitles, label: t('videoTools.tabs.burnSubtitle'), color: 'amber' },
        { id: 'add_mask' as ToolType, icon: Square, label: t('videoTools.tabs.addMask'), color: 'slate' },
        { id: 'videoinfo' as ToolType, icon: Info, label: t('videoTools.tabs.videoinfo'), color: 'indigo' },
    ]

    const selectInputFile = async () => {
        try {
            const selected = await open({
                filters: [{
                    name: t('videoTools.filterVideo'),
                    extensions: ['mp4', 'avi', 'mov', 'mkv', 'wmv', 'flv', 'webm']
                }]
            })
            if (selected) {
                setInputFile(selected as string)
                setResult(null)
            }
        } catch (e) {
            console.error('选择文件失败:', e)
        }
    }

    const selectOutputFile = async () => {
        try {
            const extensions: Record<string, string[]> = {
                compress: ['mp4'],
                convert: [format],
                gif: ['gif'],
                segment: ['mp4'],
                audio: ['mp3', 'wav', 'aac'],
                merge: ['mp4'],
                burn_subtitle: ['mp4'],
                add_mask: ['mp4'],
            }

            if (!extensions[activeTool]) return

            const selected = await save({
                filters: [{
                    name: t('videoTools.filterOutput'),
                    extensions: extensions[activeTool]
                }]
            })
            if (selected) {
                setOutputFile(selected as string)
            }
        } catch (e) {
            console.error('选择输出文件失败:', e)
        }
    }

    const selectSubtitleFile = async () => {
        try {
            const selected = await open({
                filters: [{
                    name: t('videoTools.filterSubtitle'),
                    extensions: ['srt']
                }]
            })
            if (selected) {
                setSubtitleFile(selected as string)
            }
        } catch (e) {
            console.error('选择字幕文件失败:', e)
        }
    }

    const [inputFiles, setInputFiles] = useState<string[]>([])

    const selectMultipleInputFiles = async () => {
        try {
            const selected = await open({
                multiple: true,
                filters: [{
                    name: t('videoTools.filterVideo'),
                    extensions: ['mp4', 'avi', 'mov', 'mkv', 'wmv', 'flv', 'webm']
                }]
            })
            if (selected) {
                const files = selected as string[]
                setInputFiles(files)
                setInputFile(files[0])
                setResult(null)
            }
        } catch (e) {
            console.error('选择文件失败:', e)
        }
    }

    const processVideo = async () => {
        if (activeTool === 'videoinfo') {
            if (!inputFile) {
                setResult(t('videoTools.errNoVideo'))
                return
            }
            setProcessing(true)
            setResult(null)
            try {
                const info = await invoke<string>('get_video_info', { inputPath: inputFile })
                setVideoInfo(info)
                setResult(info)
            } catch (e: unknown) {
                setResult(t('videoTools.processFail', { msg: e }))
            } finally {
                setProcessing(false)
            }
            return
        }

        if (activeTool === 'merge') {
            if (inputFiles.length < 2 || !outputFile) {
                setResult(t('videoTools.errMergeMin'))
                return
            }
            setProcessing(true)
            setResult(null)
            try {
                const response = await invoke<string>('merge_videos', {
                    inputPaths: inputFiles,
                    outputPath: outputFile
                })
                setResult(response)
            } catch (e: unknown) {
                setResult(t('videoTools.processFail', { msg: e }))
            } finally {
                setProcessing(false)
            }
            return
        }

        if (!inputFile || !outputFile) {
            setResult(t('videoTools.errNoInputOutput'))
            return
        }

        setProcessing(true)
        setResult(null)

        try {
            let response: string

            switch (activeTool) {
                case 'compress':
                    response = await invoke<string>('compress_video', {
                        inputPath: inputFile,
                        outputPath: outputFile,
                        quality
                    })
                    break

                case 'convert':
                    response = await invoke<string>('convert_video_format', {
                        inputPath: inputFile,
                        outputPath: outputFile,
                        format
                    })
                    break

                case 'gif':
                    response = await invoke<string>('video_to_gif', {
                        inputPath: inputFile,
                        outputPath: outputFile,
                        fps,
                        width
                    })
                    break

                case 'segment':
                    response = await invoke<string>('extract_video_segment', {
                        inputPath: inputFile,
                        outputPath: outputFile,
                        start: startTime,
                        end: endTime
                    })
                    break

                case 'audio':
                    response = await invoke<string>('extract_audio', {
                        inputPath: inputFile,
                        outputPath: outputFile
                    })
                    break

                case 'burn_subtitle': {
                    if (!subtitleFile) {
                        setResult(t('videoTools.errNoSubtitle'))
                        return
                    }
                    response = await invoke<string>('burn_subtitle', {
                        inputPath: inputFile,
                        subtitlePath: subtitleFile,
                        outputPath: outputFile,
                        fontSize,
                        bottomMask
                    })
                    break
                }

                case 'add_mask':
                    response = await invoke<string>('add_mask', {
                        inputPath: inputFile,
                        outputPath: outputFile,
                        topMask,
                        bottomMask
                    })
                    break

                default:
                    throw new Error(t('videoTools.errUnknown'))
            }

            setResult(response)
        } catch (e: unknown) {
            setResult(t('videoTools.processFail', { msg: e }))
        } finally {
            setProcessing(false)
        }
    }

    return (
        <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
            <header className="px-6 py-4 border-b border-slate-200 bg-white sticky top-0 z-10">
                <div className="max-w-6xl mx-auto flex items-center justify-between">
                    <button
                        onClick={() => navigate('/')}
                        className="flex items-center gap-2 text-slate-600 hover:text-slate-900 transition-colors"
                    >
                        <ArrowLeft size={20} />
                        <span className="font-medium">{t('common.backHome')}</span>
                    </button>
                    <h1 className="text-lg font-bold text-slate-800">{t('videoTools.title')}</h1>
                    <div className="w-16"></div>
                </div>
            </header>

            <main className="px-6 py-8">
                <div className="max-w-6xl mx-auto">
                    {/* 工具检测提示 */}
                    <div className="mb-6">
                        <ToolChecker
                            requiredTools={['ffmpeg']}
                            onToolsReady={() => {}}
                        />
                    </div>

                    {/* 工具选择 */}
                    <div className="flex flex-wrap gap-3 mb-8">
                        {tools.map((tool) => {
                            const Icon = tool.icon
                            return (
                                <button
                                    key={tool.id}
                                    onClick={() => setActiveTool(tool.id)}
                                    className={`flex items-center gap-2 px-4 py-2 rounded-lg border-2 transition-all ${activeTool === tool.id
                                        ? 'border-rose-500 bg-rose-50 text-rose-700'
                                        : 'border-slate-200 hover:border-slate-300 text-slate-600'
                                        }`}
                                >
                                    <Icon size={20} />
                                    <span className="font-medium">{tool.label}</span>
                                </button>
                            )
                        })}
                    </div>

                    {/* 工具说明 */}
                    <div className="mb-6 p-4 bg-slate-50 rounded-xl">
                        <h2 className="font-semibold text-slate-800 mb-2">
                            {tools.find(tool => tool.id === activeTool)?.label}
                        </h2>
                        <p className="text-sm text-slate-600">
                            {activeTool === 'compress' && t('videoTools.descCompress')}
                            {activeTool === 'convert' && t('videoTools.descConvert')}
                            {activeTool === 'gif' && t('videoTools.descGif')}
                            {activeTool === 'segment' && t('videoTools.descSegment')}
                            {activeTool === 'audio' && t('videoTools.descAudio')}
                            {activeTool === 'merge' && t('videoTools.descMerge')}
                            {activeTool === 'videoinfo' && t('videoTools.descVideoinfo')}
                        </p>
                    </div>

                    {/* 文件选择 */}
                    <div className="grid md:grid-cols-2 gap-6 mb-8">
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-2">
                                {activeTool === 'merge' ? t('videoTools.inputLabelMulti') : t('videoTools.inputLabel')}
                            </label>
                            <button
                                onClick={activeTool === 'merge' ? selectMultipleInputFiles : selectInputFile}
                                className="w-full p-4 border-2 border-dashed border-slate-300 rounded-xl hover:border-rose-500 transition-colors text-left"
                            >
                                <div className="flex items-center gap-3">
                                    <VideoCamera size={24} className="text-slate-400" />
                                    <div>
                                        <p className="font-medium text-slate-700">
                                            {activeTool === 'merge'
                                                ? (inputFiles.length > 0 ? t('videoTools.selectedCount', { count: inputFiles.length }) : t('videoTools.selectVideoFile'))
                                                : (inputFile ? inputFile.split(/[/\\]/).pop() : t('videoTools.selectVideoFile'))
                                            }
                                        </p>
                                        <p className="text-sm text-slate-500">
                                            {activeTool === 'merge'
                                                ? (inputFiles.length > 0 ? inputFiles.map(f => f.split(/[/\\]/).pop()).join(', ') : t('videoTools.clickSelectMulti'))
                                                : (inputFile || t('videoTools.clickSelectVideo'))
                                            }
                                        </p>
                                    </div>
                                </div>
                            </button>
                        </div>

                        {activeTool !== 'videoinfo' && (
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2">{t('videoTools.outputLabel')}</label>
                                <button
                                    onClick={selectOutputFile}
                                    className="w-full p-4 border-2 border-dashed border-slate-300 rounded-xl hover:border-rose-500 transition-colors text-left"
                                >
                                    <div className="flex items-center gap-3">
                                        <VideoCamera size={24} className="text-slate-400" />
                                        <div>
                                            <p className="font-medium text-slate-700">
                                                {outputFile ? outputFile.split(/[/\\\\]/).pop() : t('common.selectOutput')}
                                            </p>
                                            <p className="text-sm text-slate-500">
                                                {outputFile || t('videoTools.outputClick')}
                                            </p>
                                        </div>
                                    </div>
                                </button>
                            </div>
                        )}
                    </div>

                    {/* 视频预览 */}
                    {inputFile && (
                        <div className="mb-6">
                            <PreviewPanel title={t('videoTools.preview')}>
                                <MediaPreview filePath={inputFile} fileName={inputFile.split(/[/\\\\]/).pop() || ''} type="video" />
                            </PreviewPanel>
                        </div>
                    )}

                    {/* 参数配置 */}
                    <div className="mb-8 p-6 bg-white rounded-2xl border border-slate-200">
                        <h3 className="font-semibold text-slate-800 mb-4">{t('videoTools.paramsTitle')}</h3>

                        {/* 压缩参数 */}
                        {activeTool === 'compress' && (
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2">{t('videoTools.qualityLabel')}</label>
                                <select
                                    value={quality}
                                    onChange={(e) => setQuality(e.target.value)}
                                    className="w-full p-2 border border-slate-200 rounded-lg"
                                >
                                    <option value="high">{t('videoTools.qualityHigh')}</option>
                                    <option value="medium">{t('videoTools.qualityMedium')}</option>
                                    <option value="low">{t('videoTools.qualityLow')}</option>
                                </select>
                            </div>
                        )}

                        {/* 格式转换参数 */}
                        {activeTool === 'convert' && (
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2">{t('videoTools.targetFormat')}</label>
                                <select
                                    value={format}
                                    onChange={(e) => setFormat(e.target.value)}
                                    className="w-full p-2 border border-slate-200 rounded-lg"
                                >
                                    <option value="mp4">MP4</option>
                                    <option value="avi">AVI</option>
                                    <option value="mov">MOV</option>
                                    <option value="mkv">MKV</option>
                                    <option value="webm">WebM</option>
                                </select>
                            </div>
                        )}

                        {/* GIF参数 */}
                        {activeTool === 'gif' && (
                            <div className="grid md:grid-cols-2 gap-6">
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-2">{t('videoTools.fpsLabel')}</label>
                                    <input
                                        type="number"
                                        min="1"
                                        max="30"
                                        value={fps}
                                        onChange={(e) => { const v = parseInt(e.target.value); if (!isNaN(v)) setFps(v) }}
                                        className="w-full p-2 border border-slate-200 rounded-lg"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-2">{t('videoTools.widthLabel')}</label>
                                    <input
                                        type="number"
                                        min="100"
                                        max="1920"
                                        value={width}
                                        onChange={(e) => { const v = parseInt(e.target.value); if (!isNaN(v)) setWidth(v) }}
                                        className="w-full p-2 border border-slate-200 rounded-lg"
                                    />
                                </div>
                            </div>
                        )}

                        {/* 截取参数 */}
                        {activeTool === 'segment' && (
                            <div className="grid md:grid-cols-2 gap-6">
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-2">{t('videoTools.startTimeLabel')}</label>
                                    <input
                                        type="text"
                                        placeholder="00:00:00"
                                        value={startTime}
                                        onChange={(e) => setStartTime(e.target.value)}
                                        className="w-full p-2 border border-slate-200 rounded-lg"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-2">{t('videoTools.endTimeLabel')}</label>
                                    <input
                                        type="text"
                                        placeholder="00:00:10"
                                        value={endTime}
                                        onChange={(e) => setEndTime(e.target.value)}
                                        className="w-full p-2 border border-slate-200 rounded-lg"
                                    />
                                </div>
                            </div>
                        )}

                        {/* 音频参数 */}
                        {activeTool === 'audio' && (
                            <p className="text-sm text-slate-600">
                                {t('videoTools.audioHint')}
                            </p>
                        )}

                        {/* 合并参数 */}
                        {activeTool === 'merge' && (
                            <p className="text-sm text-slate-600">
                                {t('videoTools.mergeHint')}
                            </p>
                        )}

                        {/* 字幕烧录参数 */}
                        {activeTool === 'burn_subtitle' && (
                            <div className="space-y-4">
                                <p className="text-sm text-slate-600">
                                    {t('videoTools.burnSubtitleHint')}
                                </p>
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-2">{t('videoTools.srtFileLabel')}</label>
                                    <button
                                        onClick={selectSubtitleFile}
                                        className="w-full p-3 border border-slate-200 rounded-lg text-left hover:border-amber-400 transition-colors"
                                    >
                                        <span className={subtitleFile ? 'text-slate-800' : 'text-slate-400'}>
                                            {subtitleFile ? subtitleFile.split(/[/\\]/).pop() : t('videoTools.selectSrt')}
                                        </span>
                                    </button>
                                </div>
                                <div className="grid md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 mb-2">{t('videoTools.fontSizeLabel')}</label>
                                        <input
                                            type="number"
                                            min={12}
                                            max={120}
                                            value={fontSize}
                                            onChange={(e) => setFontSize(parseInt(e.target.value) || 44)}
                                            className="w-full p-2 border border-slate-200 rounded-lg"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 mb-2">{t('videoTools.bottomMaskSubtitleLabel')}</label>
                                        <input
                                            type="number"
                                            min={0}
                                            value={bottomMask}
                                            onChange={(e) => setBottomMask(parseInt(e.target.value) || 200)}
                                            className="w-full p-2 border border-slate-200 rounded-lg"
                                        />
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* 蒙版参数 */}
                        {activeTool === 'add_mask' && (
                            <div className="space-y-4">
                                <p className="text-sm text-slate-600">
                                    {t('videoTools.addMaskHint')}
                                </p>
                                <div className="grid md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 mb-2">{t('videoTools.topMaskLabel')}</label>
                                        <input
                                            type="number"
                                            min={0}
                                            value={topMask}
                                            onChange={(e) => setTopMask(parseInt(e.target.value) || 100)}
                                            className="w-full p-2 border border-slate-200 rounded-lg"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 mb-2">{t('videoTools.bottomMaskLabel')}</label>
                                        <input
                                            type="number"
                                            min={0}
                                            value={bottomMask}
                                            onChange={(e) => setBottomMask(parseInt(e.target.value) || 200)}
                                            className="w-full p-2 border border-slate-200 rounded-lg"
                                        />
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* 视频信息 */}
                        {activeTool === 'videoinfo' && (
                            <p className="text-sm text-slate-600">
                                {t('videoTools.videoinfoHint')}
                            </p>
                        )}
                    </div>

                    {/* 处理按钮 */}
                    <button
                        onClick={processVideo}
                        disabled={
                            (activeTool === 'videoinfo' ? !inputFile :
                                activeTool === 'merge' ? inputFiles.length < 2 || !outputFile :
                                activeTool === 'burn_subtitle' ? !inputFile || !outputFile || !subtitleFile :
                                    !inputFile || !outputFile) || processing
                        }
                        className="w-full py-4 bg-rose-500 text-white rounded-xl font-medium hover:bg-rose-600 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
                    >
                        {processing ? (
                            <>
                                <Spinner size={20} className="animate-spin" />
                                {t('common.processing')}
                            </>
                        ) : (
                            <>
                                <VideoCamera size={20} />
                                {activeTool === 'compress' && t('videoTools.btnCompress')}
                                {activeTool === 'convert' && t('videoTools.btnConvert')}
                                {activeTool === 'gif' && t('videoTools.btnGif')}
                                {activeTool === 'segment' && t('videoTools.btnSegment')}
                                {activeTool === 'audio' && t('videoTools.btnAudio')}
                                {activeTool === 'merge' && t('videoTools.btnMerge')}
                                {activeTool === 'burn_subtitle' && t('videoTools.btnBurnSubtitle')}
                                {activeTool === 'add_mask' && t('videoTools.btnAddMask')}
                                {activeTool === 'videoinfo' && t('videoTools.btnVideoinfo')}
                            </>
                        )}
                    </button>

                    {/* 结果显示 */}
                    {result && (
                        <motion.div
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            className={`mt-6 p-4 rounded-xl ${result.startsWith(t('videoTools.errorPrefix'))
                                ? 'bg-red-50 border border-red-200 text-red-700'
                                : 'bg-green-50 border border-green-200 text-green-700'
                                }`}
                        >
                            <div className="flex items-center gap-2">
                                {result.startsWith(t('videoTools.errorPrefix')) ? (
                                    <Scissors size={20} />
                                ) : (
                                    <CheckCircle size={20} />
                                )}
                                <span>{result}</span>
                            </div>
                        </motion.div>
                    )}

                    {/* 使用说明 */}
                    <div className="mt-8 p-6 bg-gradient-to-r from-rose-50 to-pink-50 rounded-2xl border border-rose-200">
                        <h3 className="font-semibold text-slate-800 mb-4">{t('videoTools.usageTitle')}</h3>
                        <ul className="text-sm text-slate-600 space-y-2">
                            {activeTool === 'merge' ? (
                                <>
                                    <li>• {t('videoTools.usageMerge1')}</li>
                                    <li>• {t('videoTools.usageMerge2')}</li>
                                    <li>• {t('videoTools.usageMerge3')}</li>
                                    <li>• {t('videoTools.usageMerge4')}</li>
                                </>
                            ) : activeTool === 'videoinfo' ? (
                                <>
                                    <li>• {t('videoTools.usageInfo1')}</li>
                                    <li>• {t('videoTools.usageInfo2')}</li>
                                    <li>• {t('videoTools.usageInfo3')}</li>
                                </>
                            ) : (
                                <>
                                    <li>• {t('videoTools.usage1')}</li>
                                    <li>• {t('videoTools.usage2')}</li>
                                    <li>• {t('videoTools.usage3')}</li>
                                    <li>• {t('videoTools.usage4')}</li>
                                    <li>• {t('videoTools.usage5')}</li>
                                </>
                            )}
                        </ul>
                        <p className="mt-4 text-xs text-slate-500">
                            {t('videoTools.ffmpegNote')}
                        </p>
                    </div>
                </div>
            </main>
        </div>
    )
}
