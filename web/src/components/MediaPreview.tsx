import { convertFileSrc } from '@tauri-apps/api/core'

interface MediaPreviewProps {
  filePath: string
  fileName: string
  type: 'video' | 'audio'
}

export default function MediaPreview({ filePath, fileName, type }: MediaPreviewProps) {
  const fileUrl = convertFileSrc(filePath)

  return (
    <div>
      <p className="text-xs text-slate-400 mb-2">{fileName}</p>
      {type === 'video' ? (
        <video
          src={fileUrl}
          controls
          className="w-full max-h-64 rounded border border-slate-200"
          preload="metadata"
        >
          您的浏览器不支持视频播放
        </video>
      ) : (
        <audio
          src={fileUrl}
          controls
          className="w-full"
          preload="metadata"
        >
          您的浏览器不支持音频播放
        </audio>
      )}
    </div>
  )
}