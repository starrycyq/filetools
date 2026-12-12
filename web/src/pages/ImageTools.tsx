import { useTranslation } from 'react-i18next'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
    Image,
    Upload,
    Trash,
    ArrowLeft,
    CheckCircle,
    Spinner,
    ArrowsMerge,
    Swap,
    Resize,
    Selection,
    ArrowClockwise,
    CircleHalfTilt,
    FlipHorizontal,
    Sun,
    CircleHalf,
    Percent,
    Drop,
    TextAa,
    Info
} from '@phosphor-icons/react'
import { invoke } from '@tauri-apps/api/core'
import { open, save } from '@tauri-apps/plugin-dialog'
import PreviewPanel from '../components/PreviewPanel'
import ImagePreview from '../components/ImagePreview'

interface ImageFile {
    id: string
    name: string
    path: string
}

interface ImageInfo {
    width: number
    height: number
    format: string
    file_size: number
    color_type: string
}

function ImageTools() {
    const navigate = useNavigate()
    const [files, setFiles] = useState<ImageFile[]>([])
    const [isProcessing, setIsProcessing] = useState(false)
    const [result, setResult] = useState<string | null>(null)
    const [error, setError] = useState<string | null>(null)
    const [activeTab, setActiveTab] = useState<'compress' | 'convert' | 'resize' | 'crop' | 'rotate' | 'grayscale' | 'flip' | 'brightness' | 'contrast' | 'percentage' | 'border' | 'blur' | 'sharpen' | 'concat' | 'watermark' | 'text_watermark' | 'info'>('compress')
    const [quality, setQuality] = useState(80)
    const [targetFormat, setTargetFormat] = useState('jpg')
    const [width, setWidth] = useState(1920)
    const [height, setHeight] = useState(1080)
    const [cropX, setCropX] = useState(0)
    const [cropY, setCropY] = useState(0)
    const [cropWidth, setCropWidth] = useState(800)
    const [cropHeight, setCropHeight] = useState(600)
    const [rotation, setRotation] = useState(90)
    const [flipDirection, setFlipDirection] = useState<'horizontal' | 'vertical'>('horizontal')
    const [brightness, setBrightness] = useState(0)
    const [contrast, setContrast] = useState(1.0)
    const [percentage, setPercentage] = useState(50)
    const [borderSize, setBorderSize] = useState(10)
    const [borderColor, setBorderColor] = useState('white')
    const [blurSigma, setBlurSigma] = useState(2.0)
    const [sharpenSigma, setSharpenSigma] = useState(1.0)
    const [sharpenAmount, setSharpenAmount] = useState(1.0)
    const [concatDirection, setConcatDirection] = useState<'horizontal' | 'vertical'>('horizontal')
    const [outputPath, setOutputPath] = useState('')
    const [watermarkPath, setWatermarkPath] = useState('')
    const [watermarkOpacity, setWatermarkOpacity] = useState(0.5)
    const [watermarkPosition, setWatermarkPosition] = useState<'center' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'>('center')
    const [textWatermarkText, setTextWatermarkText] = useState('水印文字')
    const [textWatermarkFontSize, setTextWatermarkFontSize] = useState(48)
    const [textWatermarkColor, setTextWatermarkColor] = useState('#ffffff')
    const [imageInfo, setImageInfo] = useState<ImageInfo | null>(null)

    const handleFileSelect = async () => {
        try {
            const selected = await open({
                multiple: true,
                filters: [{
                    name: '图片文件',
                    extensions: ['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'tiff', 'ico']
                }]
            })

            if (selected) {
                const paths = Array.isArray(selected) ? selected : [selected]
                const newFiles: ImageFile[] = paths.map((path, i) => ({
                    id: `file-${Date.now()}-${i}`,
                    name: path.split(/[/\\]/).pop() || path,
                    path: path
                }))
                setFiles(prev => [...prev, ...newFiles])
                setResult(null)
                setError(null)
            }
        } catch (err) {
            setError(`选择文件失败: ${err}`)
        }
    }

    const handleWatermarkSelect = async () => {
        try {
            const selected = await open({
                multiple: false,
                filters: [{
                    name: '水印图片',
                    extensions: ['png', 'jpg', 'jpeg', 'webp']
                }]
            })
            if (selected && typeof selected === 'string') {
                setWatermarkPath(selected)
            }
        } catch (err) {
            setError(`选择水印图片失败: ${err}`)
        }
    }

    const handleRemoveFile = (id: string) => {
        setFiles(files.filter(file => file.id !== id))
        setResult(null)
        setError(null)
        setImageInfo(null)
    }

    const selectOutputDir = async () => {
        try {
            const selected = await open({
                directory: true,
                title: '选择输出目录'
            })
            if (selected) {
                setOutputPath(selected as string)
            }
        } catch (err) {
            setError(`选择输出目录失败: ${err}`)
        }
    }

    const handleProcess = async () => {
        if (files.length === 0) {
            setError('请至少选择一个图片文件')
            return
        }

        setIsProcessing(true)
        setError(null)
        setResult(null)

        try {
            const filePaths = files.map(f => f.path)
            // 如果用户没有选择输出目录，使用第一个文件的父目录下的 output 子目录
            const output = outputPath || (() => {
                const parentDir = filePaths[0].replace(/[/\\][^/\\]+$/, '')
                return parentDir + '/output'
            })()
            let response: string

            switch (activeTab) {
                case 'compress':
                    response = await invoke<string>('compress_images', {
                        files: filePaths,
                        outputDir: output,
                        quality
                    })
                    break
                case 'convert':
                    response = await invoke<string>('convert_image_format', {
                        files: filePaths,
                        outputDir: output,
                        targetFormat
                    })
                    break
                case 'resize':
                    response = await invoke<string>('resize_images', {
                        files: filePaths,
                        outputDir: output,
                        width,
                        height
                    })
                    break
                case 'crop':
                    response = await invoke<string>('crop_images', {
                        files: filePaths,
                        outputDir: output,
                        x: cropX,
                        y: cropY,
                        width: cropWidth,
                        height: cropHeight
                    })
                    break
                case 'rotate':
                    response = await invoke<string>('rotate_images', {
                        files: filePaths,
                        outputDir: output,
                        degrees: rotation
                    })
                    break
                case 'grayscale':
                    response = await invoke<string>('grayscale_images', {
                        files: filePaths,
                        outputDir: output
                    })
                    break
                case 'flip':
                    response = await invoke<string>('flip_images', {
                        files: filePaths,
                        outputDir: output,
                        direction: flipDirection
                    })
                    break
                case 'brightness':
                    response = await invoke<string>('adjust_brightness', {
                        files: filePaths,
                        outputDir: output,
                        value: brightness
                    })
                    break
                case 'contrast':
                    response = await invoke<string>('adjust_contrast', {
                        files: filePaths,
                        outputDir: output,
                        value: contrast
                    })
                    break
                case 'percentage':
                    response = await invoke<string>('resize_images', {
                        files: filePaths,
                        outputDir: output,
                        width: 0,
                        height: 0,
                        mode: 'percentage',
                        percentage
                    })
                    break
                case 'border':
                    response = await invoke<string>('add_border', {
                        files: filePaths,
                        outputDir: output,
                        borderWidth: borderSize,
                        color: borderColor
                    })
                    break
                case 'blur':
                    response = await invoke<string>('blur_images', {
                        files: filePaths,
                        outputDir: output,
                        sigma: blurSigma
                    })
                    break
                case 'sharpen':
                    response = await invoke<string>('sharpen_images', {
                        files: filePaths,
                        outputDir: output,
                        sigma: sharpenSigma,
                        amount: sharpenAmount
                    })
                    break
                case 'concat':
                    if (files.length < 2) {
                        setError('图片拼接至少需要2张图片')
                        setIsProcessing(false)
                        return
                    }
                    response = await invoke<string>('concat_images', {
                        files: filePaths,
                        outputDir: output,
                        direction: concatDirection
                    })
                    break
                case 'watermark':
                    if (!watermarkPath) {
                        setError('请选择水印图片')
                        setIsProcessing(false)
                        return
                    }
                    response = await invoke<string>('add_watermark', {
                        files: filePaths,
                        watermarkPath,
                        outputDir: output,
                        opacity: watermarkOpacity,
                        position: watermarkPosition
                    })
                    break
                case 'text_watermark':
                    response = await invoke<string>('add_text_watermark', {
                        files: filePaths,
                        outputDir: output,
                        text: textWatermarkText,
                        fontSize: textWatermarkFontSize,
                        color: textWatermarkColor,
                        position: watermarkPosition
                    })
                    break
                case 'info':
                    const info = await invoke<ImageInfo>('get_image_info', {
                        path: filePaths[0]
                    })
                    setImageInfo(info)
                    setIsProcessing(false)
                    return
                default:
                    setError('未知操作')
                    setIsProcessing(false)
                    return
            }

            setResult(response)
        } catch (err) {
            setError(`处理失败: ${err}`)
        } finally {
            setIsProcessing(false)
        }
    }

    const tabs = [
        { id: 'compress', label: '压缩', icon: ArrowsMerge },
        { id: 'convert', label: '格式转换', icon: Swap },
        { id: 'resize', label: '调整尺寸', icon: Resize },
        { id: 'crop', label: '裁剪', icon: Selection },
        { id: 'rotate', label: '旋转', icon: ArrowClockwise },
        { id: 'grayscale', label: '灰度', icon: CircleHalfTilt },
        { id: 'flip', label: '翻转', icon: FlipHorizontal },
        { id: 'brightness', label: '亮度', icon: Sun },
        { id: 'contrast', label: '对比度', icon: CircleHalf },
        { id: 'percentage', label: '按比例', icon: Percent },
        { id: 'border', label: '边框', icon: Selection },
        { id: 'blur', label: '模糊', icon: CircleHalfTilt },
        { id: 'sharpen', label: '锐化', icon: CircleHalf },
        { id: 'concat', label: '拼接', icon: ArrowsMerge },
        { id: 'watermark', label: '图片水印', icon: Drop },
        { id: 'text_watermark', label: '文字水印', icon: TextAa },
        { id: 'info', label: '图片信息', icon: Info },
    ] as const

    return (
        <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
            <header className="px-6 py-8 border-b border-slate-200 bg-white">
                <div className="max-w-5xl mx-auto">
                    <div className="flex items-center gap-4 mb-6">
                        <button onClick={() => navigate('/')} className="inline-flex items-center gap-2 text-slate-600 hover:text-slate-800">
                            <ArrowLeft size={20} />
                            返回首页
                        </button>
                    </div>

                    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
                        <div className="flex items-center gap-4">
                            <div className="inline-flex items-center justify-center w-14 h-14 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500 shadow-lg">
                                <Image weight="fill" size={28} className="text-white" />
                            </div>
                            <div>
                                <h1 className="text-2xl font-bold text-slate-800">图片工具箱</h1>
                                <p className="text-slate-500">压缩、格式转换、调整尺寸、裁剪、旋转、水印、灰度等</p>
                            </div>
                        </div>
                    </motion.div>
                </div>
            </header>

            <main className="px-6 py-12">
                <div className="max-w-5xl mx-auto">
                    <div className="flex flex-wrap border-b border-slate-200 mb-8">
                        {tabs.map(tab => (
                            <button
                                key={tab.id}
                                onClick={() => { setActiveTab(tab.id); setImageInfo(null); }}
                                className={`flex items-center gap-2 px-4 py-3 font-medium text-sm ${activeTab === tab.id ? 'text-blue-600 border-b-2 border-blue-600' : 'text-slate-500 hover:text-slate-700'
                                    }`}
                            >
                                <tab.icon size={16} />
                                {tab.label}
                            </button>
                        ))}
                    </div>

                    <div className="grid md:grid-cols-2 gap-8">
                        <div>
                            <div
                                onClick={handleFileSelect}
                                className="border-2 border-dashed border-slate-300 rounded-xl p-8 text-center cursor-pointer hover:border-blue-400 hover:bg-blue-50/50 transition-all mb-6"
                            >
                                <Upload size={40} className="mx-auto text-slate-400 mb-3" />
                                <h3 className="text-lg font-medium text-slate-700 mb-1">点击选择图片文件</h3>
                                <p className="text-sm text-slate-500">支持多选，支持常见图片格式</p>
                            </div>

                            {files.length > 0 && (
                                <div className="mb-6">
                                    <h3 className="text-sm font-medium text-slate-700 mb-3">已选择的文件 ({files.length})</h3>
                                    <div className="space-y-2 max-h-64 overflow-y-auto">
                                        {files.map((file, index) => (
                                            <motion.div
                                                key={file.id}
                                                initial={{ opacity: 0, x: -20 }}
                                                animate={{ opacity: 1, x: 0 }}
                                                transition={{ delay: index * 0.05 }}
                                                className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border border-slate-200"
                                            >
                                                <div className="flex items-center gap-3 min-w-0">
                                                    <div className="w-10 h-10 rounded-lg overflow-hidden flex-shrink-0 bg-slate-200 flex items-center justify-center">
                                                        <Image size={20} className="text-slate-400" />
                                                    </div>
                                                    <p className="font-medium text-slate-800 truncate">{file.name}</p>
                                                </div>
                                                <button onClick={() => handleRemoveFile(file.id)} className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg">
                                                    <Trash size={16} />
                                                </button>
                                            </motion.div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {files.length > 0 && (
                                <div className="mb-6">
                                    <PreviewPanel title="图片预览">
                                        <ImagePreview filePath={files[0].path} fileName={files[0].name} />
                                    </PreviewPanel>
                                </div>
                            )}
                        </div>

                        <div>
                            <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
                                {activeTab === 'compress' && (
                                    <>
                                        <h3 className="text-lg font-medium text-slate-800 mb-4">压缩设置</h3>
                                        <div className="mb-6">
                                            <label className="block text-sm font-medium text-slate-700 mb-2">压缩质量: {quality}%</label>
                                            <input type="range" min="10" max="100" value={quality} onChange={(e) => setQuality(parseInt(e.target.value))} className="w-full" />
                                            <div className="flex justify-between text-xs text-slate-500 mt-1">
                                                <span>更小文件</span>
                                                <span>更高质量</span>
                                            </div>
                                        </div>
                                    </>
                                )}

                                {activeTab === 'convert' && (
                                    <>
                                        <h3 className="text-lg font-medium text-slate-800 mb-4">格式转换</h3>
                                        <div className="mb-6">
                                            <label className="block text-sm font-medium text-slate-700 mb-2">目标格式</label>
                                            <select value={targetFormat} onChange={(e) => setTargetFormat(e.target.value)} className="w-full p-2 border border-slate-300 rounded-lg">
                                                <option value="jpg">JPG</option>
                                                <option value="png">PNG</option>
                                                <option value="webp">WebP</option>
                                                <option value="gif">GIF</option>
                                                <option value="bmp">BMP</option>
                                            </select>
                                        </div>
                                    </>
                                )}

                                {activeTab === 'resize' && (
                                    <>
                                        <h3 className="text-lg font-medium text-slate-800 mb-4">调整尺寸</h3>
                                        <div className="grid grid-cols-2 gap-4 mb-4">
                                            <div>
                                                <label className="block text-sm font-medium text-slate-700 mb-2">宽度 (px)</label>
                                                <input type="number" value={width} onChange={(e) => setWidth(parseInt(e.target.value) || 0)} className="w-full p-2 border border-slate-300 rounded-lg" />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-slate-700 mb-2">高度 (px)</label>
                                                <input type="number" value={height} onChange={(e) => setHeight(parseInt(e.target.value) || 0)} className="w-full p-2 border border-slate-300 rounded-lg" />
                                            </div>
                                        </div>
                                        <div className="flex gap-2 mb-6">
                                            {[
                                                { w: 1920, h: 1080, label: '1080p' },
                                                { w: 1280, h: 720, label: '720p' },
                                                { w: 800, h: 600, label: '800x600' },
                                            ].map((preset) => (
                                                <button key={preset.label} onClick={() => { setWidth(preset.w); setHeight(preset.h) }} className="px-3 py-1 text-sm bg-slate-100 text-slate-600 rounded-lg hover:bg-slate-200">
                                                    {preset.label}
                                                </button>
                                            ))}
                                        </div>
                                    </>
                                )}

                                {activeTab === 'crop' && (
                                    <>
                                        <h3 className="text-lg font-medium text-slate-800 mb-4">裁剪设置</h3>
                                        <div className="grid grid-cols-2 gap-4 mb-6">
                                            <div>
                                                <label className="block text-sm font-medium text-slate-700 mb-2">X 偏移</label>
                                                <input type="number" value={cropX} onChange={(e) => setCropX(parseInt(e.target.value) || 0)} className="w-full p-2 border border-slate-300 rounded-lg" />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-slate-700 mb-2">Y 偏移</label>
                                                <input type="number" value={cropY} onChange={(e) => setCropY(parseInt(e.target.value) || 0)} className="w-full p-2 border border-slate-300 rounded-lg" />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-slate-700 mb-2">宽度</label>
                                                <input type="number" value={cropWidth} onChange={(e) => setCropWidth(parseInt(e.target.value) || 0)} className="w-full p-2 border border-slate-300 rounded-lg" />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-slate-700 mb-2">高度</label>
                                                <input type="number" value={cropHeight} onChange={(e) => setCropHeight(parseInt(e.target.value) || 0)} className="w-full p-2 border border-slate-300 rounded-lg" />
                                            </div>
                                        </div>
                                    </>
                                )}

                                {activeTab === 'rotate' && (
                                    <>
                                        <h3 className="text-lg font-medium text-slate-800 mb-4">旋转设置</h3>
                                        <div className="flex gap-2 mb-6">
                                            {[90, 180, 270].map((deg) => (
                                                <button key={deg} onClick={() => setRotation(deg)} className={`px-4 py-2 rounded-lg ${rotation === deg ? 'bg-blue-500 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
                                                    {deg}°
                                                </button>
                                            ))}
                                        </div>
                                    </>
                                )}

                                {activeTab === 'flip' && (
                                    <>
                                        <h3 className="text-lg font-medium text-slate-800 mb-4">翻转设置</h3>
                                        <div className="flex gap-2 mb-6">
                                            <button onClick={() => setFlipDirection('horizontal')} className={`px-4 py-2 rounded-lg ${flipDirection === 'horizontal' ? 'bg-blue-500 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
                                                水平翻转
                                            </button>
                                            <button onClick={() => setFlipDirection('vertical')} className={`px-4 py-2 rounded-lg ${flipDirection === 'vertical' ? 'bg-blue-500 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
                                                垂直翻转
                                            </button>
                                        </div>
                                    </>
                                )}

                                {activeTab === 'grayscale' && (
                                    <>
                                        <h3 className="text-lg font-medium text-slate-800 mb-4">灰度转换</h3>
                                        <p className="text-sm text-slate-500 mb-6">将彩色图片转换为灰度图片</p>
                                    </>
                                )}

                                {activeTab === 'brightness' && (
                                    <>
                                        <h3 className="text-lg font-medium text-slate-800 mb-4">亮度调整</h3>
                                        <div className="mb-6">
                                            <label className="block text-sm font-medium text-slate-700 mb-2">亮度: {brightness}</label>
                                            <input type="range" min="-100" max="100" value={brightness} onChange={(e) => setBrightness(parseInt(e.target.value))} className="w-full" />
                                            <div className="flex justify-between text-xs text-slate-500 mt-1">
                                                <span>更暗</span>
                                                <span>更亮</span>
                                            </div>
                                        </div>
                                    </>
                                )}

                                {activeTab === 'contrast' && (
                                    <>
                                        <h3 className="text-lg font-medium text-slate-800 mb-4">对比度调整</h3>
                                        <div className="mb-6">
                                            <label className="block text-sm font-medium text-slate-700 mb-2">对比度: {contrast.toFixed(2)}</label>
                                            <input type="range" min="0.5" max="2.0" step="0.1" value={contrast} onChange={(e) => setContrast(parseFloat(e.target.value))} className="w-full" />
                                            <div className="flex justify-between text-xs text-slate-500 mt-1">
                                                <span>更低</span>
                                                <span>更高</span>
                                            </div>
                                        </div>
                                    </>
                                )}

                                {activeTab === 'percentage' && (
                                    <>
                                        <h3 className="text-lg font-medium text-slate-800 mb-4">按比例调整尺寸</h3>
                                        <div className="mb-6">
                                            <label className="block text-sm font-medium text-slate-700 mb-2">比例: {percentage}%</label>
                                            <input type="range" min="10" max="200" value={percentage} onChange={(e) => setPercentage(parseInt(e.target.value))} className="w-full" />
                                            <div className="flex justify-between text-xs text-slate-500 mt-1">
                                                <span>更小</span>
                                                <span>更大</span>
                                            </div>
                                        </div>
                                    </>
                                )}

                                {activeTab === 'border' && (
                                    <>
                                        <h3 className="text-lg font-medium text-slate-800 mb-4">添加边框</h3>
                                        <div className="mb-4">
                                            <label className="block text-sm font-medium text-slate-700 mb-2">边框大小: {borderSize}px</label>
                                            <input type="range" min="1" max="100" value={borderSize} onChange={(e) => setBorderSize(parseInt(e.target.value))} className="w-full" />
                                        </div>
                                        <div className="mb-6">
                                            <label className="block text-sm font-medium text-slate-700 mb-2">边框颜色</label>
                                            <select value={borderColor} onChange={(e) => setBorderColor(e.target.value)} className="w-full p-2 border border-slate-300 rounded-lg">
                                                <option value="white">白色</option>
                                                <option value="black">黑色</option>
                                                <option value="red">红色</option>
                                                <option value="blue">蓝色</option>
                                                <option value="green">绿色</option>
                                            </select>
                                        </div>
                                    </>
                                )}

                                {activeTab === 'blur' && (
                                    <>
                                        <h3 className="text-lg font-medium text-slate-800 mb-4">模糊效果</h3>
                                        <div className="mb-6">
                                            <label className="block text-sm font-medium text-slate-700 mb-2">模糊强度: {blurSigma.toFixed(1)}</label>
                                            <input type="range" min="0.1" max="10" step="0.1" value={blurSigma} onChange={(e) => setBlurSigma(parseFloat(e.target.value))} className="w-full" />
                                            <div className="flex justify-between text-xs text-slate-500 mt-1">
                                                <span>轻微</span>
                                                <span>强烈</span>
                                            </div>
                                        </div>
                                    </>
                                )}

                                {activeTab === 'sharpen' && (
                                    <>
                                        <h3 className="text-lg font-medium text-slate-800 mb-4">锐化效果</h3>
                                        <div className="mb-4">
                                            <label className="block text-sm font-medium text-slate-700 mb-2">锐化半径: {sharpenSigma.toFixed(1)}</label>
                                            <input type="range" min="0.1" max="5" step="0.1" value={sharpenSigma} onChange={(e) => setSharpenSigma(parseFloat(e.target.value))} className="w-full" />
                                        </div>
                                        <div className="mb-6">
                                            <label className="block text-sm font-medium text-slate-700 mb-2">锐化强度: {sharpenAmount.toFixed(1)}</label>
                                            <input type="range" min="0.1" max="5" step="0.1" value={sharpenAmount} onChange={(e) => setSharpenAmount(parseFloat(e.target.value))} className="w-full" />
                                            <div className="flex justify-between text-xs text-slate-500 mt-1">
                                                <span>轻微</span>
                                                <span>强烈</span>
                                            </div>
                                        </div>
                                    </>
                                )}

                                {activeTab === 'concat' && (
                                    <>
                                        <h3 className="text-lg font-medium text-slate-800 mb-4">图片拼接</h3>
                                        <div className="flex gap-2 mb-6">
                                            <button onClick={() => setConcatDirection('horizontal')} className={`px-4 py-2 rounded-lg ${concatDirection === 'horizontal' ? 'bg-blue-500 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
                                                水平拼接
                                            </button>
                                            <button onClick={() => setConcatDirection('vertical')} className={`px-4 py-2 rounded-lg ${concatDirection === 'vertical' ? 'bg-blue-500 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
                                                垂直拼接
                                            </button>
                                        </div>
                                        <p className="text-sm text-slate-500">需要至少选择2张图片</p>
                                    </>
                                )}

                                {activeTab === 'watermark' && (
                                    <>
                                        <h3 className="text-lg font-medium text-slate-800 mb-4">图片水印</h3>
                                        <div className="mb-4">
                                            <label className="block text-sm font-medium text-slate-700 mb-2">水印图片</label>
                                            <div className="flex gap-2">
                                                <input
                                                    type="text"
                                                    value={watermarkPath}
                                                    onChange={(e) => setWatermarkPath(e.target.value)}
                                                    placeholder="选择水印图片"
                                                    className="flex-1 p-2 border border-slate-300 rounded-lg"
                                                />
                                                <button
                                                    onClick={handleWatermarkSelect}
                                                    className="px-4 py-2 bg-slate-100 text-slate-600 rounded-lg hover:bg-slate-200"
                                                >
                                                    选择
                                                </button>
                                            </div>
                                        </div>
                                        <div className="mb-4">
                                            <label className="block text-sm font-medium text-slate-700 mb-2">透明度: {(watermarkOpacity * 100).toFixed(0)}%</label>
                                            <input type="range" min="0.1" max="1" step="0.1" value={watermarkOpacity} onChange={(e) => setWatermarkOpacity(parseFloat(e.target.value))} className="w-full" />
                                        </div>
                                        <div className="mb-6">
                                            <label className="block text-sm font-medium text-slate-700 mb-2">位置</label>
                                            <select value={watermarkPosition} onChange={(e) => setWatermarkPosition(e.target.value as typeof watermarkPosition)} className="w-full p-2 border border-slate-300 rounded-lg">
                                                <option value="center">居中</option>
                                                <option value="top-left">左上角</option>
                                                <option value="top-right">右上角</option>
                                                <option value="bottom-left">左下角</option>
                                                <option value="bottom-right">右下角</option>
                                            </select>
                                        </div>
                                    </>
                                )}

                                {activeTab === 'text_watermark' && (
                                    <>
                                        <h3 className="text-lg font-medium text-slate-800 mb-4">文字水印</h3>
                                        <div className="mb-4">
                                            <label className="block text-sm font-medium text-slate-700 mb-2">水印文字</label>
                                            <input
                                                type="text"
                                                value={textWatermarkText}
                                                onChange={(e) => setTextWatermarkText(e.target.value)}
                                                className="w-full p-2 border border-slate-300 rounded-lg"
                                            />
                                        </div>
                                        <div className="grid grid-cols-2 gap-4 mb-4">
                                            <div>
                                                <label className="block text-sm font-medium text-slate-700 mb-2">字体大小</label>
                                                <input type="number" value={textWatermarkFontSize} onChange={(e) => setTextWatermarkFontSize(parseInt(e.target.value) || 48)} className="w-full p-2 border border-slate-300 rounded-lg" />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-slate-700 mb-2">颜色</label>
                                                <input type="color" value={textWatermarkColor} onChange={(e) => setTextWatermarkColor(e.target.value)} className="w-full h-10 border border-slate-300 rounded-lg" />
                                            </div>
                                        </div>
                                        <div className="mb-4">
                                            <label className="block text-sm font-medium text-slate-700 mb-2">透明度: {(watermarkOpacity * 100).toFixed(0)}%</label>
                                            <input type="range" min="0.1" max="1" step="0.1" value={watermarkOpacity} onChange={(e) => setWatermarkOpacity(parseFloat(e.target.value))} className="w-full" />
                                        </div>
                                        <div className="mb-6">
                                            <label className="block text-sm font-medium text-slate-700 mb-2">位置</label>
                                            <select value={watermarkPosition} onChange={(e) => setWatermarkPosition(e.target.value as typeof watermarkPosition)} className="w-full p-2 border border-slate-300 rounded-lg">
                                                <option value="center">居中</option>
                                                <option value="top-left">左上角</option>
                                                <option value="top-right">右上角</option>
                                                <option value="bottom-left">左下角</option>
                                                <option value="bottom-right">右下角</option>
                                            </select>
                                        </div>
                                    </>
                                )}

                                {activeTab === 'info' && (
                                    <>
                                        <h3 className="text-lg font-medium text-slate-800 mb-4">图片信息</h3>
                                        {imageInfo ? (
                                            <div className="space-y-3 mb-6">
                                                <div className="flex justify-between p-3 bg-slate-50 rounded-lg">
                                                    <span className="text-slate-600">尺寸</span>
                                                    <span className="font-medium">{imageInfo.width} x {imageInfo.height}</span>
                                                </div>
                                                <div className="flex justify-between p-3 bg-slate-50 rounded-lg">
                                                    <span className="text-slate-600">格式</span>
                                                    <span className="font-medium">{imageInfo.format.toUpperCase()}</span>
                                                </div>
                                                <div className="flex justify-between p-3 bg-slate-50 rounded-lg">
                                                    <span className="text-slate-600">文件大小</span>
                                                    <span className="font-medium">{(imageInfo.file_size / 1024).toFixed(2)} KB</span>
                                                </div>
                                                <div className="flex justify-between p-3 bg-slate-50 rounded-lg">
                                                    <span className="text-slate-600">颜色类型</span>
                                                    <span className="font-medium">{imageInfo.color_type}</span>
                                                </div>
                                            </div>
                                        ) : (
                                            <p className="text-sm text-slate-500 mb-6">选择一张图片查看详细信息</p>
                                        )}
                                    </>
                                )}

                                {activeTab !== 'info' && (
                                    <>
                                        <div className="mb-4">
                                            <label className="block text-sm font-medium text-slate-700 mb-2">输出目录</label>
                                            <div className="flex gap-2">
                                                <input
                                                    type="text"
                                                    value={outputPath}
                                                    onChange={(e) => setOutputPath(e.target.value)}
                                                    placeholder="可选，留空则使用源文件目录下的 output 子目录"
                                                    className="flex-1 p-2 border border-slate-300 rounded-lg"
                                                />
                                                <button
                                                    onClick={selectOutputDir}
                                                    className="px-4 py-2 bg-slate-100 text-slate-600 rounded-lg hover:bg-slate-200"
                                                >
                                                    选择目录
                                                </button>
                                            </div>
                                        </div>

                                        <button
                                            onClick={handleProcess}
                                            disabled={isProcessing || files.length === 0}
                                            className={`w-full py-3 rounded-lg font-medium text-white transition-all ${isProcessing || files.length === 0
                                                ? 'bg-slate-300 cursor-not-allowed'
                                                : 'bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600'
                                                }`}
                                        >
                                            {isProcessing ? (
                                                <span className="flex items-center justify-center gap-2">
                                                    <Spinner className="animate-spin" size={20} />
                                                    处理中...
                                                </span>
                                            ) : (
                                                '开始处理'
                                            )}
                                        </button>
                                    </>
                                )}

                                {activeTab === 'info' && files.length > 0 && (
                                    <button
                                        onClick={handleProcess}
                                        disabled={isProcessing}
                                        className={`w-full py-3 rounded-lg font-medium text-white transition-all ${isProcessing
                                            ? 'bg-slate-300 cursor-not-allowed'
                                            : 'bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600'
                                            }`}
                                    >
                                        {isProcessing ? (
                                            <span className="flex items-center justify-center gap-2">
                                                <Spinner className="animate-spin" size={20} />
                                                获取中...
                                            </span>
                                        ) : (
                                            '获取信息'
                                        )}
                                    </button>
                                )}

                                {error && (
                                    <motion.div
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg"
                                    >
                                        <p className="text-red-600 text-sm">{error}</p>
                                    </motion.div>
                                )}

                                {result && (
                                    <motion.div
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        className="mt-4 p-4 bg-green-50 border border-green-200 rounded-lg"
                                    >
                                        <div className="flex items-center gap-2">
                                            <CheckCircle size={20} className="text-green-500" />
                                            <p className="text-green-600 text-sm">{result}</p>
                                        </div>
                                    </motion.div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </main>
        </div>
    )
}

export default ImageTools
