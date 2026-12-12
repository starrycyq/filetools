import { useTranslation } from 'react-i18next'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { invoke } from '@tauri-apps/api/core'
import { open, save } from '@tauri-apps/plugin-dialog'
import { motion } from 'framer-motion'
import {
  ArrowLeft,
  Globe,
  FileText,
  Spinner,
  CheckCircle,
  FilePdf,
  Camera,
  VideoCamera,
  FilmSlate,
} from '@phosphor-icons/react'

type Theme = 'dark' | 'light' | 'academic' | 'vintage'
type Tab = 'text_to_webpage' | 'webpage_to_pdf' | 'html_to_image' | 'html_to_video' | 'slides_to_video'

const themes: { id: Theme; name: string; desc: string; colors: string }[] = [
  { id: 'dark', name: '深色学术', desc: '深蓝背景，适合技术文档', colors: 'from-indigo-500 to-purple-500' },
  { id: 'light', name: '简洁白净', desc: '白底黑字，大留白', colors: 'from-slate-400 to-slate-600' },
  { id: 'academic', name: '学术论文', desc: '牛皮纸色调，衬线字体', colors: 'from-amber-500 to-orange-500' },
  { id: 'vintage', name: '复古书卷', desc: '古典排版，书卷气息', colors: 'from-yellow-600 to-amber-700' },
]

const tabs: { id: Tab; name: string; icon: typeof Globe; desc: string }[] = [
  { id: 'text_to_webpage', name: '文本转网页', icon: Globe, desc: '纯文本 → HTML' },
  { id: 'webpage_to_pdf', name: '网页转PDF', icon: FilePdf, desc: 'HTML → PDF' },
  { id: 'html_to_image', name: '网页截图', icon: Camera, desc: 'HTML → PNG' },
  { id: 'html_to_video', name: 'HTML转视频', icon: VideoCamera, desc: 'HTML → MP4（动态录制）' },
  { id: 'slides_to_video', name: '幻灯片视频', icon: FilmSlate, desc: '多 HTML → MP4' },
]

