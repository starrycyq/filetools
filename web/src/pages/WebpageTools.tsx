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

export default function WebpageTools() {
  const { t } = useTranslation()
  const navigate = useNavigate()

  const themes: { id: Theme; name: string; desc: string; colors: string }[] = [
    { id: 'dark', name: t('webpageTools.themes.dark.name'), desc: t('webpageTools.themes.dark.desc'), colors: 'from-indigo-500 to-purple-500' },
    { id: 'light', name: t('webpageTools.themes.light.name'), desc: t('webpageTools.themes.light.desc'), colors: 'from-slate-400 to-slate-600' },
    { id: 'academic', name: t('webpageTools.themes.academic.name'), desc: t('webpageTools.themes.academic.desc'), colors: 'from-amber-500 to-orange-500' },
    { id: 'vintage', name: t('webpageTools.themes.vintage.name'), desc: t('webpageTools.themes.vintage.desc'), colors: 'from-yellow-600 to-amber-700' },
  ]

  const tabs: { id: Tab; name: string; icon: typeof Globe; desc: string }[] = [
    { id: 'text_to_webpage', name: t('webpageTools.tabs.textToWebpage'), icon: Globe, desc: t('webpageTools.tabDescs.textToWebpage') },
    { id: 'webpage_to_pdf', name: t('webpageTools.tabs.webpageToPdf'), icon: FilePdf, desc: t('webpageTools.tabDescs.webpageToPdf') },
    { id: 'html_to_image', name: t('webpageTools.tabs.htmlToImage'), icon: Camera, desc: t('webpageTools.tabDescs.htmlToImage') },
    { id: 'html_to_video', name: t('webpageTools.tabs.htmlToVideo'), icon: VideoCamera, desc: t('webpageTools.tabDescs.htmlToVideo') },
    { id: 'slides_to_video', name: t('webpageTools.tabs.slidesToVideo'), icon: FilmSlate, desc: t('webpageTools.tabDescs.slidesToVideo') },
  ]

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
      filters: [{ name: t('webpageTools.filterFile'), extensions: exts }]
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
      filters: [{ name: t('webpageTools.filterFile'), extensions: exts }]
    })
    if (selected) {
      setInputFiles(selected as string[])
    }
  }

  const selectOutput = async (exts: string[]) => {
    const selected = await save({
      filters: [{ name: t('webpageTools.filterOutput'), extensions: exts }]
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
          author: author || t('webpageTools.unknownAuthor'),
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
      setError(t('webpageTools.processFail', { msg: e }))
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
            <span className="font-medium">{t('common.backHome')}</span>
          </button>
          <h1 className="text-lg font-bold text-slate-800">{t('webpageTools.title')}</h1>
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
              <h2 className="font-semibold text-slate-800 mb-4">{t('webpageTools.selectTheme')}</h2>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {themes.map(th => (
                  <button
                    key={th.id}
                    onClick={() => setTheme(th.id)}
                    className={`p-4 rounded-xl border-2 transition-all text-left ${
                      theme === th.id
                        ? 'border-blue-500 bg-blue-50 shadow-md'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className={`w-10 h-10 rounded-lg bg-gradient-to-br ${th.colors} mb-3`}></div>
                    <div className="font-medium text-slate-800 text-sm">{th.name}</div>
                    <div className="text-xs text-slate-500 mt-1">{th.desc}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 参数配置 */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6">
            <h2 className="font-semibold text-slate-800 mb-4">{t('webpageTools.config')}</h2>

            {activeTab === 'text_to_webpage' && (
              <>
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">{t('webpageTools.titleLabel')}</label>
                    <input
                      type="text"
                      value={title}
                      onChange={e => setTitle(e.target.value)}
                      placeholder={t('webpageTools.titlePlaceholder')}
                      className="w-full p-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">{t('webpageTools.authorLabel')}</label>
                    <input
                      type="text"
                      value={author}
                      onChange={e => setAuthor(e.target.value)}
                      placeholder={t('webpageTools.authorPlaceholder')}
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
                    <span className="text-sm text-slate-700">{t('webpageTools.autoToc')}</span>
                  </label>
                </div>
              </>
            )}

            {activeTab === 'html_to_image' && (
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">{t('webpageTools.imgWidth')}</label>
                  <input
                    type="number"
                    value={imgWidth}
                    onChange={e => setImgWidth(e.target.value)}
                    className="w-full p-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">{t('webpageTools.imgHeight')}</label>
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
                    <label className="block text-sm font-medium text-slate-700 mb-1">{t('webpageTools.durationLabel')}</label>
                    <input
                      type="number"
                      step="0.5"
                      value={duration}
                      onChange={e => setDuration(e.target.value)}
                      className="w-full p-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">{t('webpageTools.videoWidth')}</label>
                    <input
                      type="number"
                      value={videoWidth}
                      onChange={e => setVideoWidth(e.target.value)}
                      className="w-full p-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">{t('webpageTools.videoHeight')}</label>
                    <input
                      type="number"
                      value={videoHeight}
                      onChange={e => setVideoHeight(e.target.value)}
                      className="w-full p-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    />
                  </div>
                </div>
                <div className="mt-4">
                  <label className="block text-sm font-medium text-slate-700 mb-1">{t('webpageTools.audioLabel')}</label>
                  <button
                    onClick={async () => {
                      const sel = await open({ filters: [{ name: t('webpageTools.filterAudio'), extensions: ['mp3', 'wav', 'm4a', 'aac'] }] })
                      if (sel) setAudioFile(sel as string)
                    }}
                    className="w-full p-3 border border-slate-200 rounded-lg hover:border-blue-500 transition-colors text-left text-sm text-slate-600"
                  >
                    {audioFile ? audioFile.split(/[/\\]/).pop() : t('webpageTools.selectAudio')}
                  </button>
                </div>
              </>
            )}

            {activeTab === 'webpage_to_pdf' && (
              <p className="text-sm text-slate-500">{t('webpageTools.webpageToPdfDesc')}</p>
            )}
          </div>

          {/* 文件选择 */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6">
            <h2 className="font-semibold text-slate-800 mb-4">{t('webpageTools.fileSelect')}</h2>
            {activeTab === 'slides_to_video' ? (
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">{t('webpageTools.inputFilesMulti')}</label>
                  <button
                    onClick={() => selectMultipleInputs(inputExts)}
                    className="w-full p-4 border-2 border-dashed border-slate-300 rounded-xl hover:border-blue-500 transition-colors text-left"
                  >
                    <div className="flex items-center gap-3">
                      <FileText size={24} className="text-slate-400" />
                      <div>
                        <p className="font-medium text-slate-700 text-sm">
                          {inputFiles.length > 0 ? t('webpageTools.selectedFiles', { count: inputFiles.length }) : t('webpageTools.selectMultiHtml')}
                        </p>
                        <p className="text-xs text-slate-500">{t('webpageTools.supportExts', { exts: inputExts.map(e => '.' + e).join(' ') })}</p>
                      </div>
                    </div>
                  </button>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">{t('webpageTools.outputLabel')}</label>
                  <button
                    onClick={() => selectOutput(outputExts)}
                    className="w-full p-4 border-2 border-dashed border-slate-300 rounded-xl hover:border-blue-500 transition-colors text-left"
                  >
                    <div className="flex items-center gap-3">
                      <VideoCamera size={24} className="text-slate-400" />
                      <div>
                        <p className="font-medium text-slate-700 text-sm">
                          {outputFile ? outputFile.split(/[/\\]/).pop() : t('common.selectOutput')}
                        </p>
                        <p className="text-xs text-slate-500">{t('webpageTools.outputExt', { ext: outputExts[0] })}</p>
                      </div>
                    </div>
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">{t('webpageTools.inputLabel')}</label>
                  <button
                    onClick={() => selectInput(inputExts)}
                    className="w-full p-4 border-2 border-dashed border-slate-300 rounded-xl hover:border-blue-500 transition-colors text-left"
                  >
                    <div className="flex items-center gap-3">
                      <FileText size={24} className="text-slate-400" />
                      <div>
                        <p className="font-medium text-slate-700 text-sm">
                          {inputFile ? inputFile.split(/[/\\]/).pop() : t('webpageTools.selectInput')}
                        </p>
                        <p className="text-xs text-slate-500">{t('webpageTools.supportExts', { exts: inputExts.map(e => '.' + e).join(' ') })}</p>
                      </div>
                    </div>
                  </button>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">{t('webpageTools.outputLabel')}</label>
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
                          {outputFile ? outputFile.split(/[/\\]/).pop() : t('common.selectOutput')}
                        </p>
                        <p className="text-xs text-slate-500">{t('webpageTools.outputExt', { ext: outputExts[0] })}</p>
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
              <><Spinner size={20} className="animate-spin" /> {t('common.processing')}</>
            ) : (
              <>
                {activeTab === 'text_to_webpage' && <><Globe size={20} /> {t('webpageTools.generateWebpage')}</>}
                {activeTab === 'webpage_to_pdf' && <><FilePdf size={20} /> {t('webpageTools.convertToPdf')}</>}
                {activeTab === 'html_to_image' && <><Camera size={20} /> {t('webpageTools.takeScreenshot')}</>}
                {activeTab === 'html_to_video' && <><VideoCamera size={20} /> {t('webpageTools.generateVideo')}</>}
                {activeTab === 'slides_to_video' && <><FilmSlate size={20} /> {t('webpageTools.generateSlidesVideo')}</>}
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
            <h3 className="font-semibold text-slate-800 mb-2">{t('webpageTools.helpTitle')}</h3>
            <div className="text-sm text-slate-600 space-y-1">
              <p><b>{t('webpageTools.tabs.textToWebpage')}</b>{t('webpageTools.featTextToWebpage')}</p>
              <p><b>{t('webpageTools.tabs.webpageToPdf')}</b>{t('webpageTools.featWebpageToPdf')}</p>
              <p><b>{t('webpageTools.tabs.htmlToImage')}</b>{t('webpageTools.featHtmlToImage')}</p>
              <p><b>{t('webpageTools.tabs.htmlToVideo')}</b>{t('webpageTools.featHtmlToVideo')}</p>
              <p><b>{t('webpageTools.tabs.slidesToVideo')}</b>{t('webpageTools.featSlidesToVideo')}</p>
              <p className="text-teal-600 mt-2">{t('webpageTools.pipeline')}</p>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
