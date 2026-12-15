import { useTranslation } from 'react-i18next'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
    Files,
    Upload,
    Trash,
    ArrowLeft,
    CheckCircle,
    Spinner,
    Download,
    Hash,
    TextAa,
    MagnifyingGlass,
    FolderOpen,
    List,
    ChartBar,
    ArrowsLeftRight,
    Folder
} from '@phosphor-icons/react'
import { invoke } from '@tauri-apps/api/core'
import { open } from '@tauri-apps/plugin-dialog'

interface FileItem {
    id: string
    name: string
    path: string
    size: number
}

function FileTools() {
    const navigate = useNavigate()
    const { t } = useTranslation()
    const [files, setFiles] = useState<FileItem[]>([])
    const [isProcessing, setIsProcessing] = useState(false)
    const [result, setResult] = useState<string | null>(null)
    const [error, setError] = useState<string | null>(null)
    const [activeTab, setActiveTab] = useState<'rename' | 'hash' | 'duplicates' | 'organize' | 'list' | 'search' | 'compare' | 'sync' | 'content' | 'folder_size'>('rename')
    const [pattern, setPattern] = useState('file_{n}')
    const [startNumber, setStartNumber] = useState(1)
    const [hashAlgorithm, setHashAlgorithm] = useState('md5')
    const [hashResult, setHashResult] = useState<string | null>(null)
    const [searchPattern, setSearchPattern] = useState('')
    const [dir1, setDir1] = useState('')
    const [dir2, setDir2] = useState('')
    const [syncMode, setSyncMode] = useState('copy')
    const [contentPattern, setContentPattern] = useState('')

    const handleFileSelect = async () => {
        try {
            const selected = await open({
                multiple: true,
                filters: [{
                    name: t('fileTools.filterFile'),
                    extensions: ['*']
                }]
            })
            if (selected) {
                const paths = Array.isArray(selected) ? selected : [selected]
                const newFiles: FileItem[] = paths.map((path, i) => ({
                    id: `file-${Date.now()}-${i}`,
                    name: path.split(/[/\\]/).pop() || path,
                    path,
                    size: 0
                }))
                setFiles(prev => [...prev, ...newFiles])
                setResult(null)
                setError(null)
                setHashResult(null)
            }
        } catch (e) {
            console.error('选择文件失败:', e)
        }
    }

    const handleRemoveFile = (id: string) => {
        setFiles(files.filter(file => file.id !== id))
        setResult(null)
        setError(null)
        setHashResult(null)
    }

    const handleRename = async () => {
        if (files.length === 0) {
            setError(t('fileTools.errNoFile'))
            return
        }

        setIsProcessing(true)
        setError(null)
        setResult(null)

        try {
            const filePaths = files.map(f => f.path)
            // 使用第一个文件的父目录作为输出目录
            const parentDir = filePaths[0].replace(/[/\\][^/\\]+$/, '')
            const response = await invoke<string>('batch_rename', {
                files: filePaths,
                outputDir: parentDir,
                pattern,
                startNumber
            })
            setResult(response)
        } catch (err: unknown) {
            setError(t('fileTools.errRename', { msg: err }))
        } finally {
            setIsProcessing(false)
        }
    }

    const handleHash = async () => {
        if (files.length === 0) {
            setError(t('fileTools.errNoFile'))
            return
        }

        setIsProcessing(true)
        setError(null)
        setHashResult(null)

        try {
            const file = files[0]
            const response = await invoke<string>('get_file_hash', {
                filePath: file.path,
                algorithm: hashAlgorithm
            })
            setHashResult(response)
            setResult(t('fileTools.hashDone'))
        } catch (err: unknown) {
            setError(t('fileTools.errCalc', { msg: err }))
        } finally {
            setIsProcessing(false)
        }
    }

    const handleFindDuplicates = async () => {
        if (!dir1) {
            setError(t('fileTools.errNoDir'))
            return
        }

        setIsProcessing(true)
        setError(null)
        setResult(null)

        try {
            const response = await invoke<string>('find_duplicate_files', {
                dirPath: dir1
            })
            setResult(response)
        } catch (err: unknown) {
            setError(t('fileTools.errFind', { msg: err }))
        } finally {
            setIsProcessing(false)
        }
    }

    const handleOrganize = async () => {
        if (!dir1) {
            setError(t('fileTools.errNoDir'))
            return
        }

        setIsProcessing(true)
        setError(null)
        setResult(null)

        try {
            const outputDir = dir1 + '_organized'
            const response = await invoke<string>('organize_files_by_type', {
                dirPath: dir1,
                outputDir
            })
            setResult(response)
        } catch (err: unknown) {
            setError(t('fileTools.errOrganize', { msg: err }))
        } finally {
            setIsProcessing(false)
        }
    }

    const handleListFiles = async () => {
        if (!dir1) {
            setError(t('fileTools.errNoDir'))
            return
        }

        setIsProcessing(true)
        setError(null)
        setResult(null)

        try {
            const response = await invoke<string>('get_file_list', {
                dirPath: dir1
            })
            setResult(response)
        } catch (err: unknown) {
            setError(t('fileTools.errList', { msg: err }))
        } finally {
            setIsProcessing(false)
        }
    }

    const handleSearchFiles = async () => {
        if (!dir1) {
            setError(t('fileTools.errNoDir'))
            return
        }

        if (!searchPattern) {
            setError(t('fileTools.errNoKeyword'))
            return
        }

        setIsProcessing(true)
        setError(null)
        setResult(null)

        try {
            const response = await invoke<string>('search_files', {
                dirPath: dir1,
                pattern: searchPattern
            })
            setResult(response)
        } catch (err: unknown) {
            setError(t('fileTools.errSearch', { msg: err }))
        } finally {
            setIsProcessing(false)
        }
    }

    const handleCompareFolders = async () => {
        if (!dir1 || !dir2) {
            setError(t('fileTools.errTwoDirs'))
            return
        }

        setIsProcessing(true)
        setError(null)
        setResult(null)

        try {
            const response = await invoke<string>('compare_folders', {
                dir1,
                dir2
            })
            setResult(response)
        } catch (err: unknown) {
            setError(t('fileTools.errCompare', { msg: err }))
        } finally {
            setIsProcessing(false)
        }
    }

    const handleSyncFolders = async () => {
        if (!dir1 || !dir2) {
            setError(t('fileTools.errSourceTarget'))
            return
        }

        setIsProcessing(true)
        setError(null)
        setResult(null)

        try {
            const response = await invoke<string>('sync_folders', {
                source: dir1,
                target: dir2,
                mode: syncMode
            })
            setResult(response)
        } catch (err: unknown) {
            setError(t('fileTools.errSync', { msg: err }))
        } finally {
            setIsProcessing(false)
        }
    }

    const handleSearchContent = async () => {
        if (!dir1) {
            setError(t('fileTools.errNoDir'))
            return
        }

        if (!contentPattern) {
            setError(t('fileTools.errNoContent'))
            return
        }

        setIsProcessing(true)
        setError(null)
        setResult(null)

        try {
            const response = await invoke<string>('search_file_content', {
                dirPath: dir1,
                pattern: contentPattern
            })
            setResult(response)
        } catch (err: unknown) {
            setError(t('fileTools.errSearch', { msg: err }))
        } finally {
            setIsProcessing(false)
        }
    }

    const handleFolderSize = async () => {
        if (!dir1) {
            setError(t('fileTools.errNoDir'))
            return
        }

        setIsProcessing(true)
        setError(null)
        setResult(null)

        try {
            const response = await invoke<string>('calculate_folder_size', {
                dirPath: dir1
            })
            setResult(response)
        } catch (err: unknown) {
            setError(t('fileTools.errCalc', { msg: err }))
        } finally {
            setIsProcessing(false)
        }
    }

    const selectDir1 = async () => {
        try {
            const selected = await open({
                directory: true
            })
            if (selected) {
                setDir1(selected as string)
            }
        } catch (e) {
            console.error('选择目录失败:', e)
        }
    }

    const selectDir2 = async () => {
        try {
            const selected = await open({
                directory: true
            })
            if (selected) {
                setDir2(selected as string)
            }
        } catch (e) {
            console.error('选择目录失败:', e)
        }
    }

    const formatSize = (bytes: number) => {
        if (bytes === 0) return '0 B'
        const k = 1024
        const sizes = ['B', 'KB', 'MB', 'GB']
        const i = Math.floor(Math.log(bytes) / Math.log(k))
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
    }

    const tabs = [
        { id: 'rename', label: t('fileTools.tabs.rename'), icon: TextAa },
        { id: 'hash', label: t('fileTools.tabs.hash'), icon: Hash },
        { id: 'duplicates', label: t('fileTools.tabs.duplicates'), icon: MagnifyingGlass },
        { id: 'organize', label: t('fileTools.tabs.organize'), icon: FolderOpen },
        { id: 'list', label: t('fileTools.tabs.list'), icon: List },
        { id: 'search', label: t('fileTools.tabs.search'), icon: MagnifyingGlass },
        { id: 'compare', label: t('fileTools.tabs.compare'), icon: ArrowsLeftRight },
        { id: 'sync', label: t('fileTools.tabs.sync'), icon: Folder },
        { id: 'content', label: t('fileTools.tabs.content'), icon: MagnifyingGlass },
        { id: 'folder_size', label: t('fileTools.tabs.folderSize'), icon: ChartBar },
    ] as const

    const tabConfig: Record<string, { handler: () => void; needsFile: boolean; needsDir2: boolean; label: string }> = {
        rename:      { handler: handleRename,          needsFile: true,  needsDir2: false, label: t('fileTools.actions.rename') },
        hash:        { handler: handleHash,            needsFile: true,  needsDir2: false, label: t('fileTools.actions.hash') },
        duplicates:  { handler: handleFindDuplicates,  needsFile: false, needsDir2: false, label: t('fileTools.actions.duplicates') },
        organize:    { handler: handleOrganize,        needsFile: false, needsDir2: false, label: t('fileTools.actions.organize') },
        list:        { handler: handleListFiles,       needsFile: false, needsDir2: false, label: t('fileTools.actions.list') },
        search:      { handler: handleSearchFiles,     needsFile: false, needsDir2: false, label: t('fileTools.actions.search') },
        compare:     { handler: handleCompareFolders,  needsFile: false, needsDir2: true,  label: t('fileTools.actions.compare') },
        sync:        { handler: handleSyncFolders,     needsFile: false, needsDir2: true,  label: t('fileTools.actions.sync') },
        content:     { handler: handleSearchContent,   needsFile: false, needsDir2: false, label: t('fileTools.actions.content') },
        folder_size: { handler: handleFolderSize,      needsFile: false, needsDir2: false, label: t('fileTools.actions.folderSize') },
    }

    const currentTab = tabConfig[activeTab] || tabConfig.folder_size
    const isDisabled = currentTab.needsFile
        ? files.length === 0 || isProcessing
        : currentTab.needsDir2
            ? !dir1 || !dir2 || isProcessing
            : !dir1 || isProcessing

    return (
        <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
            <header className="px-6 py-8 border-b border-slate-200 bg-white">
                <div className="max-w-4xl mx-auto">
                    <div className="flex items-center gap-4 mb-6">
                        <button onClick={() => navigate('/')} className="inline-flex items-center gap-2 text-slate-600 hover:text-slate-800">
                            <ArrowLeft size={20} />
                            {t('common.backHome')}
                        </button>
                    </div>

                    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
                        <div className="flex items-center gap-4">
                            <div className="inline-flex items-center justify-center w-14 h-14 rounded-xl bg-gradient-to-br from-green-500 to-emerald-500 shadow-lg">
                                <Files weight="fill" size={28} className="text-white" />
                            </div>
                            <div>
                                <h1 className="text-2xl font-bold text-slate-800">{t('fileTools.title')}</h1>
                                <p className="text-slate-500">{t('fileTools.subtitle')}</p>
                            </div>
                        </div>
                    </motion.div>
                </div>
            </header>

            <main className="px-6 py-12">
                <div className="max-w-4xl mx-auto">
                    <div className="flex flex-wrap border-b border-slate-200 mb-8">
                        {tabs.map(tab => (
                            <button
                                key={tab.id}
                                onClick={() => setActiveTab(tab.id)}
                                className={`flex items-center gap-2 px-4 py-3 font-medium text-sm ${activeTab === tab.id ? 'text-green-600 border-b-2 border-green-600' : 'text-slate-500 hover:text-slate-700'
                                    }`}
                            >
                                <tab.icon size={16} />
                                {tab.label}
                            </button>
                        ))}
                    </div>

                    <div className="grid md:grid-cols-2 gap-8">
                        <div>
                            {activeTab === 'rename' || activeTab === 'hash' ? (
                                <>
                                    <div
                                        onClick={handleFileSelect}
                                        className="border-2 border-dashed border-slate-300 rounded-xl p-8 text-center cursor-pointer hover:border-green-400 hover:bg-green-50/50 transition-all mb-6"
                                    >
                                        <Upload size={40} className="mx-auto text-slate-400 mb-3" />
                                        <h3 className="text-lg font-medium text-slate-700 mb-1">{t('fileTools.selectFileTitle')}</h3>
                                        <p className="text-sm text-slate-500">{t('fileTools.multiSelect')}</p>
                                    </div>

                                    {files.length > 0 && (
                                        <div className="mb-6">
                                            <h3 className="text-sm font-medium text-slate-700 mb-3">{t('fileTools.selectedFiles', { count: files.length })}</h3>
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
                                                            <div className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-green-100 flex-shrink-0">
                                                                <Files size={16} className="text-green-500" />
                                                            </div>
                                                            <div className="min-w-0">
                                                                <p className="font-medium text-slate-800 truncate">{file.name}</p>
                                                                <p className="text-xs text-slate-500">{formatSize(file.size)}</p>
                                                            </div>
                                                        </div>
                                                        <button
                                                            onClick={() => handleRemoveFile(file.id)}
                                                            className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg"
                                                        >
                                                            <Trash size={16} />
                                                        </button>
                                                    </motion.div>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </>
                            ) : activeTab === 'compare' || activeTab === 'sync' ? (
                                <>
                                    <div className="mb-6">
                                        <label className="block text-sm font-medium text-slate-700 mb-2">
                                            {activeTab === 'compare' ? t('fileTools.dir1Label') : t('fileTools.sourceDirLabel')}
                                        </label>
                                        <button
                                            onClick={selectDir1}
                                            className="w-full p-4 border-2 border-dashed border-slate-300 rounded-xl hover:border-green-400 transition-colors text-left"
                                        >
                                            <div className="flex items-center gap-3">
                                                <FolderOpen size={24} className="text-slate-400" />
                                                <div>
                                                    <p className="font-medium text-slate-700">
                                                        {dir1 ? dir1.split(/[/\\]/).pop() : t('fileTools.selectDir')}
                                                    </p>
                                                    <p className="text-sm text-slate-500">
                                                        {dir1 || t('fileTools.clickToSelect')}
                                                    </p>
                                                </div>
                                            </div>
                                        </button>
                                    </div>

                                    <div className="mb-6">
                                        <label className="block text-sm font-medium text-slate-700 mb-2">
                                            {activeTab === 'compare' ? t('fileTools.dir2Label') : t('fileTools.targetDirLabel')}
                                        </label>
                                        <button
                                            onClick={selectDir2}
                                            className="w-full p-4 border-2 border-dashed border-slate-300 rounded-xl hover:border-green-400 transition-colors text-left"
                                        >
                                            <div className="flex items-center gap-3">
                                                <FolderOpen size={24} className="text-slate-400" />
                                                <div>
                                                    <p className="font-medium text-slate-700">
                                                        {dir2 ? dir2.split(/[/\\]/).pop() : t('fileTools.selectDir')}
                                                    </p>
                                                    <p className="text-sm text-slate-500">
                                                        {dir2 || t('fileTools.clickToSelect')}
                                                    </p>
                                                </div>
                                            </div>
                                        </button>
                                    </div>
                                </>
                            ) : (
                                <>
                                    <div className="mb-6">
                                        <label className="block text-sm font-medium text-slate-700 mb-2">{t('fileTools.dirPathLabel')}</label>
                                        <button
                                            onClick={selectDir1}
                                            className="w-full p-4 border-2 border-dashed border-slate-300 rounded-xl hover:border-green-400 transition-colors text-left"
                                        >
                                            <div className="flex items-center gap-3">
                                                <FolderOpen size={24} className="text-slate-400" />
                                                <div>
                                                    <p className="font-medium text-slate-700">
                                                        {dir1 ? dir1.split(/[/\\]/).pop() : t('fileTools.selectDir')}
                                                    </p>
                                                    <p className="text-sm text-slate-500">
                                                        {dir1 || t('fileTools.clickToSelect')}
                                                    </p>
                                                </div>
                                            </div>
                                        </button>
                                    </div>

                                    {activeTab === 'search' && (
                                        <div className="mb-6">
                                            <label className="block text-sm font-medium text-slate-700 mb-2">{t('fileTools.searchKeywordLabel')}</label>
                                            <input
                                                type="text"
                                                value={searchPattern}
                                                onChange={(e) => setSearchPattern(e.target.value)}
                                                placeholder={t('fileTools.searchPlaceholder')}
                                                className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-green-500"
                                            />
                                            <p className="text-xs text-slate-500 mt-1">{t('fileTools.searchHint')}</p>
                                        </div>
                                    )}

                                    {activeTab === 'content' && (
                                        <div className="mb-6">
                                            <label className="block text-sm font-medium text-slate-700 mb-2">{t('fileTools.contentLabel')}</label>
                                            <input
                                                type="text"
                                                value={contentPattern}
                                                onChange={(e) => setContentPattern(e.target.value)}
                                                placeholder={t('fileTools.contentPlaceholder')}
                                                className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-green-500"
                                            />
                                            <p className="text-xs text-slate-500 mt-1">{t('fileTools.contentHint')}</p>
                                        </div>
                                    )}
                                </>
                            )}
                        </div>

                        <div>
                            <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
                                {activeTab === 'rename' && (
                                    <>
                                        <h3 className="text-lg font-medium text-slate-800 mb-4">{t('fileTools.renameTitle')}</h3>
                                        <div className="mb-4">
                                            <label className="block text-sm font-medium text-slate-700 mb-2">{t('fileTools.patternLabel')}</label>
                                            <input
                                                type="text"
                                                value={pattern}
                                                onChange={(e) => setPattern(e.target.value)}
                                                placeholder={t('fileTools.patternPlaceholder')}
                                                className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-green-500"
                                            />
                                            <p className="text-xs text-slate-500 mt-1">{t('fileTools.patternHint')}</p>
                                        </div>
                                        <div className="mb-6">
                                            <label className="block text-sm font-medium text-slate-700 mb-2">{t('fileTools.startNumberLabel')}</label>
                                            <input
                                                type="number"
                                                value={startNumber}
                                                onChange={(e) => setStartNumber(parseInt(e.target.value) || 1)}
                                                className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-green-500"
                                            />
                                        </div>
                                    </>
                                )}

                                {activeTab === 'hash' && (
                                    <>
                                        <h3 className="text-lg font-medium text-slate-800 mb-4">{t('fileTools.hashTitle')}</h3>
                                        <div className="mb-6">
                                            <label className="block text-sm font-medium text-slate-700 mb-2">{t('fileTools.algorithmLabel')}</label>
                                            <select
                                                value={hashAlgorithm}
                                                onChange={(e) => setHashAlgorithm(e.target.value)}
                                                className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-green-500"
                                            >
                                                <option value="md5">MD5</option>
                                                <option value="sha256">SHA256</option>
                                            </select>
                                        </div>
                                        {hashResult && (
                                            <div className="mb-6 p-4 bg-slate-50 rounded-lg">
                                                <p className="text-sm font-medium text-slate-700 mb-2">{t('fileTools.hashResultLabel')}</p>
                                                <code className="text-xs text-green-600 break-all">{hashResult}</code>
                                            </div>
                                        )}
                                    </>
                                )}

                                {activeTab === 'duplicates' && (
                                    <>
                                        <h3 className="text-lg font-medium text-slate-800 mb-4">{t('fileTools.duplicatesTitle')}</h3>
                                        <p className="text-sm text-slate-500 mb-6">{t('fileTools.duplicatesDesc')}</p>
                                    </>
                                )}

                                {activeTab === 'organize' && (
                                    <>
                                        <h3 className="text-lg font-medium text-slate-800 mb-4">{t('fileTools.organizeTitle')}</h3>
                                        <p className="text-sm text-slate-500 mb-6">{t('fileTools.organizeDesc')}</p>
                                        <div className="mb-6">
                                            <p className="text-sm text-slate-700 mb-2">{t('fileTools.organizeRules')}</p>
                                            <ul className="text-xs text-slate-500 space-y-1">
                                                <li>• {t('fileTools.organizeRuleImage')}</li>
                                                <li>• {t('fileTools.organizeRuleDoc')}</li>
                                                <li>• {t('fileTools.organizeRuleAudio')}</li>
                                                <li>• {t('fileTools.organizeRuleVideo')}</li>
                                                <li>• {t('fileTools.organizeRuleArchive')}</li>
                                                <li>• {t('fileTools.organizeRuleOther')}</li>
                                            </ul>
                                        </div>
                                    </>
                                )}

                                {activeTab === 'list' && (
                                    <>
                                        <h3 className="text-lg font-medium text-slate-800 mb-4">{t('fileTools.listTitle')}</h3>
                                        <p className="text-sm text-slate-500 mb-6">{t('fileTools.listDesc')}</p>
                                    </>
                                )}

                                {activeTab === 'search' && (
                                    <>
                                        <h3 className="text-lg font-medium text-slate-800 mb-4">{t('fileTools.searchTitle')}</h3>
                                        <p className="text-sm text-slate-500 mb-6">{t('fileTools.searchDesc')}</p>
                                    </>
                                )}

                                {activeTab === 'compare' && (
                                    <>
                                        <h3 className="text-lg font-medium text-slate-800 mb-4">{t('fileTools.compareTitle')}</h3>
                                        <p className="text-sm text-slate-500 mb-6">{t('fileTools.compareDesc')}</p>
                                    </>
                                )}

                                {activeTab === 'sync' && (
                                    <>
                                        <h3 className="text-lg font-medium text-slate-800 mb-4">{t('fileTools.syncTitle')}</h3>
                                        <p className="text-sm text-slate-500 mb-6">{t('fileTools.syncDesc')}</p>
                                        <div className="mb-6">
                                            <label className="block text-sm font-medium text-slate-700 mb-2">{t('fileTools.syncModeLabel')}</label>
                                            <select
                                                value={syncMode}
                                                onChange={(e) => setSyncMode(e.target.value)}
                                                className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-green-500"
                                            >
                                                <option value="copy">{t('fileTools.syncModeCopy')}</option>
                                                <option value="mirror">{t('fileTools.syncModeMirror')}</option>
                                            </select>
                                        </div>
                                    </>
                                )}

                                {activeTab === 'content' && (
                                    <>
                                        <h3 className="text-lg font-medium text-slate-800 mb-4">{t('fileTools.contentTitle')}</h3>
                                        <p className="text-sm text-slate-500 mb-6">{t('fileTools.contentDesc')}</p>
                                    </>
                                )}


                                {activeTab === 'folder_size' && (
                                    <>
                                        <h3 className="text-lg font-medium text-slate-800 mb-4">{t('fileTools.folderSizeTitle')}</h3>
                                        <p className="text-sm text-slate-500 mb-6">{t('fileTools.folderSizeDesc')}</p>
                                    </>
                                )}

                                <div className="flex items-center justify-between">
                                    <div className="text-sm text-slate-500">
                                        {activeTab === 'rename' || activeTab === 'hash' ? (
                                            files.length > 0 ? <span>{t('fileTools.fileCount', { count: files.length })}</span> : <span>{t('common.noFile')}</span>
                                        ) : (
                                            dir1 ? <span>{t('fileTools.dirSelected')}</span> : <span>{t('fileTools.noDirSelected')}</span>
                                        )}
                                    </div>
                                    <button
                                        onClick={currentTab.handler}
                                        disabled={isDisabled}
                                        className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-medium transition-all ${
                                            isDisabled
                                                ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                                                : 'bg-gradient-to-r from-green-500 to-emerald-500 text-white shadow-lg shadow-green-500/25 hover:shadow-xl hover:-translate-y-0.5'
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
                                                {currentTab.label}
                                            </>
                                        )}
                                    </button>
                                </div>

                                {result && (
                                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-6 p-4 bg-green-50 border border-green-200 rounded-xl max-h-96 overflow-y-auto">
                                        <div className="flex items-start gap-3">
                                            <CheckCircle size={20} className="text-green-500 flex-shrink-0 mt-0.5" />
                                            <pre className="text-green-700 font-medium text-sm whitespace-pre-wrap">{result}</pre>
                                        </div>
                                    </motion.div>
                                )}

                                {error && (
                                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-6 p-4 bg-red-50 border border-red-200 rounded-xl">
                                        <div className="flex items-center gap-3">
                                            <Files size={20} className="text-red-500 flex-shrink-0" />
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
                                {t('fileTools.localProcessing')}
                            </span>
                            <span className="flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                                {t('fileTools.noUpload')}
                            </span>
                        </div>
                    </motion.div>
                </div>
            </main>
        </div>
    )
}

export default FileTools
