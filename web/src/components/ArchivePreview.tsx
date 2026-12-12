import { useState, useEffect } from 'react'
import { invoke } from '@tauri-apps/api/core'
import { Spinner, File, Folder } from '@phosphor-icons/react'

interface ArchivePreviewProps {
  filePath: string
  fileName: string
}

interface ArchiveEntry {
  name: string
  is_dir: boolean
  size: number
}

export default function ArchivePreview({ filePath, fileName }: ArchivePreviewProps) {
  const [entries, setEntries] = useState<ArchiveEntry[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)

    const loadArchive = async () => {
      try {
        const result = await invoke<ArchiveEntry[]>('list_archive', { archivePath: filePath })
        if (!cancelled) {
          setEntries(result)
          setLoading(false)
        }
      } catch (e: unknown) {
        if (!cancelled) {
          setError(`加载失败: ${e}`)
          setLoading(false)
        }
      }
    }

    loadArchive()
    return () => { cancelled = true }
  }, [filePath])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-4">
        <Spinner size={20} className="animate-spin text-slate-400" />
        <span className="ml-2 text-sm text-slate-500">加载中...</span>
      </div>
    )
  }

  if (error) {
    return <p className="text-sm text-red-500 py-2">{error}</p>
  }

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  return (
    <div>
      <p className="text-xs text-slate-400 mb-2">{fileName} - {entries.length} 条目</p>
      <div className="max-h-80 overflow-y-auto border border-slate-200 rounded-lg">
        {entries.map((entry, i) => (
          <div
            key={i}
            className="flex items-center gap-2 px-3 py-1.5 border-b border-slate-100 last:border-0 text-xs hover:bg-slate-50"
          >
            {entry.is_dir ? (
              <Folder size={14} className="text-amber-500 flex-shrink-0" />
            ) : (
              <File size={14} className="text-slate-400 flex-shrink-0" />
            )}
            <span className="text-slate-700 truncate flex-1">{entry.name}</span>
            {!entry.is_dir && (
              <span className="text-slate-400 flex-shrink-0">{formatSize(entry.size)}</span>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}