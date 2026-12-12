import { useTranslation } from 'react-i18next'
import type { ElementType } from 'react'
import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  ArrowLeft,
  CheckCircle,
  Spinner,
  TextT,
  FileDoc,
  CopySimple,
  FilePdf,
  ImagesSquare,
} from '@phosphor-icons/react'
import { invoke } from '@tauri-apps/api/core'
import { open, save } from '@tauri-apps/plugin-dialog'

interface OcrFile {
  id: string
  name: string
  path: string
}

type OcrTab = 'image_to_text' | 'image_to_word' | 'batch_ocr' | 'pdf_ocr' | 'image_to_searchable_pdf'

const langCodeMap: Record<string, string> = {
  ch: '简体中文', en: 'English', ch_en: '中英文混合',
}

const tabs: { id: OcrTab; label: string; icon: ElementType }[] = [
  { id: 'image_to_text', label: '图片转文字', icon: TextT },
  { id: 'image_to_word', label: '图片转Word', icon: FileDoc },
  { id: 'batch_ocr', label: '批量OCR', icon: CopySimple },
  { id: 'pdf_ocr', label: 'PDF文字提取', icon: FilePdf },
  { id: 'image_to_searchable_pdf', label: '图片转搜索PDF', icon: ImagesSquare },
]

const fileTypes: Record<OcrTab, string[]> = {
  image_to_text: ['jpg', 'jpeg', 'png', 'bmp', 'webp', 'tiff', 'gif'],
  image_to_word: ['jpg', 'jpeg', 'png', 'bmp', 'webp', 'tiff', 'gif'],
  batch_ocr: ['jpg', 'jpeg', 'png', 'bmp', 'webp', 'tiff', 'gif'],
  pdf_ocr: ['pdf'],
  image_to_searchable_pdf: ['jpg', 'jpeg', 'png', 'bmp', 'webp', 'tiff', 'gif'],
}

const outputExt: Record<OcrTab, string> = {
  image_to_text: '.txt',
  image_to_word: '.docx',
  batch_ocr: '.txt',
  pdf_ocr: '.txt',
  image_to_searchable_pdf: '.pdf',
}

