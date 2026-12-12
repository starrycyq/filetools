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
        word_format: { name: 'Word文档', extensions: ['doc', 'docx'] },
        word_to_pdf: { name: 'Word文档', extensions: ['doc', 'docx'] },
        excel_to_pdf: { name: 'Excel表格', extensions: ['xls', 'xlsx'] },
        ppt_to_pdf: { name: 'PPT演示文稿', extensions: ['ppt', 'pptx'] },
        pdf_to_txt: { name: 'PDF文档', extensions: ['pdf'] },
        pdf_to_excel: { name: 'PDF文档', extensions: ['pdf'] },
        image_to_excel: { name: '图片文件', extensions: ['jpg', 'jpeg', 'png', 'bmp', 'gif'] },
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
          name: '输出文件',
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
      setError('请至少选择一个文件')
      return
    }

    if (!outputPath) {
      setError('请选择输出路径')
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
          throw new Error('未知操作')
      }

      setResult(response)
    } catch (err: unknown) {
      setError(`转换失败: ${err}`)
    } finally {
      setIsProcessing(false)
    }
  }

  const tabs = [
    { id: 'word_to_pdf', label: 'Word转PDF', icon: FileDoc },
    { id: 'excel_to_pdf', label: 'Excel转PDF', icon: FileXls },
    { id: 'ppt_to_pdf', label: 'PPT转PDF', icon: FilePpt },
    { id: 'pdf_to_txt', label: 'PDF转文本', icon: FilePdf },
    { id: 'pdf_to_excel', label: 'PDF转Excel', icon: FilePdf },
    { id: 'image_to_excel', label: '图片转Excel', icon: Image },
    { id: 'word_format', label: 'Word排版', icon: TextAlignLeft },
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
        return 'Word文档'
      case 'excel':
        return 'Excel表格'
      case 'ppt':
        return 'PPT演示文稿'
      case 'pdf':
        return 'PDF文档'
      case 'image':
        return '图片'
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
              <div className="inline-flex items-center justify-center w-14 h-14 rounded-xl bg-gradient-to-br from-purple-500 to-pink-500 shadow-lg">
                <FileDoc weight="fill" size={28} className="text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-slate-800">Office 与 Word 排版</h1>
                  <p className="text-slate-500">Word转PDF、Excel转PDF、PPT转PDF、PDF转文本、PDF转Excel、图片转Excel、Word排版</p>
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
                  点击选择{
                    activeTab === 'word_to_pdf' || activeTab === 'word_format' ? 'Word' :
                    activeTab === 'excel_to_pdf' ? 'Excel' :
                    activeTab === 'ppt_to_pdf' ? 'PPT' :
                    activeTab === 'pdf_to_txt' || activeTab === 'pdf_to_excel' ? 'PDF' :
                    '图片'
                  }文件
                </h3>
                <p className="text-sm text-slate-500">支持多选</p>
              </div>

              {filteredFiles.length > 0 && (
                <div className="mb-6">
                  <h3 className="text-sm font-medium text-slate-700 mb-3">已选择的文件 ({filteredFiles.length})</h3>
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
                    <h3 className="text-lg font-medium text-slate-800 mb-4">Word转PDF</h3>
                    <p className="text-sm text-slate-500 mb-6">将Word文档(.doc, .docx)转换为PDF格式</p>
                    <div className="mb-6 p-4 bg-purple-50 rounded-lg">
                      <p className="text-sm text-purple-700">需要安装LibreOffice</p>
                      <p className="text-xs text-purple-600 mt-1">此功能需要系统安装LibreOffice软件</p>
                    </div>
                  </>
                )}

                {activeTab === 'excel_to_pdf' && (
                  <>
                    <h3 className="text-lg font-medium text-slate-800 mb-4">Excel转PDF</h3>
                    <p className="text-sm text-slate-500 mb-6">将Excel表格(.xls, .xlsx)转换为PDF格式</p>
                    <div className="mb-6 p-4 bg-purple-50 rounded-lg">
                      <p className="text-sm text-purple-700">需要安装LibreOffice</p>
                      <p className="text-xs text-purple-600 mt-1">此功能需要系统安装LibreOffice软件</p>
                    </div>
                  </>
                )}

                {activeTab === 'ppt_to_pdf' && (
                  <>
                    <h3 className="text-lg font-medium text-slate-800 mb-4">PPT转PDF</h3>
                    <p className="text-sm text-slate-500 mb-6">将PPT演示文稿(.ppt, .pptx)转换为PDF格式</p>
                    <div className="mb-6 p-4 bg-purple-50 rounded-lg">
                      <p className="text-sm text-purple-700">需要安装LibreOffice</p>
                      <p className="text-xs text-purple-600 mt-1">此功能需要系统安装LibreOffice软件</p>
                    </div>
                  </>
                )}

                {activeTab === 'pdf_to_txt' && (
                  <>
                    <h3 className="text-lg font-medium text-slate-800 mb-4">PDF转文本</h3>
                    <p className="text-sm text-slate-500 mb-6">提取PDF文档中的文字内容，保存为TXT文件</p>
                  </>
                )}

                {activeTab === 'pdf_to_excel' && (
                  <>
                    <h3 className="text-lg font-medium text-slate-800 mb-4">PDF转Excel</h3>
                    <p className="text-sm text-slate-500 mb-6">将PDF表格转换为可编辑的Excel格式</p>
                    <div className="mb-6 p-4 bg-purple-50 rounded-lg">
                      <p className="text-sm text-purple-700">需要安装LibreOffice</p>
                      <p className="text-xs text-purple-600 mt-1">此功能需要系统安装LibreOffice软件</p>
                    </div>
                  </>
                )}

                {activeTab === 'image_to_excel' && (
                  <>
                    <h3 className="text-lg font-medium text-slate-800 mb-4">图片转Excel</h3>
                    <p className="text-sm text-slate-500 mb-6">使用OCR识别图片中的表格，转换为Excel格式</p>
                    <div className="mb-6 p-4 bg-purple-50 rounded-lg">
                      <p className="text-sm text-purple-700">需要安装Tesseract OCR</p>
                      <p className="text-xs text-purple-600 mt-1">此功能需要系统安装Tesseract OCR软件</p>
                    </div>
                  </>
                )}

                {activeTab === 'word_format' && (
                  <>
                    <h3 className="text-lg font-medium text-slate-800 mb-4">Word 一键排版</h3>
                    <p className="text-sm text-slate-500 mb-6">统一字体、字号、行距、首行缩进、标题样式</p>
                    <div className="grid grid-cols-2 gap-4 mb-6">
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">正文字体</label>
                        <select value={fmtFont} onChange={e => setFmtFont(e.target.value)} className="w-full p-2 border border-slate-300 rounded-lg">
                          <option value="宋体">宋体</option>
                          <option value="黑体">黑体</option>
                          <option value="微软雅黑">微软雅黑</option>
                          <option value="仿宋">仿宋</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">字号</label>
                        <select value={fmtFontSize} onChange={e => setFmtFontSize(e.target.value)} className="w-full p-2 border border-slate-300 rounded-lg">
                          <option value="初号">初号</option>
                          <option value="小初">小初</option>
                          <option value="一号">一号</option>
                          <option value="二号">二号</option>
                          <option value="小二">小二</option>
                          <option value="三号">三号</option>
                          <option value="小三">小三</option>
                          <option value="四号">四号</option>
                          <option value="小四">小四</option>
                          <option value="五号">五号</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">行距</label>
                        <select value={fmtLineSpacing} onChange={e => setFmtLineSpacing(Number(e.target.value))} className="w-full p-2 border border-slate-300 rounded-lg">
                          <option value={1}>1.0 倍</option>
                          <option value={1.5}>1.5 倍</option>
                          <option value={2}>2.0 倍</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">首行缩进（字符）</label>
                        <input type="number" min={0} max={4} value={fmtIndent} onChange={e => setFmtIndent(Number(e.target.value))} className="w-full p-2 border border-slate-300 rounded-lg" />
                      </div>
                    </div>
                  </>
                )}

                {/* 输出路径选择 */}
                <div className="mb-6">
                  <label className="block text-sm font-medium text-slate-700 mb-2">输出路径</label>
                  <button
                    onClick={selectOutputPath}
                    className="w-full p-4 border-2 border-dashed border-slate-300 rounded-xl hover:border-purple-400 transition-colors text-left"
                  >
                    <div className="flex items-center gap-3">
                      <FilePdf size={24} className="text-slate-400" />
                      <div>
                        <p className="font-medium text-slate-700">
                          {outputPath ? outputPath.split(/[/\\\\]/).pop() : '选择输出位置'}
                        </p>
                        <p className="text-sm text-slate-500">
                          {outputPath || '点击选择'}
                        </p>
                      </div>
                    </div>
                  </button>
                </div>

                <div className="flex items-center justify-between">
                  <div className="text-sm text-slate-500">
                    {filteredFiles.length > 0 ? <span>已选择 {filteredFiles.length} 个文件</span> : <span>请选择文件</span>}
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
                        转换中...
                      </>
                    ) : (
                      <>
                        <Download size={18} />
                        开始转换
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
                100% 本地处理
              </span>
              <span className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                文件不上传服务器
              </span>
            </div>
          </motion.div>
        </div>
      </main>
    </div>
  )
}

export default OfficeTools
