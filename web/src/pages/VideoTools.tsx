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
        { id: 'compress' as ToolType, icon: VideoCamera, label: '视频压缩', color: 'rose' },
        { id: 'convert' as ToolType, icon: FilmStrip, label: '格式转换', color: 'blue' },
        { id: 'gif' as ToolType, icon: Gif, label: '视频转GIF', color: 'purple' },
        { id: 'segment' as ToolType, icon: Scissors, label: '截取片段', color: 'orange' },
        { id: 'audio' as ToolType, icon: MusicNote, label: '提取音频', color: 'green' },
        { id: 'merge' as ToolType, icon: GitMerge, label: '视频合并', color: 'cyan' },
        { id: 'burn_subtitle' as ToolType, icon: Subtitles, label: '字幕烧录', color: 'amber' },
        { id: 'add_mask' as ToolType, icon: Square, label: '添加蒙版', color: 'slate' },
        { id: 'videoinfo' as ToolType, icon: Info, label: '视频信息', color: 'indigo' },
    ]

    const selectInputFile = async () => {
        try {
            const selected = await open({
                filters: [{
                    name: '视频文件',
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
                    name: '输出文件',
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
                    name: '字幕文件',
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
                    name: '视频文件',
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
                setResult('请选择视频文件')
                return
            }
            setProcessing(true)
            setResult(null)
            try {
                const info = await invoke<string>('get_video_info', { inputPath: inputFile })
                setVideoInfo(info)
                setResult(info)
            } catch (e: unknown) {
                setResult(`错误: ${e}`)
            } finally {
                setProcessing(false)
            }
            return
        }

        if (activeTool === 'merge') {
            if (inputFiles.length < 2 || !outputFile) {
                setResult('请选择至少两个视频文件和一个输出位置')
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
                setResult(`错误: ${e}`)
            } finally {
                setProcessing(false)
            }
            return
        }

        if (!inputFile || !outputFile) {
            setResult('请选择输入和输出文件')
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
                        setResult('请选择 SRT 字幕文件')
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
                    throw new Error('未知工具')
            }

            setResult(response)
        } catch (e: unknown) {
            setResult(`错误: ${e}`)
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
                        <span className="font-medium">返回首页</span>
                    </button>
                    <h1 className="text-lg font-bold text-slate-800">视频工具箱</h1>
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
                            {tools.find(t => t.id === activeTool)?.label}
                        </h2>
                        <p className="text-sm text-slate-600">
                            {activeTool === 'compress' && '压缩视频文件，减小文件大小，同时保持较好的画质'}
                            {activeTool === 'convert' && '转换视频格式，支持MP4、AVI、MOV、MKV等常见格式'}
                            {activeTool === 'gif' && '将视频转换为GIF动图，可设置帧率和尺寸'}
                            {activeTool === 'segment' && '截取视频片段，提取指定时间段的内容'}
                            {activeTool === 'audio' && '从视频中提取音频，保存为MP3、WAV等格式'}
                            {activeTool === 'merge' && '将多个视频文件合并为一个，无需重新编码'}
                            {activeTool === 'videoinfo' && '查看视频的详细信息，包括编码、分辨率、时长、比特率等'}
                        </p>
                    </div>

                    {/* 文件选择 */}
                    <div className="grid md:grid-cols-2 gap-6 mb-8">
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-2">
                                {activeTool === 'merge' ? '输入视频（可多选）' : '输入视频'}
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
                                                ? (inputFiles.length > 0 ? `已选择 ${inputFiles.length} 个文件` : '选择视频文件')
                                                : (inputFile ? inputFile.split(/[/\\\\]/).pop() : '选择视频文件')
                                            }
                                        </p>
                                        <p className="text-sm text-slate-500">
                                            {activeTool === 'merge'
                                                ? (inputFiles.length > 0 ? inputFiles.map(f => f.split(/[/\\\\]/).pop()).join(', ') : '点击选择多个视频文件')
                                                : (inputFile || '点击选择 .mp4, .avi, .mov 等视频文件')
                                            }
                                        </p>
                                    </div>
                                </div>
                            </button>
                        </div>

                        {activeTool !== 'videoinfo' && (
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2">输出文件</label>
                                <button
                                    onClick={selectOutputFile}
                                    className="w-full p-4 border-2 border-dashed border-slate-300 rounded-xl hover:border-rose-500 transition-colors text-left"
                                >
                                    <div className="flex items-center gap-3">
                                        <VideoCamera size={24} className="text-slate-400" />
                                        <div>
                                            <p className="font-medium text-slate-700">
                                                {outputFile ? outputFile.split(/[/\\\\]/).pop() : '选择输出位置'}
                                            </p>
                                            <p className="text-sm text-slate-500">
                                                {outputFile || '点击选择保存位置'}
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
                            <PreviewPanel title="视频预览">
                                <MediaPreview filePath={inputFile} fileName={inputFile.split(/[/\\\\]/).pop() || ''} type="video" />
                            </PreviewPanel>
                        </div>
                    )}

                    {/* 参数配置 */}
                    <div className="mb-8 p-6 bg-white rounded-2xl border border-slate-200">
                        <h3 className="font-semibold text-slate-800 mb-4">参数配置</h3>

                        {/* 压缩参数 */}
                        {activeTool === 'compress' && (
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2">压缩质量</label>
                                <select
                                    value={quality}
                                    onChange={(e) => setQuality(e.target.value)}
                                    className="w-full p-2 border border-slate-200 rounded-lg"
                                >
                                    <option value="high">高质量（文件较大）</option>
                                    <option value="medium">中等质量（推荐）</option>
                                    <option value="low">低质量（文件较小）</option>
                                </select>
                            </div>
                        )}

                        {/* 格式转换参数 */}
                        {activeTool === 'convert' && (
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2">目标格式</label>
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
                                    <label className="block text-sm font-medium text-slate-700 mb-2">帧率 (FPS)</label>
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
                                    <label className="block text-sm font-medium text-slate-700 mb-2">宽度 (像素)</label>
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
                                    <label className="block text-sm font-medium text-slate-700 mb-2">开始时间</label>
                                    <input
                                        type="text"
                                        placeholder="00:00:00"
                                        value={startTime}
                                        onChange={(e) => setStartTime(e.target.value)}
                                        className="w-full p-2 border border-slate-200 rounded-lg"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-2">结束时间</label>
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
                                将从视频中提取音频，保存为MP3格式
                            </p>
                        )}

                        {/* 合并参数 */}
                        {activeTool === 'merge' && (
                            <p className="text-sm text-slate-600">
                                选择多个视频文件，将它们按顺序合并为一个文件。无需重新编码，速度快。
                            </p>
                        )}

                        {/* 字幕烧录参数 */}
                        {activeTool === 'burn_subtitle' && (
                            <div className="space-y-4">
                                <p className="text-sm text-slate-600">
                                    将 SRT 字幕烧录到视频中，支持自定义字体大小和位置。
                                </p>
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-2">SRT 字幕文件</label>
                                    <button
                                        onClick={selectSubtitleFile}
                                        className="w-full p-3 border border-slate-200 rounded-lg text-left hover:border-amber-400 transition-colors"
                                    >
                                        <span className={subtitleFile ? 'text-slate-800' : 'text-slate-400'}>
                                            {subtitleFile ? subtitleFile.split(/[/\\]/).pop() : '选择 .srt 字幕文件'}
                                        </span>
                                    </button>
                                </div>
                                <div className="grid md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 mb-2">字体大小</label>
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
                                        <label className="block text-sm font-medium text-slate-700 mb-2">底部蒙版高度（定位字幕）</label>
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
                                    为视频添加黑色上下蒙版（letterbox），用于统一画面比例或预留字幕空间。
                                </p>
                                <div className="grid md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 mb-2">顶部蒙版高度（像素）</label>
                                        <input
                                            type="number"
                                            min={0}
                                            value={topMask}
                                            onChange={(e) => setTopMask(parseInt(e.target.value) || 100)}
                                            className="w-full p-2 border border-slate-200 rounded-lg"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 mb-2">底部蒙版高度（像素）</label>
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
                                选择视频文件后点击「获取信息」查看详细参数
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
                                处理中...
                            </>
                        ) : (
                            <>
                                <VideoCamera size={20} />
                                {activeTool === 'compress' && '压缩视频'}
                                {activeTool === 'convert' && '转换格式'}
                                {activeTool === 'gif' && '生成GIF'}
                                {activeTool === 'segment' && '截取片段'}
                                {activeTool === 'audio' && '提取音频'}
                                {activeTool === 'merge' && '合并视频'}
                                {activeTool === 'burn_subtitle' && '烧录字幕'}
                                {activeTool === 'add_mask' && '添加蒙版'}
                                {activeTool === 'videoinfo' && '获取信息'}
                            </>
                        )}
                    </button>

                    {/* 结果显示 */}
                    {result && (
                        <motion.div
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            className={`mt-6 p-4 rounded-xl ${result.startsWith('错误')
                                ? 'bg-red-50 border border-red-200 text-red-700'
                                : 'bg-green-50 border border-green-200 text-green-700'
                                }`}
                        >
                            <div className="flex items-center gap-2">
                                {result.startsWith('错误') ? (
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
                        <h3 className="font-semibold text-slate-800 mb-4">使用说明</h3>
                        <ul className="text-sm text-slate-600 space-y-2">
                            {activeTool === 'merge' ? (
                                <>
                                    <li>• 点击输入区域选择多个视频文件（按住Ctrl多选）</li>
                                    <li>• 选择输出文件位置</li>
                                    <li>• 点击「合并视频」按钮</li>
                                    <li>• 等待合并完成</li>
                                </>
                            ) : activeTool === 'videoinfo' ? (
                                <>
                                    <li>• 选择要查看信息的视频文件</li>
                                    <li>• 点击「获取信息」按钮</li>
                                    <li>• 查看视频编码、分辨率、时长等详细参数</li>
                                </>
                            ) : (
                                <>
                                    <li>• 选择要处理的视频文件</li>
                                    <li>• 选择输出文件位置</li>
                                    <li>• 根据需要配置参数</li>
                                    <li>• 点击处理按钮</li>
                                    <li>• 等待处理完成</li>
                                </>
                            )}
                        </ul>
                        <p className="mt-4 text-xs text-slate-500">
                            注意：视频处理功能需要安装FFmpeg。请从 ffmpeg.org/download.html 下载并安装
                        </p>
                    </div>
                </div>
            </main>
        </div>
    )
}
