import { useCallback, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faChevronDown } from '@fortawesome/free-solid-svg-icons'
import { useCalendarStore } from '../lib/store'
import { isAtMinMonth } from '../lib/month'
import { useFitHeaderTitle } from '../hooks/useFitHeaderTitle'
import { isOutsideElements } from '../lib/monthPicker'
import { APP_THEMES } from '../lib/types'
import { MonthPicker } from './MonthPicker'

interface MonthSelectorProps {
  title: string
  /** 年月選択UIの開閉。カレンダー内の年月表示からも開くため親が持つ */
  isPickerOpen: boolean
  onPickerOpenChange: (open: boolean) => void
}

export function MonthSelector({ title, isPickerOpen, onPickerOpenChange }: MonthSelectorProps) {
  const { t } = useTranslation()
  const view = useCalendarStore((state) => state.view)
  const goToPrevMonth = useCalendarStore((state) => state.goToPrevMonth)
  const goToNextMonth = useCalendarStore((state) => state.goToNextMonth)
  const settings = useCalendarStore((state) => state.settings)
  const appTheme = APP_THEMES[settings.appTheme]
  const containerRef = useRef<HTMLDivElement>(null)
  const titleButtonRef = useRef<HTMLButtonElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  useFitHeaderTitle(containerRef, headingRef, title)

  const closePicker = useCallback(() => {
    onPickerOpenChange(false)
    titleButtonRef.current?.focus({ preventScroll: true })
  }, [onPickerOpenChange])

  // 開いている間に表示月が変わったら閉じる（選択中の年や月が古いまま残らないように）
  const monthKey = `${view.year}-${view.month}`
  const lastMonthKeyRef = useRef(monthKey)
  useEffect(() => {
    if (lastMonthKeyRef.current === monthKey) return
    lastMonthKeyRef.current = monthKey
    onPickerOpenChange(false)
  }, [monthKey, onPickerOpenChange])

  // 外側タップ・フォーカスの移動・Escape で閉じる
  useEffect(() => {
    if (!isPickerOpen) return

    // ポップアップと開閉ボタン以外への操作・フォーカス移動で閉じる。
    // タッチ操作では mousedown が発火しない場合があるため pointerdown を使う
    const handleOutside = (event: Event) => {
      const dialog = containerRef.current?.querySelector('[role="dialog"]')
      // 外へ移ったフォーカスは奪い返さない
      if (isOutsideElements(event.target as Node, [titleButtonRef.current, dialog])) {
        onPickerOpenChange(false)
      }
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closePicker()
    }

    document.addEventListener('pointerdown', handleOutside)
    document.addEventListener('focusin', handleOutside)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handleOutside)
      document.removeEventListener('focusin', handleOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isPickerOpen, onPickerOpenChange, closePicker])

  return (
    <div ref={containerRef} className="relative flex items-center gap-1">
      <button
        onClick={goToPrevMonth}
        disabled={isAtMinMonth(view)}
        className="px-1 text-lg transition-opacity hover:opacity-70 disabled:opacity-30"
        style={{ color: appTheme.text }}
        aria-label={t('aria.previousMonth')}
      >
        ◀
      </button>

      <h1
        ref={headingRef}
        className="whitespace-nowrap text-lg font-bold max-[420px]:text-base"
        style={{ color: appTheme.text }}
      >
        <button
          ref={titleButtonRef}
          type="button"
          onClick={() => onPickerOpenChange(!isPickerOpen)}
          className="relative block font-bold transition-opacity hover:opacity-70"
          aria-haspopup="dialog"
          aria-expanded={isPickerOpen}
          aria-label={t('aria.openMonthPicker', { title })}
        >
          {title}
          {/* 開けることを示す印。狭い画面でヘッダーの幅を増やさないようタイトルの下に重ねる */}
          <span className="absolute left-1/2 top-full -translate-x-1/2 text-[10px] leading-none">
            <FontAwesomeIcon
              icon={faChevronDown}
              className={`transition-transform duration-150 ${isPickerOpen ? 'rotate-180' : ''}`}
              style={{ color: appTheme.accent }}
            />
          </span>
        </button>
      </h1>

      {/* 開閉ボタンの直後に置き、Tab でそのまま中へ移れるようにする */}
      {isPickerOpen && <MonthPicker anchorRef={containerRef} onClose={closePicker} />}

      <button
        onClick={goToNextMonth}
        className="px-1 text-lg transition-opacity hover:opacity-70"
        style={{ color: appTheme.text }}
        aria-label={t('aria.nextMonth')}
      >
        ▶
      </button>
    </div>
  )
}
