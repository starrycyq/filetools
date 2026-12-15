import { useTranslation } from 'react-i18next'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
    FilePdf,
    Upload,
    Trash,
    ArrowLeft,
    CheckCircle,
    Spinner,
    Download,
    ArrowsMerge,
    Scissors,
    Archive,
    ArrowClockwise,
    TrashSimple,
    ImageSquare,
    Lock,
    Drop,
    Image,
    TextAa,
    ListNumbers
} from '@phosphor-icons/react'
import { invoke } from '@tauri-apps/api/core'
import { open, save } from '@tauri-apps/plugin-dialog'
import PreviewPanel from '../components/PreviewPanel'
import PdfPreview from '../components/PdfPreview'

interface PdfFile {
    id: string
    name: string
    path: string
}

function PdfTools() {
    const navigate = useNavigate()
    const { t } = useTranslation()
    const [files, setFiles] = useState<PdfFile[]>([])
    const [isProcessing, setIsProcessing] = useState(false)
    const [result, setResult] = useState<string | null>(null)
    const [error, setError] = useState<string | null>(null)
    const [activeTab, setActiveTab] = useState<'merge' | 'split' | 'compress' | 'rotate' | 'delete' | 'images_to_pdf' | 'watermark' | 'encrypt' | 'to_images' | 'extract_text' | 'merge_pages'>('merge')
    const [rotation, setRotation] = useState(90)
    const [pagesToDelete, setPagesToDelete] = useState('')
    const [watermarkText, setWatermarkText] = useState('')
    const [password, setPassword] = useState('')
    const [outputPath, setOutputPath] = useState('')
    const [pageRanges, setPageRanges] = useState('')
    const [imageFormat, setImageFormat] = useState('png')

    const handleFileSelect = async () => {
        try {
            const isImageMode = activeTab === 'images_to_pdf'
            const selected = await open({
                multiple: true,
                filters: [{
                    name: isImageMode ? t('pdfTools.filterImage') : t('pdfTools.filterPdf'),
                    extensions: isImageMode ? ['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp'] : ['pdf']
                }]
            })
            if (selected) {
                const paths = Array.isArray(selected) ? selected : [selected]
                const newFiles: PdfFile[] = paths.map((path, i) => ({
                    id: `file-${Date.now()}-${i}`,
                    name: path.split(/[/\\]/).pop() || path,
                    path
                }))
                setFiles(prev => [...prev, ...newFiles])
                setResult(null)
                setError(null)
            }
        } catch (e) {
            console.error('选择文件失败:', e)
        }
    }

    const handleRemoveFile = (id: string) => {
        setFiles(files.filter(file => file.id !== id))
        setResult(null)
        setError(null)
    }

    const selectOutputPath = async () => {
        try {
            const extensions: Record<string, string[]> = {
                merge: ['pdf'],
                split: ['pdf'],
                compress: ['pdf'],
                rotate: ['pdf'],
                delete: ['pdf'],
                images_to_pdf: ['pdf'],
                watermark: ['pdf'],
                encrypt: ['pdf'],
                to_images: ['png', 'jpg'],
                extract_text: ['txt'],
                merge_pages: ['pdf']
            }

            const selected = await save({
                filters: [{
                    name: t('pdfTools.filterOutput'),
                    extensions: extensions[activeTab] || ['pdf']
                }]
            })
            if (selected) {
                setOutputPath(selected as string)
            }
        } catch (e) {
            console.error('选择输出路径失败:', e)
        }
    }

    const selectOutputDir = async () => {
        try {
            const selected = await open({
                directory: true
            })
            if (selected) {
                setOutputPath(selected as string)
            }
        } catch (e) {
            console.error('选择输出目录失败:', e)
        }
    }

    const handleProcess = async () => {
        if (files.length === 0) {
            setError(t('pdfTools.errNoFile'))
            return
        }

        if (activeTab === 'merge' && files.length < 2) {
            setError(t('pdfTools.errMergeMin'))
            return
        }

        if (!outputPath && activeTab !== 'split') {
            setError(t('pdfTools.errNoOutput'))
            return
        }

        setIsProcessing(true)
        setError(null)
        setResult(null)

        try {
            const filePaths = files.map(f => f.path)
            let response: string

            switch (activeTab) {
                case 'merge':
                    response = await invoke<string>('merge_pdfs', {
                        files: filePaths,
                        outputPath
                    })
                    break
                case 'split':
                    // 使用源文件的父目录下的 split 子目录
                    const splitDir = outputPath || (filePaths[0].replace(/[/\\][^/\\]+$/, '') + '/' + (filePaths[0].split(/[/\\]/).pop()?.replace('.pdf', '') || 'output') + '_split')
                    response = await invoke<string>('split_pdf', {
                        inputPath: filePaths[0],
                        outputDir: splitDir
                    })
                    break
                case 'compress':
                    response = await invoke<string>('compress_pdf', {
                        inputPath: filePaths[0],
                        outputPath
                    })
                    break
                case 'rotate':
                    response = await invoke<string>('rotate_pdf_pages', {
                        inputPath: filePaths[0],
                        rotation,
                        outputPath
                    })
                    break
                case 'delete':
                    const pages = pagesToDelete.split(',').map(p => parseInt(p.trim())).filter(p => !isNaN(p))
                    response = await invoke<string>('delete_pdf_pages', {
                        inputPath: filePaths[0],
                        pagesToDelete: pages,
                        outputPath
                    })
                    break
                case 'images_to_pdf':
                    response = await invoke<string>('images_to_pdf', {
                        files: filePaths,
                        outputPath
                    })
                    break
                case 'watermark':
                    response = await invoke<string>('add_pdf_watermark', {
                        inputPath: filePaths[0],
                        watermarkText,
                        outputPath
                    })
                    break
                case 'encrypt':
                    response = await invoke<string>('encrypt_pdf', {
                        inputPath: filePaths[0],
                        password,
                        outputPath
                    })
                    break
                case 'to_images':
                    // 使用源文件的父目录下的 images 子目录
                    const imagesDir = outputPath || (filePaths[0].replace(/[/\\][^/\\]+$/, '') + '/' + (filePaths[0].split(/[/\\]/).pop()?.replace('.pdf', '') || 'output') + '_images')
                    response = await invoke<string>('pdf_to_images', {
                        inputPath: filePaths[0],
                        outputDir: imagesDir,
                        format: imageFormat
                    })
                    break
                case 'extract_text':
                    response = await invoke<string>('extract_pdf_text', {
                        inputPath: filePaths[0],
                        outputPath
                    })
                    break
                case 'merge_pages':
                    if (!pageRanges) {
                        setError(t('pdfTools.errNoRanges'))
                        setIsProcessing(false)
                        return
                    }
                    response = await invoke<string>('merge_pdf_pages', {
                        inputPath: filePaths[0],
                        outputPath,
                        pageRanges
                    })
                    break
                default:
                    throw new Error(t('pdfTools.errUnknown'))
            }

            setResult(response)
        } catch (err: unknown) {
            setError(t('pdfTools.processFail', { msg: err }))
        } finally {
            setIsProcessing(false)
        }
    }

    const tabs = [
        { id: 'merge', label: t('pdfTools.tabs.merge'), icon: ArrowsMerge },
        { id: 'split', label: t('pdfTools.tabs.split'), icon: Scissors },
        { id: 'compress', label: t('pdfTools.tabs.compress'), icon: Archive },
        { id: 'rotate', label: t('pdfTools.tabs.rotate'), icon: ArrowClockwise },
        { id: 'delete', label: t('pdfTools.tabs.delete'), icon: TrashSimple },
        { id: 'images_to_pdf', label: t('pdfTools.tabs.imagesToPdf'), icon: ImageSquare },
        { id: 'watermark', label: t('pdfTools.tabs.watermark'), icon: Drop },
        { id: 'encrypt', label: t('pdfTools.tabs.encrypt'), icon: Lock },
        { id: 'to_images', label: t('pdfTools.tabs.toImages'), icon: Image },
        { id: 'extract_text', label: t('pdfTools.tabs.extractText'), icon: TextAa },
        { id: 'merge_pages', label: t('pdfTools.tabs.mergePages'), icon: ListNumbers },
    ] as const

    return (
        <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
            <header className="px-6 py-8 border-b border-slate-200 bg-white">
                <div className="max-w-5xl mx-auto">
                    <div className="flex items-center gap-4 mb-6">
                        <button onClick={() => navigate('/')} className="inline-flex items-center gap-2 text-slate-600 hover:text-slate-800">
                            <ArrowLeft size={20} />
                            {t('common.backHome')}
                        </button>
                    </div>

                    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
                        <div className="flex items-center gap-4">
                            <div className="inline-flex items-center justify-center w-14 h-14 rounded-xl bg-gradient-to-br from-red-500 to-orange-500 shadow-lg">
                                <FilePdf weight="fill" size={28} className="text-white" />
                            </div>
                            <div>
                                <h1 className="text-2xl font-bold text-slate-800">{t('pdfTools.title')}</h1>
                                <p className="text-slate-500">{t('pdfTools.subtitle')}</p>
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
                                onClick={() => { setActiveTab(tab.id); setFiles([]); setResult(null); setError(null); setOutputPath(''); }}
                                className={`flex items-center gap-2 px-4 py-3 font-medium text-sm ${activeTab === tab.id ? 'text-red-600 border-b-2 border-red-600' : 'text-slate-500 hover:text-slate-700'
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
                                className="border-2 border-dashed border-slate-300 rounded-xl p-8 text-center cursor-pointer hover:border-red-400 hover:bg-red-50/50 transition-all mb-6"
                            >
                                <Upload size={40} className="mx-auto text-slate-400 mb-3" />
                                <h3 className="text-lg font-medium text-slate-700 mb-1">
                                    {activeTab === 'images_to_pdf' ? t('pdfTools.selectImageTitle') : t('pdfTools.selectFileTitle')}
                                </h3>
                                <p className="text-sm text-slate-500">{t('pdfTools.multiSelect')}</p>
                            </div>

                            {files.length > 0 && (
                                <div className="mb-6">
                                    <h3 className="text-sm font-medium text-slate-700 mb-3">{t('pdfTools.selectedFiles', { count: files.length })}</h3>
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
                                                    <div className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-red-100 flex-shrink-0">
                                                        <FilePdf size={16} className="text-red-500" />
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

                            {files.length > 0 && activeTab !== 'images_to_pdf' && (
                                <div className="mb-6">
                                    <PreviewPanel title={t('pdfTools.pdfPreview')}>
                                        <PdfPreview filePath={files[0].path} fileName={files[0].name} />
                                    </PreviewPanel>
                                </div>
                            )}
                        </div>

                        <div>
                            <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
                                {activeTab === 'merge' && (
                                    <>
                                        <h3 className="text-lg font-medium text-slate-800 mb-4">{t('pdfTools.mergeTitle')}</h3>
                                        <p className="text-sm text-slate-500 mb-6">{t('pdfTools.mergeDesc')}</p>
                                    </>
                                )}

                                {activeTab === 'split' && (
                                    <>
                                        <h3 className="text-lg font-medium text-slate-800 mb-4">{t('pdfTools.splitTitle')}</h3>
                                        <p className="text-sm text-slate-500 mb-6">{t('pdfTools.splitDesc')}</p>
                                    </>
                                )}

                                {activeTab === 'compress' && (
                                    <>
                                        <h3 className="text-lg font-medium text-slate-800 mb-4">{t('pdfTools.compressTitle')}</h3>
                                        <p className="text-sm text-slate-500 mb-6">{t('pdfTools.compressDesc')}</p>
                                    </>
                                )}

                                {activeTab === 'rotate' && (
                                    <>
                                        <h3 className="text-lg font-medium text-slate-800 mb-4">{t('pdfTools.rotateTitle')}</h3>
                                        <div className="flex gap-2 mb-6">
                                            {[90, 180, 270].map((deg) => (
                                                <button key={deg} onClick={() => setRotation(deg)} className={`px-4 py-2 rounded-lg ${rotation === deg ? 'bg-red-500 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
                                                    {deg}°
                                                </button>
                                            ))}
                                        </div>
                                    </>
                                )}

                                {activeTab === 'delete' && (
                                    <>
                                        <h3 className="text-lg font-medium text-slate-800 mb-4">{t('pdfTools.deleteTitle')}</h3>
                                        <div className="mb-6">
                                            <label className="block text-sm font-medium text-slate-700 mb-2">{t('pdfTools.deleteLabel')}</label>
                                            <input
                                                type="text"
                                                value={pagesToDelete}
                                                onChange={(e) => setPagesToDelete(e.target.value)}
                                                placeholder={t('pdfTools.deletePlaceholder')}
                                                className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-red-500"
                                            />
                                            <p className="text-xs text-slate-500 mt-1">{t('pdfTools.deleteHint')}</p>
                                        </div>
                                    </>
                                )}

                                {activeTab === 'images_to_pdf' && (
                                    <>
                                        <h3 className="text-lg font-medium text-slate-800 mb-4">{t('pdfTools.imagesTitle')}</h3>
                                        <p className="text-sm text-slate-500 mb-6">{t('pdfTools.imagesDesc')}</p>
                                    </>
                                )}

                                {activeTab === 'watermark' && (
                                    <>
                                        <h3 className="text-lg font-medium text-slate-800 mb-4">{t('pdfTools.watermarkTitle')}</h3>
                                        <div className="mb-6">
                                            <label className="block text-sm font-medium text-slate-700 mb-2">{t('pdfTools.watermarkLabel')}</label>
                                            <input
                                                type="text"
                                                value={watermarkText}
                                                onChange={(e) => setWatermarkText(e.target.value)}
                                                placeholder={t('pdfTools.watermarkPlaceholder')}
                                                className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-red-500"
                                            />
                                            <p className="text-xs text-slate-500 mt-1">{t('pdfTools.watermarkHint')}</p>
                                        </div>
                                    </>
                                )}

                                {activeTab === 'encrypt' && (
                                    <>
                                        <h3 className="text-lg font-medium text-slate-800 mb-4">{t('pdfTools.encryptTitle')}</h3>
                                        <div className="mb-6">
                                            <label className="block text-sm font-medium text-slate-700 mb-2">{t('pdfTools.encryptLabel')}</label>
                                            <input
                                                type="password"
                                                value={password}
                                                onChange={(e) => setPassword(e.target.value)}
                                                placeholder={t('pdfTools.encryptPlaceholder')}
                                                className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-red-500"
                                            />
                                            <p className="text-xs text-slate-500 mt-1">{t('pdfTools.encryptHint')}</p>
                                        </div>
                                    </>
                                )}

                                {activeTab === 'to_images' && (
                                    <>
                                        <h3 className="text-lg font-medium text-slate-800 mb-4">{t('pdfTools.toImagesTitle')}</h3>
                                        <div className="mb-6">
                                            <label className="block text-sm font-medium text-slate-700 mb-2">{t('pdfTools.toImagesLabel')}</label>
                                            <select
                                                value={imageFormat}
                                                onChange={(e) => setImageFormat(e.target.value)}
                                                className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-red-500"
                                            >
                                                <option value="png">PNG</option>
                                                <option value="jpg">JPG</option>
                                            </select>
                                            <p className="text-xs text-slate-500 mt-1">{t('pdfTools.toImagesHint')}</p>
                                        </div>
                                    </>
                                )}

                                {activeTab === 'extract_text' && (
                                    <>
                                        <h3 className="text-lg font-medium text-slate-800 mb-4">{t('pdfTools.extractTitle')}</h3>
                                        <p className="text-sm text-slate-500 mb-6">{t('pdfTools.extractDesc')}</p>
                                    </>
                                )}

                                {activeTab === 'merge_pages' && (
                                    <>
                                        <h3 className="text-lg font-medium text-slate-800 mb-4">{t('pdfTools.mergePagesTitle')}</h3>
                                        <div className="mb-6">
                                            <label className="block text-sm font-medium text-slate-700 mb-2">{t('pdfTools.mergePagesLabel')}</label>
                                            <input
                                                type="text"
                                                value={pageRanges}
                                                onChange={(e) => setPageRanges(e.target.value)}
                                                placeholder={t('pdfTools.mergePagesPlaceholder')}
                                                className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-red-500"
                                            />
                                            <p className="text-xs text-slate-500 mt-1">{t('pdfTools.mergePagesHint')}</p>
                                        </div>
                                    </>
                                )}

                                {/* 输出路径选择 */}
                                {activeTab !== 'split' && (
                                    <div className="mb-6">
                                        <label className="block text-sm font-medium text-slate-700 mb-2">{t('pdfTools.outputLabel')}</label>
                                        <button
                                            onClick={activeTab === 'to_images' ? selectOutputDir : selectOutputPath}
                                            className="w-full p-4 border-2 border-dashed border-slate-300 rounded-xl hover:border-red-400 transition-colors text-left"
                                        >
                                            <div className="flex items-center gap-3">
                                                <FilePdf size={24} className="text-slate-400" />
                                                <div>
                                                    <p className="font-medium text-slate-700">
                                                        {outputPath ? outputPath.split(/[/\\]/).pop() : t('pdfTools.outputPlaceholder')}
                                                    </p>
                                                    <p className="text-sm text-slate-500">
                                                        {outputPath || t('pdfTools.outputClick')}
                                                    </p>
                                                </div>
                                            </div>
                                        </button>
                                    </div>
                                )}

                                <div className="flex items-center justify-between">
                                    <div className="text-sm text-slate-500">
                                        {files.length > 0 ? <span>{t('pdfTools.fileCount', { count: files.length })}</span> : <span>{t('pdfTools.noFileSelected')}</span>}
                                    </div>
                                    <button
                                        onClick={handleProcess}
                                        disabled={files.length === 0 || isProcessing}
                                        className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-medium transition-all ${files.length === 0 || isProcessing
                                            ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                                            : 'bg-gradient-to-r from-red-500 to-orange-500 text-white shadow-lg shadow-red-500/25 hover:shadow-xl hover:-translate-y-0.5'
                                            }`}
                                    >
                                        {isProcessing ? (
                                            <>
                                                <Spinner size={18} className="animate-spin" />
                                                {t('common.processing')}
                                            </>
                                        ) : (
                                            <>
                                                <Download size={18} />
                                                {t('common.start')}
                                            </>
                                        )}
                                    </button>
                                </div>

                                {result && (
                                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-6 p-4 bg-green-50 border border-green-200 rounded-xl">
                                        <div className="flex items-center gap-3">
                                            <CheckCircle size={20} className="text-green-500 flex-shrink-0" />
                                            <p className="text-green-700 font-medium">{result}</p>
                                        </div>
                                    </motion.div>
                                )}

                                {error && (
                                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-6 p-4 bg-red-50 border border-red-200 rounded-xl">
                                        <div className="flex items-center gap-3">
                                            <FilePdf size={20} className="text-red-500 flex-shrink-0" />
                                            <p className="text-red-700 font-medium">{error}</p>
                                        </div>
                                    </motion.div>
                                )}
                            </div>
                        </div>
                    </div>

                    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="mt-8 text-center">
                        <div className="flex flex-wrap justify-center gap-4 text-sm text-slate-600">
                            <span className="flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-green-500"></span>
                                {t('pdfTools.localProcessing')}
                            </span>
                            <span className="flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                                {t('pdfTools.noUpload')}
                            </span>
                            <span className="flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-orange-500"></span>
                                {t('pdfTools.keepQuality')}
                            </span>
                        </div>
                    </motion.div>
                </div>
            </main>
        </div>
    )
}

export default PdfTools
