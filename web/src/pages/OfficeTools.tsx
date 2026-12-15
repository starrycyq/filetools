import { useTranslation } from 'react-i18next'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { 
  FileDoc, 
  Upload, 
  Trash, 
  ArrowLeft,
  CheckCircle,
  Spinner,
  Download,
  FileXls,
  FilePpt,
  FilePdf,
  Image,
  TextAlignLeft
} from '@phosphor-icons/react'
import { invoke } from '@tauri-apps/api/core'
import { open, save } from '@tauri-apps/plugin-dialog'
import ToolChecker from '../components/ToolChecker'

interface OfficeFile {
  id: string
  name: string
  path: string
  type: 'word' | 'excel' | 'ppt' | 'pdf' | 'image'
}

function OfficeTools() {
  const navigate = useNavigate()
  const { t } = useTranslation()
  const [files, setFiles] = useState<OfficeFile[]>([])
  const [isProcessing, setIsProcessing] = useState(false)
  const [result, setResult] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'word_to_pdf' | 'excel_to_pdf' | 'ppt_to_pdf' | 'pdf_to_txt' | 'pdf_to_excel' | 'image_to_excel' | 'word_format'>('word_to_pdf')
  const [outputPath, setOutputPath] = useState('')
  const [fmtFont, setFmtFont] = useState('宋体')
  const [fmtFontSize, setFmtFontSize] = useState('小四')
  const [fmtLineSpacing, setFmtLineSpacing] = useState(1.5)
  const [fmtIndent, setFmtIndent] = useState(2)

  const handleFileSelect = async () => {
    try {
      const filterMap: Record<string, { name: string; extensions: string[] }> = {
        word_format: { name: t('officeTools.filterWord'), extensions: ['doc', 'docx'] },
        word_to_pdf: { name: t('officeTools.filterWord'), extensions: ['doc', 'docx'] },
        excel_to_pdf: { name: t('officeTools.filterExcel'), extensions: ['xls', 'xlsx'] },
        ppt_to_pdf: { name: t('officeTools.filterPpt'), extensions: ['ppt', 'pptx'] },
        pdf_to_txt: { name: t('officeTools.filterPdf'), extensions: ['pdf'] },
        pdf_to_excel: { name: t('officeTools.filterPdf'), extensions: ['pdf'] },
        image_to_excel: { name: t('officeTools.filterImage'), extensions: ['jpg', 'jpeg', 'png', 'bmp', 'gif'] },
      }
      
      const selected = await open({
        multiple: true,
        filters: [filterMap[activeTab]]
      })
      
      if (selected) {
        const paths = Array.isArray(selected) ? selected : [selected]
        const extToType: Record<string, OfficeFile['type']> = {
          doc: 'word', docx: 'word',
          xls: 'excel', xlsx: 'excel',
          ppt: 'ppt', pptx: 'ppt',
          pdf: 'pdf',
          jpg: 'image', jpeg: 'image', png: 'image', bmp: 'image', gif: 'image'
        }
        
        const newFiles: OfficeFile[] = paths.map((path, i) => {
          const ext = path.split('.').pop()?.toLowerCase() || ''
          return {
            id: `file-${Date.now()}-${i}`,
            name: path.split(/[/\\]/).pop() || path,
            path,
            type: extToType[ext] || 'pdf'
          }
        })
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
        word_to_pdf: ['pdf'],
        excel_to_pdf: ['pdf'],
        ppt_to_pdf: ['pdf'],
        pdf_to_txt: ['txt'],
        word_format: ['docx'],
        pdf_to_excel: ['xlsx'],
        image_to_excel: ['xlsx']
      }
      
      const selected = await save({
        filters: [{
          name: t('officeTools.filterOutput'),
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

  const handleProcess = async () => {
    if (files.length === 0) {
      setError(t('officeTools.errNoFile'))
      return
    }

    if (!outputPath) {
      setError(t('officeTools.errNoOutput'))
      return
    }

    setIsProcessing(true)
    setError(null)
    setResult(null)

    try {
      const file = files[0]
      let response: string

      switch (activeTab) {
        case 'word_to_pdf':
          response = await invoke<string>('word_to_pdf', {
            inputPath: file.path,
            outputPath
          })
          break
        case 'excel_to_pdf':
          response = await invoke<string>('excel_to_pdf', {
            inputPath: file.path,
            outputPath
          })
          break
        case 'ppt_to_pdf':
          response = await invoke<string>('ppt_to_pdf', {
            inputPath: file.path,
            outputPath
          })
          break
        case 'pdf_to_txt':
          response = await invoke<string>('pdf_to_txt', {
            inputPath: file.path,
            outputPath
          })
          break
        case 'pdf_to_excel':
          response = await invoke<string>('pdf_to_excel', {
            inputPath: file.path,
            outputPath
          })
          break
        case 'image_to_excel':
          response = await invoke<string>('image_to_excel', {
            inputPath: file.path,
            outputPath
          })
          break
        case 'word_format':
          response = await invoke<string>('format_word_document', {
            inputPath: file.path,
            outputPath,
            config: { font: fmtFont, fontSize: fmtFontSize, lineSpacing: fmtLineSpacing, firstLineIndent: fmtIndent }
          })
          break
        default:
          throw new Error(t('officeTools.errUnknown'))
      }

      setResult(response)
    } catch (err: unknown) {
      setError(t('officeTools.processFail', { msg: err }))
    } finally {
      setIsProcessing(false)
    }
  }

  const tabs = [
    { id: 'word_to_pdf', label: t('officeTools.tabs.wordToPdf'), icon: FileDoc },
    { id: 'excel_to_pdf', label: t('officeTools.tabs.excelToPdf'), icon: FileXls },
    { id: 'ppt_to_pdf', label: t('officeTools.tabs.pptToPdf'), icon: FilePpt },
    { id: 'pdf_to_txt', label: t('officeTools.tabs.pdfToTxt'), icon: FilePdf },
    { id: 'pdf_to_excel', label: t('officeTools.tabs.pdfToExcel'), icon: FilePdf },
    { id: 'image_to_excel', label: t('officeTools.tabs.imageToExcel'), icon: Image },
    { id: 'word_format', label: t('officeTools.tabs.wordFormat'), icon: TextAlignLeft },
  ] as const

  const getFileIcon = (type: 'word' | 'excel' | 'ppt' | 'pdf' | 'image') => {
    switch (type) {
      case 'word':
        return <FileDoc size={16} className="text-blue-500" />
      case 'excel':
        return <FileXls size={16} className="text-green-500" />
      case 'ppt':
        return <FilePpt size={16} className="text-orange-500" />
      case 'pdf':
        return <FilePdf size={16} className="text-red-500" />
      case 'image':
        return <Image size={16} className="text-purple-500" />
    }
  }

  const getFileTypeLabel = (type: 'word' | 'excel' | 'ppt' | 'pdf' | 'image') => {
    switch (type) {
      case 'word':
        return t('officeTools.typeWord')
      case 'excel':
        return t('officeTools.typeExcel')
      case 'ppt':
        return t('officeTools.typePpt')
      case 'pdf':
        return t('officeTools.typePdf')
      case 'image':
        return t('officeTools.typeImage')
    }
  }

  const filteredFiles = files.filter(file => {
    if (activeTab === 'word_to_pdf') return file.type === 'word'
    if (activeTab === 'excel_to_pdf') return file.type === 'excel'
    if (activeTab === 'ppt_to_pdf') return file.type === 'ppt'
    if (activeTab === 'pdf_to_txt' || activeTab === 'pdf_to_excel') return file.type === 'pdf'
    if (activeTab === 'image_to_excel') return file.type === 'image'
    if (activeTab === 'word_format') return file.type === 'word'
    return true
  })

  const selectKind =
    activeTab === 'word_to_pdf' || activeTab === 'word_format' ? t('officeTools.kindWord') :
    activeTab === 'excel_to_pdf' ? t('officeTools.kindExcel') :
    activeTab === 'ppt_to_pdf' ? t('officeTools.kindPpt') :
    activeTab === 'pdf_to_txt' || activeTab === 'pdf_to_excel' ? t('officeTools.kindPdf') :
    t('officeTools.kindImage')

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
              <div className="inline-flex items-center justify-center w-14 h-14 rounded-xl bg-gradient-to-br from-purple-500 to-pink-500 shadow-lg">
                <FileDoc weight="fill" size={28} className="text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-slate-800">{t('officeTools.title')}</h1>
                <p className="text-slate-500">{t('officeTools.subtitle')}</p>
              </div>
            </div>
          </motion.div>
        </div>
      </header>

      <main className="px-6 py-12">
        <div className="max-w-5xl mx-auto">
          {/* 工具检测提示 */}
          <div className="mb-6">
            <ToolChecker 
              requiredTools={['libreoffice']}
              onToolsReady={() => {}}
            />
          </div>

          <div className="flex flex-wrap border-b border-slate-200 mb-8">
            {tabs.map(tab => (
              <button
                key={tab.id}
                onClick={() => { setActiveTab(tab.id); setFiles([]); setResult(null); setError(null); setOutputPath(''); }}
                className={`flex items-center gap-2 px-4 py-3 font-medium text-sm ${
                  activeTab === tab.id ? 'text-purple-600 border-b-2 border-purple-600' : 'text-slate-500 hover:text-slate-700'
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
                className="border-2 border-dashed border-slate-300 rounded-xl p-8 text-center cursor-pointer hover:border-purple-400 hover:bg-purple-50/50 transition-all mb-6"
              >
                <Upload size={40} className="mx-auto text-slate-400 mb-3" />
                <h3 className="text-lg font-medium text-slate-700 mb-1">
                  {t('officeTools.selectFileTitle', { kind: selectKind })}
                </h3>
                <p className="text-sm text-slate-500">{t('officeTools.multiSelect')}</p>
              </div>

              {filteredFiles.length > 0 && (
                <div className="mb-6">
                  <h3 className="text-sm font-medium text-slate-700 mb-3">{t('officeTools.selectedFiles', { count: filteredFiles.length })}</h3>
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {filteredFiles.map((file, index) => (
                      <motion.div
                        key={file.id}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: index * 0.05 }}
                        className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border border-slate-200"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-purple-100 flex-shrink-0">
                            {getFileIcon(file.type)}
                          </div>
                          <div className="min-w-0">
                            <p className="font-medium text-slate-800 truncate">{file.name}</p>
                            <p className="text-xs text-slate-500">{getFileTypeLabel(file.type)}</p>
                          </div>
                        </div>
                        <button onClick={() => handleRemoveFile(file.id)} className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg">
                          <Trash size={16} />
                        </button>
                      </motion.div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div>
              <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
                {activeTab === 'word_to_pdf' && (
                  <>
                    <h3 className="text-lg font-medium text-slate-800 mb-4">{t('officeTools.tabs.wordToPdf')}</h3>
                    <p className="text-sm text-slate-500 mb-6">{t('officeTools.descWordToPdf')}</p>
                    <div className="mb-6 p-4 bg-purple-50 rounded-lg">
                      <p className="text-sm text-purple-700">{t('officeTools.needLibreOffice')}</p>
                      <p className="text-xs text-purple-600 mt-1">{t('officeTools.needLibreOfficeDesc')}</p>
                    </div>
                  </>
                )}

                {activeTab === 'excel_to_pdf' && (
                  <>
                    <h3 className="text-lg font-medium text-slate-800 mb-4">{t('officeTools.tabs.excelToPdf')}</h3>
                    <p className="text-sm text-slate-500 mb-6">{t('officeTools.descExcelToPdf')}</p>
                    <div className="mb-6 p-4 bg-purple-50 rounded-lg">
                      <p className="text-sm text-purple-700">{t('officeTools.needLibreOffice')}</p>
                      <p className="text-xs text-purple-600 mt-1">{t('officeTools.needLibreOfficeDesc')}</p>
                    </div>
                  </>
                )}

                {activeTab === 'ppt_to_pdf' && (
                  <>
                    <h3 className="text-lg font-medium text-slate-800 mb-4">{t('officeTools.tabs.pptToPdf')}</h3>
                    <p className="text-sm text-slate-500 mb-6">{t('officeTools.descPptToPdf')}</p>
                    <div className="mb-6 p-4 bg-purple-50 rounded-lg">
                      <p className="text-sm text-purple-700">{t('officeTools.needLibreOffice')}</p>
                      <p className="text-xs text-purple-600 mt-1">{t('officeTools.needLibreOfficeDesc')}</p>
                    </div>
                  </>
                )}

                {activeTab === 'pdf_to_txt' && (
                  <>
                    <h3 className="text-lg font-medium text-slate-800 mb-4">{t('officeTools.tabs.pdfToTxt')}</h3>
                    <p className="text-sm text-slate-500 mb-6">{t('officeTools.descPdfToTxt')}</p>
                  </>
                )}

                {activeTab === 'pdf_to_excel' && (
                  <>
                    <h3 className="text-lg font-medium text-slate-800 mb-4">{t('officeTools.tabs.pdfToExcel')}</h3>
                    <p className="text-sm text-slate-500 mb-6">{t('officeTools.descPdfToExcel')}</p>
                    <div className="mb-6 p-4 bg-purple-50 rounded-lg">
                      <p className="text-sm text-purple-700">{t('officeTools.needLibreOffice')}</p>
                      <p className="text-xs text-purple-600 mt-1">{t('officeTools.needLibreOfficeDesc')}</p>
                    </div>
                  </>
                )}

                {activeTab === 'image_to_excel' && (
                  <>
                    <h3 className="text-lg font-medium text-slate-800 mb-4">{t('officeTools.tabs.imageToExcel')}</h3>
                    <p className="text-sm text-slate-500 mb-6">{t('officeTools.descImageToExcel')}</p>
                    <div className="mb-6 p-4 bg-purple-50 rounded-lg">
                      <p className="text-sm text-purple-700">{t('officeTools.needTesseract')}</p>
                      <p className="text-xs text-purple-600 mt-1">{t('officeTools.needTesseractDesc')}</p>
                    </div>
                  </>
                )}

                {activeTab === 'word_format' && (
                  <>
                    <h3 className="text-lg font-medium text-slate-800 mb-4">{t('officeTools.tabs.wordFormat')}</h3>
                    <p className="text-sm text-slate-500 mb-6">{t('officeTools.descWordFormat')}</p>
                    <div className="grid grid-cols-2 gap-4 mb-6">
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">{t('officeTools.fmtFontLabel')}</label>
                        <select value={fmtFont} onChange={e => setFmtFont(e.target.value)} className="w-full p-2 border border-slate-300 rounded-lg">
                          <option value="宋体">{t('officeTools.fontSimSun')}</option>
                          <option value="黑体">{t('officeTools.fontSimHei')}</option>
                          <option value="微软雅黑">{t('officeTools.fontYaHei')}</option>
                          <option value="仿宋">{t('officeTools.fontFangSong')}</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">{t('officeTools.fmtFontSizeLabel')}</label>
                        <select value={fmtFontSize} onChange={e => setFmtFontSize(e.target.value)} className="w-full p-2 border border-slate-300 rounded-lg">
                          <option value="初号">{t('officeTools.sizeChu')}</option>
                          <option value="小初">{t('officeTools.sizeXiaoChu')}</option>
                          <option value="一号">{t('officeTools.sizeYi')}</option>
                          <option value="二号">{t('officeTools.sizeEr')}</option>
                          <option value="小二">{t('officeTools.sizeXiaoEr')}</option>
                          <option value="三号">{t('officeTools.sizeSan')}</option>
                          <option value="小三">{t('officeTools.sizeXiaoSan')}</option>
                          <option value="四号">{t('officeTools.sizeSi')}</option>
                          <option value="小四">{t('officeTools.sizeXiaoSi')}</option>
                          <option value="五号">{t('officeTools.sizeWu')}</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">{t('officeTools.fmtLineSpacingLabel')}</label>
                        <select value={fmtLineSpacing} onChange={e => setFmtLineSpacing(Number(e.target.value))} className="w-full p-2 border border-slate-300 rounded-lg">
                          <option value={1}>{t('officeTools.spacing1')}</option>
                          <option value={1.5}>{t('officeTools.spacing15')}</option>
                          <option value={2}>{t('officeTools.spacing2')}</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">{t('officeTools.fmtIndentLabel')}</label>
                        <input type="number" min={0} max={4} value={fmtIndent} onChange={e => setFmtIndent(Number(e.target.value))} className="w-full p-2 border border-slate-300 rounded-lg" />
                      </div>
                    </div>
                  </>
                )}

                {/* 输出路径选择 */}
                <div className="mb-6">
                  <label className="block text-sm font-medium text-slate-700 mb-2">{t('officeTools.outputLabel')}</label>
                  <button
                    onClick={selectOutputPath}
                    className="w-full p-4 border-2 border-dashed border-slate-300 rounded-xl hover:border-purple-400 transition-colors text-left"
                  >
                    <div className="flex items-center gap-3">
                      <FilePdf size={24} className="text-slate-400" />
                      <div>
                        <p className="font-medium text-slate-700">
                          {outputPath ? outputPath.split(/[/\\]/).pop() : t('officeTools.outputPlaceholder')}
                        </p>
                        <p className="text-sm text-slate-500">
                          {outputPath || t('officeTools.outputClick')}
                        </p>
                      </div>
                    </div>
                  </button>
                </div>

                <div className="flex items-center justify-between">
                  <div className="text-sm text-slate-500">
                    {filteredFiles.length > 0 ? <span>{t('officeTools.fileCount', { count: filteredFiles.length })}</span> : <span>{t('common.noFile')}</span>}
                  </div>
                  <button
                    onClick={handleProcess}
                    disabled={filteredFiles.length === 0 || isProcessing}
                    className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-medium transition-all ${
                      filteredFiles.length === 0 || isProcessing
                        ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                        : 'bg-gradient-to-r from-purple-500 to-pink-500 text-white shadow-lg shadow-purple-500/25 hover:shadow-xl hover:-translate-y-0.5'
                    }`}
                  >
                    {isProcessing ? (
                      <>
                        <Spinner size={18} className="animate-spin" />
                        {t('officeTools.converting')}
                      </>
                    ) : (
                      <>
                        <Download size={18} />
                        {t('officeTools.startConvert')}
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
                      <FileDoc size={20} className="text-red-500 flex-shrink-0" />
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
                {t('officeTools.localProcessing')}
              </span>
              <span className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                {t('officeTools.noUpload')}
              </span>
            </div>
          </motion.div>
        </div>
      </main>
    </div>
  )
}

export default OfficeTools
