import { useState, useEffect } from 'react'
import * as pdfjsLib from 'pdfjs-dist'
import { Spinner } from '@phosphor-icons/react'
import { convertFileSrc } from '@tauri-apps/api/core'

// 使用本地打包的 worker，避免 CDN/CSP 问题
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker

interface PdfPreviewProps {
    filePath: string
    fileName: string
}

export default function PdfPreview({ filePath, fileName }: PdfPreviewProps) {
    const [pages, setPages] = useState<string[]>([])
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [totalPages, setTotalPages] = useState(0)

    useEffect(() => {
        let cancelled = false
        setLoading(true)
        setError(null)
        setPages([])

        const loadPdf = async () => {
            try {
                // 使用 Tauri asset 协议转换路径，避免 CSP 拦截
                const fileUrl = convertFileSrc(filePath)
                const loadingTask = pdfjsLib.getDocument({ url: fileUrl, useSystemFonts: false })
                const pdf = await loadingTask.promise

                if (cancelled) return
                setTotalPages(pdf.numPages)

                const pageImages: string[] = []
                const limit = Math.min(pdf.numPages, 20)
                for (let i = 1; i <= limit; i++) {
                    if (cancelled) return
                    const page = await pdf.getPage(i)
                    // 使用设备像素比获得更清晰的渲染
                    const pixelRatio = window.devicePixelRatio || 1
                    const viewport = page.getViewport({ scale: 2.0 })

                    const canvas = document.createElement('canvas')
                    canvas.width = viewport.width * pixelRatio
                    canvas.height = viewport.height * pixelRatio
                    canvas.style.width = `${viewport.width}px`
                    canvas.style.height = `${viewport.height}px`
                    const ctx = canvas.getContext('2d')
                    if (!ctx) continue

                    // 缩放上下文以匹配设备像素比
                    ctx.scale(pixelRatio, pixelRatio)

                    await page.render({ canvasContext: ctx, viewport }).promise
                    pageImages.push(canvas.toDataURL())
                }

                if (!cancelled) {
                    setPages(pageImages)
                    setLoading(false)
                }
            } catch (e: unknown) {
                if (!cancelled) {
                    setError(`预览失败: ${(e as Error).message || e}`)
                    setLoading(false)
                }
            }
        }

        loadPdf()
        return () => { cancelled = true }
    }, [filePath])

    if (loading) {
        return (
            <div className="flex items-center justify-center py-8">
                <Spinner size={24} className="animate-spin text-red-500" />
                <span className="ml-2 text-sm text-slate-500">加载预览中...</span>
            </div>
        )
    }

    if (error) {
        return <p className="text-sm text-red-500 py-4">{error}</p>
    }

    if (pages.length === 0) {
        return <p className="text-sm text-slate-400 py-4">无法预览</p>
    }

    return (
        <div>
            <p className="text-xs text-slate-400 mb-2">{fileName} - 共 {totalPages} 页{totalPages > 20 ? '（显示前20页）' : ''}</p>
            <div className="space-y-2 max-h-96 overflow-y-auto">
                {pages.map((dataUrl, i) => (
                    <div key={i} className="border border-slate-200 rounded overflow-hidden bg-slate-100">
                        <img
                            src={dataUrl}
                            alt={`第 ${i + 1} 页`}
                            className="w-full h-auto"
                        />
                        <p className="text-center text-xs text-slate-400 py-1">第 {i + 1} 页</p>
                    </div>
                ))}
            </div>
        </div>
    )
}