export default function OCRTools() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [files, setFiles] = useState<OcrFile[]>([])
  const [activeTab, setActiveTab] = useState<OcrTab>('image_to_text')
  const [lang, setLang] = useState('ch_en')
  const [availableLangs, setAvailableLangs] = useState<string[]>([])
  const [dpi, setDpi] = useState(300)
  const [isProcessing, setIsProcessing] = useState(false)
  const [result, setResult] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setAvailableLangs(['ch', 'en', 'ch_en'])
  }, [])

  const pickFile = async () => {
    const filter = [{ name: '文件', extensions: fileTypes[activeTab] }]

    if (activeTab === 'batch_ocr') {
      const result = await open({ multiple: true, filters: filter })
      if (result) {
        const paths = Array.isArray(result) ? result : [result]
        setFiles(paths.map((p, i) => ({ id: String(i), name: p.split(/[/\\]/).pop() || '', path: p })))
      }
    } else {
      const result = await open({ multiple: false, filters: filter })
      if (result) {
        const path = result as string
        setFiles([{ id: '0', name: path.split(/[/\\]/).pop() || '', path }])
      }
    }
  }

  const pickSavePath = async (defaultName: string) => {
    const ext = outputExt[activeTab]
    const filter = [{ name: `*${ext}`, extensions: [ext.replace('.', '')] }]
    return await save({ defaultPath: defaultName, filters: filter })
  }

  const process = async () => {
    if (files.length === 0) return
    setIsProcessing(true)
    setResult(null)
    setError(null)

    try {
      let res: string
      switch (activeTab) {
        case 'image_to_text': {
          const outPath = await pickSavePath(files[0].name.replace(/\.[^.]+$/, '.txt'))
          if (!outPath) { setIsProcessing(false); return }
          res = await invoke<string>('image_to_text', { inputPath: files[0].path, outputPath: outPath, lang })
          break
        }
        case 'image_to_word': {
          const outPath = await pickSavePath(files[0].name.replace(/\.[^.]+$/, '.docx'))
          if (!outPath) { setIsProcessing(false); return }
          res = await invoke<string>('image_to_word', { inputPath: files[0].path, outputPath: outPath, lang })
          break
        }
        case 'batch_ocr': {
          const outPath = await open({ directory: true, title: '选择输出目录' })
          if (!outPath) { setIsProcessing(false); return }
          res = await invoke<string>('batch_ocr', { inputPaths: files.map(f => f.path), outputDir: outPath, lang, outputFormat: 'txt' })
          break
        }
        case 'pdf_ocr': {
          const outPath = await pickSavePath(files[0].name.replace(/\.[^.]+$/, '.txt'))
          if (!outPath) { setIsProcessing(false); return }
          res = await invoke<string>('pdf_ocr', { inputPath: files[0].path, outputPath: outPath, lang, dpi })
          break
        }
        case 'image_to_searchable_pdf': {
          const outPath = await pickSavePath(files[0].name.replace(/\.[^.]+$/, '.pdf'))
          if (!outPath) { setIsProcessing(false); return }
          res = await invoke<string>('image_to_searchable_pdf', { inputPath: files[0].path, outputPath: outPath, lang })
          break
        }
      }
      setResult(res!)
    } catch (e: unknown) {
      setError(typeof e === 'string' ? e : (e as Error).message || '处理失败')
    } finally {
      setIsProcessing(false)
    }
  }

  const removeFile = (id: string) => {
    setFiles(f => f.filter(x => x.id !== id))
  }

  const toggleLang = (code: string) => {
    setLang(code)
  }

  const isMultiFile = activeTab === 'batch_ocr'
  const commonLangs = ['ch', 'en', 'ch_en']

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
      <header className="px-6 py-4 border-b border-slate-200 bg-white flex items-center gap-4">
        <button onClick={() => navigate('/')} className="flex items-center gap-2 p-2 hover:bg-slate-100 rounded-lg transition-colors">
          <ArrowLeft size={20} className="text-slate-600" />
          <span className="font-medium text-slate-600">返回首页</span>
        </button>
        <h1 className="text-xl font-bold text-slate-800">OCR 工具箱</h1>
        <span className="px-2 py-0.5 bg-purple-100 text-purple-700 text-xs rounded-full font-medium">{availableLangs.length || '多'}种语言</span>
      </header>

      <div className="max-w-4xl mx-auto p-6">
        {/* Tabs */}
        <div className="flex flex-wrap gap-2 mb-6">
          {tabs.map(tab => {
            const Icon = tab.icon
            const isActive = activeTab === tab.id
            return (
              <button
                key={tab.id}
                onClick={() => { setActiveTab(tab.id); setFiles([]); setResult(null); setError(null) }}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-purple-500 text-white shadow-lg shadow-purple-200'
                    : 'bg-white text-slate-600 border border-slate-200 hover:border-purple-300'
                }`}
              >
                <Icon size={16} weight={isActive ? 'fill' : 'regular'} />
                {tab.label}
              </button>
            )
          })}
        </div>

        <div className="space-y-6">
          {/* Language Selector */}
          <motion.div layout className="p-4 bg-white rounded-xl border border-slate-200">
            <h3 className="text-sm font-semibold text-slate-700 mb-3">识别语言</h3>
            <div className="flex flex-wrap gap-2 mb-3">
              {commonLangs.map(code => {
                const active = lang === code
                return (
                  <button
                    key={code}
                    onClick={() => toggleLang(code)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                      active
                        ? 'bg-purple-500 text-white shadow-sm'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                    title={langCodeMap[code] || code}
                  >
                    {langCodeMap[code] || code}
                  </button>
                )
              })}
            </div>
            <div className="flex items-center gap-3">
              <input
                type="text"
                value={lang}
                onChange={e => setLang(e.target.value)}
                className="flex-1 px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-purple-300"
                placeholder="ch_en"
              />
              <span className="text-xs text-slate-400">RapidOCR: ch / en / ch_en</span>
              {availableLangs.length > 0 && (
                <span className="text-xs text-slate-400">已检测 {availableLangs.length} 种语言</span>
              )}
            </div>
          </motion.div>

          {/* PDF OCR DPI */}
          {activeTab === 'pdf_ocr' && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="p-4 bg-white rounded-xl border border-slate-200">
              <h3 className="text-sm font-semibold text-slate-700 mb-2">PDF 转换 DPI</h3>
              <div className="flex items-center gap-4">
                <input
                  type="range"
                  min="150"
                  max="600"
                  step="50"
                  value={dpi}
                  onChange={e => setDpi(Number(e.target.value))}
                  className="flex-1"
                />
                <span className="text-sm font-mono text-slate-600 w-12">{dpi}</span>
              </div>
            </motion.div>
          )}

          {/* File Selection */}
          <motion.div layout className="p-4 bg-white rounded-xl border border-slate-200">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-slate-700">
                {isMultiFile ? '选择图片（可多选）' : '选择文件'}
              </h3>
              <button
                onClick={pickFile}
                className="px-4 py-2 bg-purple-500 text-white text-sm rounded-lg hover:bg-purple-600 transition-colors"
              >
                {isMultiFile ? '选择多张图片' : '选择文件'}
              </button>
            </div>

            {files.length > 0 && (
              <div className="space-y-2">
                {files.map(f => (
                  <div key={f.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                    <span className="text-sm text-slate-700 truncate">{f.name}</span>
                    {!isProcessing && (
                      <button onClick={() => removeFile(f.id)} className="text-slate-400 hover:text-red-500 text-xs">
                        移除
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </motion.div>

          {/* Process Button */}
          <motion.div layout>
            <button
              onClick={process}
              disabled={files.length === 0 || isProcessing}
              className={`w-full py-3 rounded-xl text-sm font-semibold transition-all ${
                files.length === 0 || isProcessing
                  ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                  : 'bg-purple-500 text-white hover:bg-purple-600 shadow-lg shadow-purple-200'
              }`}
            >
              {isProcessing ? (
                <span className="flex items-center justify-center gap-2">
                  <Spinner size={18} className="animate-spin" />
                  处理中...
                </span>
              ) : (
                `开始${tabs.find(t => t.id === activeTab)?.label || '处理'}`
              )}
            </button>
          </motion.div>

          {/* Result */}
          {result && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
              className="p-4 bg-green-50 border border-green-200 rounded-xl flex items-start gap-3"
            >
              <CheckCircle size={20} className="text-green-500 flex-shrink-0 mt-0.5" />
              <pre className="text-sm text-green-700 whitespace-pre-wrap">{result}</pre>
            </motion.div>
          )}

          {error && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
              className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600"
            >
              {error}
            </motion.div>
          )}
        </div>
      </div>
    </div>
  )
}
