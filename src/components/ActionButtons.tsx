import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faShareNodes, faFileArrowDown } from '@fortawesome/free-solid-svg-icons'
import { dataURLToBlob, downloadBlob, shareBlob } from '../lib/capture'
import { useCalendarStore } from '../lib/store'
import { APP_THEMES } from '../lib/types'
import type { CalendarGridCanvasHandle } from './CalendarGridCanvas'

interface ActionButtonsProps {
  calendarRef: React.RefObject<CalendarGridCanvasHandle>
  filename: string
}

export function ActionButtons({ calendarRef, filename }: ActionButtonsProps) {
  const { t } = useTranslation()
  const settings = useCalendarStore((state) => state.settings)
  const appTheme = APP_THEMES[settings.appTheme]
  const [isProcessing, setIsProcessing] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  const showMessage = (text: string) => {
    setMessage(text)
    setTimeout(() => setMessage(null), 2000)
  }

  const handleShare = async () => {
    if (!calendarRef.current || isProcessing) return
    setIsProcessing(true)

    try {
      const dataURL = calendarRef.current.toDataURL(2)
      if (!dataURL) throw new Error('Failed to get image')
      const blob = dataURLToBlob(dataURL)
      const result = await shareBlob(blob, filename, '3 min. Calendar')
      if (result === 'copied') {
        showMessage(t('messages.copied'))
      }
    } catch {
      showMessage(t('messages.shareFailed'))
    } finally {
      setIsProcessing(false)
    }
  }

  const handleDownload = async () => {
    if (!calendarRef.current || isProcessing) return
    setIsProcessing(true)

    try {
      const dataURL = calendarRef.current.toDataURL(2)
      if (!dataURL) throw new Error('Failed to get image')
      downloadBlob(dataURLToBlob(dataURL), filename)
      showMessage(t('messages.downloaded'))
    } catch {
      showMessage(t('messages.downloadFailed'))
    } finally {
      setIsProcessing(false)
    }
  }

  return (
    <div className="relative flex items-center gap-2">
      {/* シェアボタン */}
      <button
        onClick={handleShare}
        disabled={isProcessing}
        className="flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 text-xs text-white transition-opacity hover:opacity-80 disabled:opacity-50"
        style={{ backgroundColor: appTheme.accent }}
        title={t('actions.share')}
      >
        <FontAwesomeIcon icon={faShareNodes} />
        <span>{t('actions.share')}</span>
      </button>

      {/* ダウンロードボタン（画像として保存） */}
      <button
        onClick={handleDownload}
        disabled={isProcessing}
        className="flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2 text-xs transition-opacity hover:opacity-80 disabled:opacity-50"
        style={{
          backgroundColor: appTheme.surface,
          color: appTheme.text,
          borderColor: `${appTheme.textMuted}40`,
        }}
        title={t('actions.download')}
      >
        <FontAwesomeIcon icon={faFileArrowDown} />
        <span>{t('actions.download')}</span>
      </button>

      {/* メッセージ表示（ポップアップ） */}
      {message && (
        <div
          className="absolute left-1/2 top-full z-50 mt-2 -translate-x-1/2 whitespace-nowrap rounded px-3 py-1 text-xs shadow-lg"
          style={{ backgroundColor: appTheme.surface, color: appTheme.text }}
        >
          {message}
        </div>
      )}
    </div>
  )
}
