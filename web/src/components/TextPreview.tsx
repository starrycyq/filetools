import { useState, useEffect } from 'react'
import { Spinner } from '@phosphor-icons/react'
import { convertFileSrc } from '@tauri-apps/api/core'

interface TextPreviewProps {
  filePath: string
  fileName: string
  highlight?: string
}

export default function TextPreview({ filePath, fileName, highlight }: TextPreviewProps) {
  const [content, setContent] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)

    const loadText = async () => {
      try {
        const fileUrl = convertFileSrc(filePath)
        const response = await fetch(fileUrl)
        const text = await response.text()
        if (!cancelled) {
          setContent(text.slice(0, 50000))
          setLoading(false)
        }
      } catch (e: unknown) {
        if (!cancelled) {
          setError(`加载失败: ${(e as Error).message || e}`)
          setLoading(false)
        }
      }
    }

    loadText()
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

  if (!content) {
    return <p className="text-sm text-slate-400 py-2">无法预览</p>
  }

  const renderContent = () => {
    if (!highlight) return content
    const escaped = highlight.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const regex = new RegExp(`(${escaped})`, 'gi')
    const parts = content.split(regex)
    return parts.map((part, i) =>
      regex.test(part) ? (
        <mark key={i} className="bg-yellow-200 rounded px-0.5">{part}</mark>
      ) : (
        part
      )
    )
  }

  return (
    <div>
      <p className="text-xs text-slate-400 mb-2">{fileName} - {content.length} 字符</p>
      <pre className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3 max-h-80 overflow-auto whitespace-pre-wrap font-mono leading-relaxed">
        {renderContent()}
      </pre>
    </div>
  )
}