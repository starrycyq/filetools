import { useState } from 'react'
import { Image, Spinner } from '@phosphor-icons/react'
import { convertFileSrc } from '@tauri-apps/api/core'

interface ImagePreviewProps {
    filePath: string
    fileName: string
    afterFilePath?: string
    afterLabel?: string
}

export default function ImagePreview({ filePath, fileName, afterFilePath, afterLabel }: ImagePreviewProps) {
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)

    const fileUrl = convertFileSrc(filePath)
    const afterUrl = afterFilePath ? convertFileSrc(afterFilePath) : undefined

    return (
        <div>
            <p className="text-xs text-slate-400 mb-2">{fileName}</p>
            {afterUrl ? (
                <div className="grid grid-cols-2 gap-2">
                    <div>
                        <p className="text-xs text-slate-400 mb-1 text-center">原图</p>
                        <div className="border border-slate-200 rounded overflow-hidden bg-slate-100">
                            <img
                                src={fileUrl}
                                alt="原图"
                                className="w-full h-auto object-contain"
                                onLoad={() => setLoading(false)}
                                onError={() => setError('图片加载失败')}
                            />
                        </div>
                    </div>
                    <div>
                        <p className="text-xs text-slate-400 mb-1 text-center">{afterLabel || '处理后'}</p>
                        <div className="border border-slate-200 rounded overflow-hidden bg-slate-100">
                            <img
                                src={afterUrl}
                                alt="处理后"
                                className="w-full h-auto object-contain"
                            />
                        </div>
                    </div>
                </div>
            ) : (
                <div className="border border-slate-200 rounded overflow-hidden bg-slate-100">
                    <img
            src={fileUrl}
            alt={fileName}
            className="w-full h-auto object-contain"
            onLoad={() => setLoading(false)}
            onError={() => setError('图片加载失败')}
          />
                </div>
            )}
            {loading && !error && (
                <div className="flex items-center justify-center py-4">
                    <Spinner size={20} className="animate-spin text-slate-400" />
                </div>
            )}
            {error && <p className="text-sm text-red-500 py-2">{error}</p>}
        </div>
    )
}
