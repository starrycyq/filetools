import { useTranslation } from 'react-i18next'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { 
  ArrowLeft,
  Copy,
  Download,
  Trash,
  CheckCircle,
  FileText,
  Code,
  TextAlignLeft,
  AlignLeft,
  MagnifyingGlass,
  Swap,
  TextAa,
  Spinner,
  FileCsv,
  BookOpen
} from '@phosphor-icons/react'
import { invoke } from '@tauri-apps/api/core'
import { open, save } from '@tauri-apps/plugin-dialog'

type ToolType = 'json' | 'html' | 'markdown' | 'format' | 'csv' | 'replace' | 'merge' | 'dedup' | 'encoding' | 'count' | 'md2html' | 'html2md' | 'ebook'

export default function TextTools() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [activeTool, setActiveTool] = useState<ToolType>('json')
  const [inputText, setInputText] = useState('')
  const [outputText, setOutputText] = useState('')
  const [copied, setCopied] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [inputFile, setInputFile] = useState<string | null>(null)
  const [outputFile, setOutputFile] = useState<string | null>(null)
  
  // CSV参数
  const [delimiter, setDelimiter] = useState(',')
  
  // 查找替换参数
  const [findText, setFindText] = useState('')
  const [replaceText, setReplaceText] = useState('')
  
  // 编码转换参数
  const [fromEncoding, setFromEncoding] = useState('utf-8')
  const [toEncoding, setToEncoding] = useState('gbk')
  
  // 合并文件
  const [mergeFiles, setMergeFiles] = useState<string[]>([])

  const tools = [
    { id: 'json' as ToolType, icon: Code, label: t('textTools.tools.json'), color: 'blue' },
    { id: 'html' as ToolType, icon: FileText, label: t('textTools.tools.html'), color: 'orange' },
    { id: 'markdown' as ToolType, icon: TextAlignLeft, label: t('textTools.tools.markdown'), color: 'purple' },
    { id: 'format' as ToolType, icon: AlignLeft, label: t('textTools.tools.format'), color: 'green' },
    { id: 'csv' as ToolType, icon: FileCsv, label: t('textTools.tools.csv'), color: 'teal' },
    { id: 'replace' as ToolType, icon: MagnifyingGlass, label: t('textTools.tools.replace'), color: 'rose' },
    { id: 'merge' as ToolType, icon: FileText, label: t('textTools.tools.merge'), color: 'amber' },
    { id: 'dedup' as ToolType, icon: Trash, label: t('textTools.tools.dedup'), color: 'red' },
    { id: 'encoding' as ToolType, icon: Swap, label: t('textTools.tools.encoding'), color: 'indigo' },
    { id: 'count' as ToolType, icon: TextAa, label: t('textTools.tools.count'), color: 'slate' },
    { id: 'md2html' as ToolType, icon: Code, label: t('textTools.tools.md2html'), color: 'blue' },
    { id: 'html2md' as ToolType, icon: FileText, label: t('textTools.tools.html2md'), color: 'orange' },
    { id: 'ebook' as ToolType, icon: BookOpen, label: t('textTools.tools.ebook'), color: 'teal' },
  ]

  const selectInputFile = async () => {
    try {
      const extensions: Record<ToolType, string[]> = {
        json: ['json'],
        html: ['html', 'htm'],
        markdown: ['md', 'txt'],
        format: ['txt'],
        csv: ['csv', 'tsv'],
        replace: ['txt', 'md', 'html', 'css', 'js', 'json'],
        merge: ['txt', 'md', 'html', 'css', 'js', 'json', 'xml', 'csv'],
        dedup: ['txt'],
        encoding: ['txt', 'md', 'html', 'css', 'js', 'json', 'xml', 'csv'],
        count: ['txt', 'md', 'html'],
        md2html: ['md'],
        html2md: ['html', 'htm'],
        ebook: ['epub', 'mobi', 'azw3', 'txt']
      }
      
      const selected = await open({
        filters: [{
          name: t('textTools.filterText'),
          extensions: extensions[activeTool]
        }]
      })
      if (selected) {
        setInputFile(selected as string)
        setOutputText('')
      }
    } catch (e) {
      console.error('选择文件失败:', e)
    }
  }

  const selectOutputFile = async () => {
    try {
      const selected = await save({
        filters: [{
          name: t('textTools.filterOutput'),
          extensions: ['txt', 'json', 'html', 'md', 'epub', 'mobi', 'azw3', 'docx']
        }]
      })
      if (selected) {
        setOutputFile(selected as string)
      }
    } catch (e) {
      console.error('选择输出文件失败:', e)
    }
  }

  const addMergeFile = async () => {
    try {
      const selected = await open({
        multiple: true,
        filters: [{
          name: t('textTools.filterText'),
          extensions: ['txt', 'md', 'html', 'css', 'js', 'json', 'xml', 'csv']
        }]
      })
      if (selected) {
        setMergeFiles([...mergeFiles, ...(selected as string[])])
      }
    } catch (e) {
      console.error('添加文件失败:', e)
    }
  }

  const removeMergeFile = (index: number) => {
    setMergeFiles(mergeFiles.filter((_, i) => i !== index))
  }

  const formatJson = () => {
    try {
      const parsed = JSON.parse(inputText)
      setOutputText(JSON.stringify(parsed, null, 2))
    } catch (e: unknown) {
      setOutputText(t('textTools.errMsg', { msg: (e as Error).message }))
    }
  }

  const formatHtml = () => {
    try {
      let formatted = inputText
      let indent = 0
      let result = ''
      
      for (let i = 0; i < formatted.length; i++) {
        const char = formatted[i]
        if (char === '<') {
          if (formatted[i + 1] === '/') {
            indent--
            result += '\n' + '  '.repeat(Math.max(0, indent))
          } else {
            result += '\n' + '  '.repeat(indent)
            indent++
          }
        }
        result += char
      }
      
      setOutputText(result.trim())
    } catch (e: unknown) {
      setOutputText(t('textTools.errMsg', { msg: (e as Error).message }))
    }
  }

  const generateMarkdown = () => {
    try {
      let lines = inputText.split('\n')
      let markdown = ''
      let inCodeBlock = false
      let inList = false
      
      for (let i = 0; i < lines.length; i++) {
        let line = lines[i].trim()
        
        if (line.startsWith('```')) {
          inCodeBlock = !inCodeBlock
          markdown += line + '\n'
          continue
        }
        
        if (inCodeBlock) {
          markdown += lines[i] + '\n'
          continue
        }
        
        if (line.match(/^#{1,6}\s+/)) {
          markdown += line + '\n\n'
          continue
        }
        
        if (line.match(/^[\-\*\+]\s+/) || line.match(/^\d+\.\s+/)) {
          markdown += line + '\n'
          inList = true
          continue
        }
        
        if (line.startsWith('>')) {
          markdown += line + '\n'
          continue
        }
        
        if (line === '') {
          if (inList) {
            markdown += '\n'
            inList = false
          } else {
            markdown += '\n'
          }
          continue
        }
        
        if (!inList) {
          markdown += line + '\n\n'
        } else {
          markdown += line + '\n'
        }
      }
      
      markdown = markdown.replace(/\n{3,}/g, '\n\n').trim()
      setOutputText(markdown)
    } catch (e: unknown) {
      setOutputText(t('textTools.errMsg', { msg: (e as Error).message }))
    }
  }

  const formatText = () => {
    try {
      let text = inputText
      text = text.replace(/\s+/g, ' ').trim()
      text = text.replace(/\s*([,;:!?])\s*/g, '$1 ')
      text = text.replace(/\s*\.\s*/g, '. ')
      text = text.replace(/\s*\n\s*/g, '\n')
      text = text.replace(/(^|[.!?]\s+)([a-z])/g, (_match, p1, p2) => p1 + p2.toUpperCase())
      setOutputText(text)
    } catch (e: unknown) {
      setOutputText(t('textTools.errMsg', { msg: (e as Error).message }))
    }
  }

  const countWords = async () => {
    if (inputFile) {
      try {
        const result = await invoke<string>('count_words', {
          inputPath: inputFile
        })
        setOutputText(result)
      } catch (e: unknown) {
        setOutputText(t('textTools.errMsg', { msg: e }))
      }
    } else if (inputText) {
      const text = inputText
      const charCount = text.length
      const wordCount = text.split(/\s+/).filter(w => w).length
      const lineCount = text.split('\n').length
      const chineseCharCount = (text.match(/[\u4e00-\u9fff]/g) || []).length
      
      setOutputText(
        `${t('textTools.countChars')}: ${charCount}\n` +
        `${t('textTools.countWords')}: ${wordCount}\n` +
        `${t('textTools.countLines')}: ${lineCount}\n` +
        `${t('textTools.countChinese')}: ${chineseCharCount}\n` +
        `${t('textTools.countBytes')}: ${new Blob([text]).size}`
      )
    } else {
      setOutputText(t('textTools.errNoInput'))
    }
  }

  const processText = async () => {
    setProcessing(true)
    setOutputText('')

    try {
      switch (activeTool) {
        case 'json':
          formatJson()
          break
        case 'html':
          formatHtml()
          break
        case 'markdown':
          generateMarkdown()
          break
        case 'format':
          formatText()
          break
        case 'count':
          await countWords()
          break
        case 'csv':
          if (inputFile && outputFile) {
            const result = await invoke<string>('parse_csv', {
              inputPath: inputFile,
              delimiter
            })
            setOutputText(result)
          } else if (inputText) {
            // 直接处理文本中的CSV
            const lines = inputText.split('\n')
            const result = lines.map((line, i) => {
              const cols = line.split(delimiter)
              return t('textTools.csvLine', { index: i + 1, text: cols.join(' | ') })
            }).join('\n')
            setOutputText(result)
          }
          break
        case 'replace':
          if (inputFile && outputFile) {
            const result = await invoke<string>('batch_find_replace', {
              inputPath: inputFile,
              outputPath: outputFile,
              find: findText,
              replace: replaceText
            })
            setOutputText(result)
          } else if (inputText && findText) {
            const escaped = findText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
            const regex = new RegExp(escaped, 'g')
            const count = (inputText.match(regex) || []).length
            const newText = inputText.replace(regex, replaceText)
            setOutputText(newText)
            setOutputText(prev => prev + `\n\n${t('textTools.replacedCount', { count })}`)
          }
          break
        case 'merge':
          if (mergeFiles.length >= 2 && outputFile) {
            const result = await invoke<string>('merge_documents', {
              files: mergeFiles,
              outputPath: outputFile
            })
            setOutputText(result)
          }
          break
        case 'dedup':
          if (inputFile && outputFile) {
            const result = await invoke<string>('remove_duplicates', {
              inputPath: inputFile,
              outputPath: outputFile
            })
            setOutputText(result)
          } else if (inputText) {
            const lines = inputText.split('\n')
            const unique = [...new Set(lines)]
            const removed = lines.length - unique.length
            setOutputText(unique.join('\n'))
            setOutputText(prev => prev + `\n\n${t('textTools.dedupRemoved', { count: removed })}`)
          }
          break
        case 'encoding':
          if (inputFile && outputFile) {
            const result = await invoke<string>('convert_encoding', {
              inputPath: inputFile,
              outputPath: outputFile,
              fromEncoding,
              toEncoding
            })
            setOutputText(result)
          }
          break
        case 'md2html':
          if (inputFile && outputFile) {
            const result = await invoke<string>('markdown_to_html', {
              inputPath: inputFile,
              outputPath: outputFile
            })
            setOutputText(result)
          }
          break
        case 'html2md':
          if (inputFile && outputFile) {
            const result = await invoke<string>('html_to_markdown', {
              inputPath: inputFile,
              outputPath: outputFile
            })
            setOutputText(result)
          }
          break
        case 'ebook':
          if (inputFile && outputFile) {
            const result = await invoke<string>('convert_ebook', {
              inputPath: inputFile,
              outputPath: outputFile
            })
            setOutputText(result)
          }
          break
      }
    } catch (e: unknown) {
      setOutputText(t('textTools.errMsg', { msg: e }))
    } finally {
      setProcessing(false)
    }
  }

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(outputText)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch (e) {
      console.error('复制失败:', e)
    }
  }

  const downloadText = () => {
    const extensions: Record<ToolType, string> = {
      json: 'json',
      html: 'html',
      markdown: 'md',
      format: 'txt',
      csv: 'csv',
      replace: 'txt',
      merge: 'txt',
      dedup: 'txt',
        encoding: 'txt',
        count: 'txt',
        md2html: 'html',
        html2md: 'md',
        ebook: 'txt'
      }
    const blob = new Blob([outputText], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `result.${extensions[activeTool]}`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const clearAll = () => {
    setInputText('')
    setOutputText('')
    setInputFile(null)
    setMergeFiles([])
  }

  const needsFileInput = ['csv', 'replace', 'merge', 'dedup', 'encoding', 'md2html', 'html2md', 'ebook'].includes(activeTool)

  const outputIsError = outputText.startsWith(t('textTools.errPrefix'))

  const inputPlaceholder =
    activeTool === 'json'
      ? t('textTools.phJson')
      : activeTool === 'html'
      ? t('textTools.phHtml')
      : activeTool === 'markdown'
      ? t('textTools.phMarkdown')
      : activeTool === 'count'
      ? t('textTools.phCount')
      : t('textTools.phDefault')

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
          <h1 className="text-lg font-bold text-slate-800">{t('textTools.title')}</h1>
          <div className="w-16"></div>
        </div>
      </header>

      <main className="px-6 py-8">
        <div className="max-w-6xl mx-auto">
          {/* 工具选择 */}
          <div className="flex flex-wrap gap-3 mb-8">
            {tools.map((tool) => {
              const Icon = tool.icon
              return (
                <button
                  key={tool.id}
                  onClick={() => setActiveTool(tool.id)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg border-2 transition-all ${
                    activeTool === tool.id
                      ? 'border-blue-500 bg-blue-50 text-blue-700'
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
              {activeTool === 'json' && t('textTools.descs.json')}
              {activeTool === 'html' && t('textTools.descs.html')}
              {activeTool === 'markdown' && t('textTools.descs.markdown')}
              {activeTool === 'format' && t('textTools.descs.format')}
              {activeTool === 'csv' && t('textTools.descs.csv')}
              {activeTool === 'replace' && t('textTools.descs.replace')}
              {activeTool === 'merge' && t('textTools.descs.merge')}
              {activeTool === 'dedup' && t('textTools.descs.dedup')}
              {activeTool === 'encoding' && t('textTools.descs.encoding')}
              {activeTool === 'count' && t('textTools.descs.count')}
              {activeTool === 'md2html' && t('textTools.descs.md2html')}
              {activeTool === 'html2md' && t('textTools.descs.html2md')}
              {activeTool === 'ebook' && t('textTools.descs.ebook')}
            </p>
          </div>

          {/* 文件选择（需要文件输入的工具） */}
          {needsFileInput && (
            <div className="mb-6 p-6 bg-white rounded-2xl border border-slate-200">
              <h3 className="font-semibold text-slate-800 mb-4">{t('textTools.fileSectionTitle')}</h3>
              
              {activeTool === 'merge' ? (
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <label className="block text-sm font-medium text-slate-700">{t('textTools.mergeFilesLabel')}</label>
                    <button
                      onClick={addMergeFile}
                      className="flex items-center gap-1 text-sm text-blue-600 hover:text-blue-700"
                    >
                      <FileText size={16} />
                      {t('textTools.addFile')}
                    </button>
                  </div>
                  
                  <div className="space-y-2 mb-6">
                    {mergeFiles.map((file, index) => (
                      <div key={index} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                        <div className="flex items-center gap-2">
                          <FileText size={16} className="text-slate-400" />
                          <span className="text-sm text-slate-700">{file.split(/[/\\]/).pop()}</span>
                        </div>
                        <button
                          onClick={() => removeMergeFile(index)}
                          className="text-red-500 hover:text-red-600"
                        >
                          <Trash size={16} />
                        </button>
                      </div>
                    ))}
                    
                    {mergeFiles.length === 0 && (
                      <div className="p-4 border-2 border-dashed border-slate-300 rounded-xl text-center text-slate-500">
                        {t('textTools.mergeEmptyHint')}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="grid md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">{t('textTools.inputFileLabel')}</label>
                    <button
                      onClick={selectInputFile}
                      className="w-full p-4 border-2 border-dashed border-slate-300 rounded-xl hover:border-blue-500 transition-colors text-left"
                    >
                      <div className="flex items-center gap-3">
                        <FileText size={24} className="text-slate-400" />
                        <div>
                          <p className="font-medium text-slate-700">
                            {inputFile ? inputFile.split(/[/\\]/).pop() : t('common.selectFile')}
                          </p>
                          <p className="text-sm text-slate-500">
                            {inputFile || t('textTools.inputClickHint')}
                          </p>
                        </div>
                      </div>
                    </button>
                  </div>
                </div>
              )}

              {/* 输出文件选择 */}
              {activeTool !== 'count' && (
                <div className="mt-4">
                  <label className="block text-sm font-medium text-slate-700 mb-2">{t('textTools.outputFileLabel')}</label>
                  <button
                    onClick={selectOutputFile}
                    className="w-full p-4 border-2 border-dashed border-slate-300 rounded-xl hover:border-blue-500 transition-colors text-left"
                  >
                    <div className="flex items-center gap-3">
                      <FileText size={24} className="text-slate-400" />
                      <div>
                        <p className="font-medium text-slate-700">
                          {outputFile ? outputFile.split(/[/\\]/).pop() : t('common.selectOutput')}
                        </p>
                        <p className="text-sm text-slate-500">
                          {outputFile || t('textTools.outputClickHint')}
                        </p>
                      </div>
                    </div>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* 参数配置 */}
          {activeTool === 'csv' && (
            <div className="mb-6 p-4 bg-white rounded-xl border border-slate-200">
              <label className="block text-sm font-medium text-slate-700 mb-2">{t('textTools.delimiterLabel')}</label>
              <select
                value={delimiter}
                onChange={(e) => setDelimiter(e.target.value)}
                className="w-full p-2 border border-slate-200 rounded-lg"
              >
                <option value=",">{t('textTools.delimComma')}</option>
                <option value="&#9;">{t('textTools.delimTab')}</option>
                <option value=";">{t('textTools.delimSemicolon')}</option>
                <option value="|">{t('textTools.delimPipe')}</option>
              </select>
            </div>
          )}

          {activeTool === 'replace' && (
            <div className="mb-6 p-4 bg-white rounded-xl border border-slate-200">
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">{t('textTools.findLabel')}</label>
                  <input
                    type="text"
                    value={findText}
                    onChange={(e) => setFindText(e.target.value)}
                    placeholder={t('textTools.findPlaceholder')}
                    className="w-full p-2 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">{t('textTools.replaceLabel')}</label>
                  <input
                    type="text"
                    value={replaceText}
                    onChange={(e) => setReplaceText(e.target.value)}
                    placeholder={t('textTools.replacePlaceholder')}
                    className="w-full p-2 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>
            </div>
          )}

          {activeTool === 'encoding' && (
            <div className="mb-6 p-4 bg-white rounded-xl border border-slate-200">
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">{t('textTools.fromEncodingLabel')}</label>
                  <select
                    value={fromEncoding}
                    onChange={(e) => setFromEncoding(e.target.value)}
                    className="w-full p-2 border border-slate-200 rounded-lg"
                  >
                    <option value="utf-8">UTF-8</option>
                    <option value="gbk">GBK</option>
                    <option value="gb2312">GB2312</option>
                    <option value="gb18030">GB18030</option>
                    <option value="big5">Big5</option>
                    <option value="shift_jis">Shift-JIS</option>
                    <option value="euc-jp">EUC-JP</option>
                    <option value="euc-kr">EUC-KR</option>
                    <option value="iso-8859-1">ISO-8859-1</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">{t('textTools.toEncodingLabel')}</label>
                  <select
                    value={toEncoding}
                    onChange={(e) => setToEncoding(e.target.value)}
                    className="w-full p-2 border border-slate-200 rounded-lg"
                  >
                    <option value="utf-8">UTF-8</option>
                    <option value="gbk">GBK</option>
                    <option value="gb2312">GB2312</option>
                    <option value="gb18030">GB18030</option>
                    <option value="big5">Big5</option>
                    <option value="shift_jis">Shift-JIS</option>
                    <option value="euc-jp">EUC-JP</option>
                    <option value="euc-kr">EUC-KR</option>
                    <option value="iso-8859-1">ISO-8859-1</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* 输入输出区域（文本模式） */}
          {!needsFileInput && (
            <div className="grid md:grid-cols-2 gap-6">
              {/* 输入区域 */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <label className="text-sm font-medium text-slate-700">{t('textTools.inputLabel')}</label>
                  <button
                    onClick={clearAll}
                    className="text-sm text-slate-500 hover:text-red-500 flex items-center gap-1"
                  >
                    <Trash size={14} />
                    {t('common.clear')}
                  </button>
                </div>
                <textarea
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder={inputPlaceholder}
                  className="w-full h-80 p-4 border border-slate-200 rounded-xl resize-none focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 font-mono text-sm"
                />
              </div>

              {/* 输出区域 */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <label className="text-sm font-medium text-slate-700">{t('textTools.outputLabel')}</label>
                  <div className="flex items-center gap-2">
                    <AnimatePresence>
                      {copied && (
                        <motion.span
                          initial={{ opacity: 0, scale: 0.8 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.8 }}
                          className="text-sm text-green-600 flex items-center gap-1"
                        >
                          <CheckCircle size={14} />
                          {t('textTools.copied')}
                        </motion.span>
                      )}
                    </AnimatePresence>
                    <button
                      onClick={copyToClipboard}
                      disabled={!outputText}
                      className="text-sm text-slate-500 hover:text-blue-500 flex items-center gap-1 disabled:opacity-50"
                    >
                      <Copy size={14} />
                      {t('common.copy')}
                    </button>
                    <button
                      onClick={downloadText}
                      disabled={!outputText}
                      className="text-sm text-slate-500 hover:text-green-500 flex items-center gap-1 disabled:opacity-50"
                    >
                      <Download size={14} />
                      {t('common.download')}
                    </button>
                  </div>
                </div>
                <textarea
                  value={outputText}
                  readOnly
                  placeholder={t('textTools.outputPlaceholder')}
                  className="w-full h-80 p-4 border border-slate-200 rounded-xl resize-none bg-slate-50 font-mono text-sm"
                />
              </div>
            </div>
          )}

          {/* 处理按钮 */}
          <button
            onClick={processText}
            disabled={
              needsFileInput 
                ? (activeTool === 'merge' ? mergeFiles.length < 2 || !outputFile : !inputFile || !outputFile)
                : !inputText.trim()
              || processing
            }
            className="mt-6 w-full py-4 bg-blue-500 text-white rounded-xl font-medium hover:bg-blue-600 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
          >
            {processing ? (
              <>
                <Spinner size={20} className="animate-spin" />
                {t('common.processing')}
              </>
            ) : (
              <>
                <FileText size={20} />
                {activeTool === 'json' && t('textTools.actions.json')}
                {activeTool === 'html' && t('textTools.actions.html')}
                {activeTool === 'markdown' && t('textTools.actions.markdown')}
                {activeTool === 'format' && t('textTools.actions.format')}
                {activeTool === 'csv' && t('textTools.actions.csv')}
                {activeTool === 'replace' && t('textTools.actions.replace')}
                {activeTool === 'merge' && t('textTools.actions.merge')}
                {activeTool === 'dedup' && t('textTools.actions.dedup')}
                {activeTool === 'encoding' && t('textTools.actions.encoding')}
                {activeTool === 'md2html' && t('textTools.actions.md2html')}
                {activeTool === 'html2md' && t('textTools.actions.html2md')}
                {activeTool === 'ebook' && t('textTools.actions.ebook')}
                {activeTool === 'count' && t('textTools.actions.count')}
              </>
            )}
          </button>

          {/* 文件模式的结果显示 */}
          {needsFileInput && outputText && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`mt-6 p-4 rounded-xl ${
                outputIsError 
                  ? 'bg-red-50 border border-red-200 text-red-700'
                  : 'bg-green-50 border border-green-200 text-green-700'
              }`}
            >
              <div className="flex items-center gap-2">
                {outputIsError ? (
                  <Trash size={20} />
                ) : (
                  <CheckCircle size={20} />
                )}
                <span>{outputText}</span>
              </div>
            </motion.div>
          )}

          {/* 使用说明 */}
          <div className="mt-8 p-6 bg-gradient-to-r from-blue-50 to-cyan-50 rounded-2xl border border-blue-200">
            <h3 className="font-semibold text-slate-800 mb-4">{t('textTools.guideTitle')}</h3>
            <div className="grid md:grid-cols-2 gap-6">
              <div>
                <h4 className="text-sm font-medium text-slate-700 mb-2">{t('textTools.guideOnlineTitle')}</h4>
                <ul className="text-sm text-slate-600 space-y-1">
                  <li>• {t('textTools.guideOnline1')}</li>
                  <li>• {t('textTools.guideOnline2')}</li>
                  <li>• {t('textTools.guideOnline3')}</li>
                  <li>• {t('textTools.guideOnline4')}</li>
                  <li>• {t('textTools.guideOnline5')}</li>
                  <li>• {t('textTools.guideOnline6')}</li>
                  <li>• {t('textTools.guideOnline7')}</li>
                </ul>
              </div>
              <div>
                <h4 className="text-sm font-medium text-slate-700 mb-2">{t('textTools.guideFileTitle')}</h4>
                <ul className="text-sm text-slate-600 space-y-1">
                  <li>• {t('textTools.guideFile1')}</li>
                  <li>• {t('textTools.guideFile2')}</li>
                  <li>• {t('textTools.guideFile3')}</li>
                  <li>• {t('textTools.guideFile4')}</li>
                  <li>• {t('textTools.guideFile5')}</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