export default function WebpageTools() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState<Tab>('text_to_webpage')
  const [inputFile, setInputFile] = useState<string | null>(null)
  const [inputFiles, setInputFiles] = useState<string[]>([])
  const [outputFile, setOutputFile] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [author, setAuthor] = useState('')
  const [theme, setTheme] = useState<Theme>('academic')
  const [toc, setToc] = useState(true)
  const [imgWidth, setImgWidth] = useState('1200')
  const [imgHeight, setImgHeight] = useState('800')
  const [videoWidth, setVideoWidth] = useState('1280')
  const [videoHeight, setVideoHeight] = useState('720')
  const [duration, setDuration] = useState('5')
  const [audioFile, setAudioFile] = useState<string | null>(null)
  const [processing, setProcessing] = useState(false)
  const [result, setResult] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const selectInput = async (exts: string[]) => {
    const selected = await open({
      filters: [{ name: '文件', extensions: exts }]
    })
    if (selected) {
      setInputFile(selected as string)
      if (activeTab === 'text_to_webpage' && !title) {
        const name = (selected as string).split(/[/\\]/).pop()?.replace(/\.[^.]+$/, '') || ''
        setTitle(name)
      }
    }
  }

  const selectMultipleInputs = async (exts: string[]) => {
    const selected = await open({
      multiple: true,
      filters: [{ name: '文件', extensions: exts }]
    })
    if (selected) {
      setInputFiles(selected as string[])
    }
  }

  const selectOutput = async (exts: string[]) => {
    const selected = await save({
      filters: [{ name: '输出文件', extensions: exts }]
    })
    if (selected) setOutputFile(selected as string)
  }

  const process = async () => {
    if (activeTab === 'slides_to_video') {
      if (inputFiles.length === 0 || !outputFile) return
    } else {
      if (!inputFile || !outputFile) return
    }
    if (activeTab === 'text_to_webpage' && !title) return
    setProcessing(true)
    setError(null)
    setResult(null)
    try {
      let res: string
      if (activeTab === 'text_to_webpage') {
        res = await invoke<string>('text_to_webpage', {
          inputPath: inputFile,
          outputPath: outputFile,
          title,
          author: author || '未知作者',
          theme,
          toc,
        })
      } else if (activeTab === 'webpage_to_pdf') {
        res = await invoke<string>('webpage_to_pdf', {
          inputPath: inputFile,
          outputPath: outputFile,
        })
      } else if (activeTab === 'html_to_image') {
        res = await invoke<string>('html_to_image', {
          inputPath: inputFile,
          outputPath: outputFile,
          width: parseInt(imgWidth) || 1200,
          height: parseInt(imgHeight) || 800,
        })
      } else if (activeTab === 'html_to_video') {
        res = await invoke<string>('html_to_video', {
          inputPath: inputFile,
          outputPath: outputFile,
          durationSec: parseFloat(duration) || 5.0,
          width: parseInt(videoWidth) || 1280,
          height: parseInt(videoHeight) || 720,
          audioPath: audioFile || '',
        })
      } else {
        // slides_to_video
        res = await invoke<string>('slides_to_video', {
          inputPaths: inputFiles,
          outputPath: outputFile,
          durationSec: parseFloat(duration) || 5.0,
          width: parseInt(videoWidth) || 1280,
          height: parseInt(videoHeight) || 720,
          audioPath: audioFile || '',
        })
      }
      setResult(res)
    } catch (e: unknown) {
      setError(String(e))
    } finally {
      setProcessing(false)
    }
  }

  const inputExts = activeTab === 'text_to_webpage'
    ? ['txt', 'md', 'text']
    : ['html', 'htm']

  const outputExts = activeTab === 'text_to_webpage'
    ? ['html']
    : activeTab === 'webpage_to_pdf'
    ? ['pdf']
    : activeTab === 'html_to_image'
    ? ['png']
    : ['mp4']

  const canProcess = processing ? false :
    (activeTab === 'slides_to_video'
      ? inputFiles.length > 0 && outputFile
      : inputFile && outputFile && (activeTab !== 'text_to_webpage' || title))

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
      <header className="px-6 py-4 border-b border-slate-200 bg-white sticky top-0 z-10">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <button onClick={() => navigate('/')} className="flex items-center gap-2 text-slate-600 hover:text-slate-900 transition-colors">
            <ArrowLeft size={20} />
            <span className="font-medium">返回首页</span>
          </button>
          <h1 className="text-lg font-bold text-slate-800">网页工具箱</h1>
          <div className="w-16"></div>
        </div>
      </header>

      <main className="px-6 py-8">
        <div className="max-w-5xl mx-auto space-y-6">
          {/* Tab 切换 */}
          <div className="bg-white rounded-2xl border border-slate-200 p-2 flex flex-wrap gap-2">
            {tabs.map(tab => {
              const Icon = tab.icon
              return (
                <button
                  key={tab.id}
                  onClick={() => { setActiveTab(tab.id); setInputFile(null); setInputFiles([]); setOutputFile(null); setResult(null); setError(null) }}
                  className={`flex-1 min-w-[160px] p-3 rounded-xl transition-all flex items-center gap-2 ${
                    activeTab === tab.id
                      ? 'bg-blue-500 text-white shadow-md'
                      : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Icon size={20} />
                  <div className="text-left">
                    <div className="font-medium text-sm">{tab.name}</div>
                    <div className={`text-xs ${activeTab === tab.id ? 'text-blue-100' : 'text-slate-400'}`}>{tab.desc}</div>
                  </div>
                </button>
              )
            })}
          </div>

          {/* 文本转网页 - 主题选择 */}
          {activeTab === 'text_to_webpage' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6">
              <h2 className="font-semibold text-slate-800 mb-4">选择主题</h2>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {themes.map(t => (
                  <button
                    key={t.id}
                    onClick={() => setTheme(t.id)}
                    className={`p-4 rounded-xl border-2 transition-all text-left ${
                      theme === t.id
                        ? 'border-blue-500 bg-blue-50 shadow-md'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className={`w-10 h-10 rounded-lg bg-gradient-to-br ${t.colors} mb-3`}></div>
                    <div className="font-medium text-slate-800 text-sm">{t.name}</div>
                    <div className="text-xs text-slate-500 mt-1">{t.desc}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 参数配置 */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6">
            <h2 className="font-semibold text-slate-800 mb-4">参数配置</h2>

            {activeTab === 'text_to_webpage' && (
              <>
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">页面标题 *</label>
                    <input
                      type="text"
                      value={title}
                      onChange={e => setTitle(e.target.value)}
                      placeholder="输入网页标题"
                      className="w-full p-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">作者</label>
                    <input
                      type="text"
                      value={author}
                      onChange={e => setAuthor(e.target.value)}
                      placeholder="输入作者名（可选）"
                      className="w-full p-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    />
                  </div>
                </div>
                <div className="mt-4 flex items-center gap-3">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={toc}
                      onChange={e => setToc(e.target.checked)}
                      className="w-4 h-4 rounded border-slate-300 text-blue-600"
                    />
                    <span className="text-sm text-slate-700">自动生成目录</span>
                  </label>
                </div>
              </>
            )}

            {activeTab === 'html_to_image' && (
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">截图宽度</label>
                  <input
                    type="number"
                    value={imgWidth}
                    onChange={e => setImgWidth(e.target.value)}
                    className="w-full p-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">截图高度</label>
                  <input
                    type="number"
                    value={imgHeight}
                    onChange={e => setImgHeight(e.target.value)}
                    className="w-full p-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>
              </div>
            )}

            {(activeTab === 'html_to_video' || activeTab === 'slides_to_video') && (
              <>
                <div className="grid md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">每页时长（秒）</label>
                    <input
                      type="number"
                      step="0.5"
                      value={duration}
                      onChange={e => setDuration(e.target.value)}
                      className="w-full p-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">视频宽度</label>
                    <input
                      type="number"
                      value={videoWidth}
                      onChange={e => setVideoWidth(e.target.value)}
                      className="w-full p-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">视频高度</label>
                    <input
                      type="number"
                      value={videoHeight}
                      onChange={e => setVideoHeight(e.target.value)}
                      className="w-full p-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    />
                  </div>
                </div>
                <div className="mt-4">
                  <label className="block text-sm font-medium text-slate-700 mb-1">背景音频（可选）</label>
                  <button
                    onClick={async () => {
                      const sel = await open({ filters: [{ name: '音频', extensions: ['mp3', 'wav', 'm4a', 'aac'] }] })
                      if (sel) setAudioFile(sel as string)
                    }}
                    className="w-full p-3 border border-slate-200 rounded-lg hover:border-blue-500 transition-colors text-left text-sm text-slate-600"
                  >
                    {audioFile ? audioFile.split(/[/\\]/).pop() : '选择音频文件（可选）'}
                  </button>
                </div>
              </>
            )}

            {activeTab === 'webpage_to_pdf' && (
              <p className="text-sm text-slate-500">将 HTML 网页转为 PDF 文件，使用无头浏览器渲染，保留完整样式。</p>
            )}
          </div>

          {/* 文件选择 */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6">
            <h2 className="font-semibold text-slate-800 mb-4">文件选择</h2>
            {activeTab === 'slides_to_video' ? (
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">输入文件（可多选）*</label>
                  <button
                    onClick={() => selectMultipleInputs(inputExts)}
                    className="w-full p-4 border-2 border-dashed border-slate-300 rounded-xl hover:border-blue-500 transition-colors text-left"
                  >
                    <div className="flex items-center gap-3">
                      <FileText size={24} className="text-slate-400" />
                      <div>
                        <p className="font-medium text-slate-700 text-sm">
                          {inputFiles.length > 0 ? `已选 ${inputFiles.length} 个文件` : '选择多个 HTML 文件'}
                        </p>
                        <p className="text-xs text-slate-500">支持 {inputExts.map(e => '.' + e).join(' ')}</p>
                      </div>
                    </div>
                  </button>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">输出文件 *</label>
                  <button
                    onClick={() => selectOutput(outputExts)}
                    className="w-full p-4 border-2 border-dashed border-slate-300 rounded-xl hover:border-blue-500 transition-colors text-left"
                  >
                    <div className="flex items-center gap-3">
                      <VideoCamera size={24} className="text-slate-400" />
                      <div>
                        <p className="font-medium text-slate-700 text-sm">
                          {outputFile ? outputFile.split(/[/\\]/).pop() : '选择输出位置'}
                        </p>
                        <p className="text-xs text-slate-500">输出 .{outputExts[0]} 文件</p>
                      </div>
                    </div>
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">输入文件 *</label>
                  <button
                    onClick={() => selectInput(inputExts)}
                    className="w-full p-4 border-2 border-dashed border-slate-300 rounded-xl hover:border-blue-500 transition-colors text-left"
                  >
                    <div className="flex items-center gap-3">
                      <FileText size={24} className="text-slate-400" />
                      <div>
                        <p className="font-medium text-slate-700 text-sm">
                          {inputFile ? inputFile.split(/[/\\]/).pop() : '选择输入文件'}
                        </p>
                        <p className="text-xs text-slate-500">支持 {inputExts.map(e => '.' + e).join(' ')}</p>
                      </div>
                    </div>
                  </button>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">输出文件 *</label>
                  <button
                    onClick={() => selectOutput(outputExts)}
                    className="w-full p-4 border-2 border-dashed border-slate-300 rounded-xl hover:border-blue-500 transition-colors text-left"
                  >
                    <div className="flex items-center gap-3">
                      {activeTab === 'webpage_to_pdf' ? (
                        <FilePdf size={24} className="text-slate-400" />
                      ) : activeTab === 'html_to_image' ? (
                        <Camera size={24} className="text-slate-400" />
                      ) : activeTab === 'html_to_video' ? (
                        <VideoCamera size={24} className="text-slate-400" />
                      ) : (
                        <Globe size={24} className="text-slate-400" />
                      )}
                      <div>
                        <p className="font-medium text-slate-700 text-sm">
                          {outputFile ? outputFile.split(/[/\\]/).pop() : '选择输出位置'}
                        </p>
                        <p className="text-xs text-slate-500">输出 .{outputExts[0]} 文件</p>
                      </div>
                    </div>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 处理按钮 */}
          <button
            onClick={process}
            disabled={!canProcess}
            className="w-full py-4 bg-blue-500 text-white rounded-xl font-medium hover:bg-blue-600 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
          >
            {processing ? (
              <><Spinner size={20} className="animate-spin" /> 处理中...</>
            ) : (
              <>
                {activeTab === 'text_to_webpage' && <><Globe size={20} /> 生成网页</>}
                {activeTab === 'webpage_to_pdf' && <><FilePdf size={20} /> 转换PDF</>}
                {activeTab === 'html_to_image' && <><Camera size={20} /> 截图</>}
                {activeTab === 'html_to_video' && <><VideoCamera size={20} /> 生成视频</>}
                {activeTab === 'slides_to_video' && <><FilmSlate size={20} /> 生成幻灯片视频</>}
              </>
            )}
          </button>

          {/* 结果显示 */}
          {result && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-4 bg-green-50 border border-green-200 rounded-xl flex items-center gap-2 text-green-700"
            >
              <CheckCircle size={20} />
              <span>{result}</span>
            </motion.div>
          )}

          {error && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-700"
            >
              {error}
            </motion.div>
          )}

          {/* 使用说明 */}
          <div className="p-6 bg-gradient-to-r from-teal-50 to-cyan-50 rounded-2xl border border-teal-200">
            <h3 className="font-semibold text-slate-800 mb-2">功能说明</h3>
            <div className="text-sm text-slate-600 space-y-1">
              <p><b>文本转网页</b> — 将纯文本/Markdown 转为精美 HTML 网页，支持 4 套主题，自动目录生成。</p>
              <p><b>网页转PDF</b> — 将 HTML 网页转为 PDF 文件，使用无头浏览器渲染，保留完整样式。</p>
              <p><b>网页截图</b> — 将 HTML 网页截图为 PNG 图片，可自定义宽高。</p>
              <p><b>HTML转视频</b> — 用 Playwright 录制 HTML 渲染过程为 MP4，支持 CSS 动画、JS 交互，可叠加背景音频。</p>
              <p><b>幻灯片视频</b> — 多个 HTML/图片文件合成 MP4 幻灯片视频，每页可指定停留时长。</p>
              <p className="text-teal-600 mt-2">完整管道：文本 → HTML → PDF / 截图 / 视频，一个工具搞定所有文档转换。</p>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
