import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faChevronLeft, faChevronRight } from '@fortawesome/free-solid-svg-icons'
import { useCalendarStore } from '../lib/store'
import { isAtMinYear, isBeforeMinMonth } from '../lib/month'
import { getMonthLabels } from '../lib/monthPicker'
import { clampPopupLeft, placePopupVertically } from '../lib/layout'
import { APP_THEMES } from '../lib/types'

interface MonthPickerProps {
  /** 位置の基準になる要素（ポップアップの offsetParent） */
  anchorRef: RefObject<HTMLDivElement>
  onClose: () => void
}

/** 年と月を一度に選ぶポップアップ。開くたびにマウントする */
export function MonthPicker({ anchorRef, onClose }: MonthPickerProps) {
  const { t } = useTranslation()
  const view = useCalendarStore((state) => state.view)
  const setView = useCalendarStore((state) => state.setView)
  const settings = useCalendarStore((state) => state.settings)
  const appTheme = APP_THEMES[settings.appTheme]
  const [year, setYear] = useState(view.year)
  const [position, setPosition] = useState<{ left: number; top: number; maxHeight: number }>()
  const popupRef = useRef<HTMLDivElement>(null)
  const currentMonthRef = useRef<HTMLButtonElement>(null)

  const yearSuffix = t('calendar.yearSuffix')
  const monthNames = t('calendar.monthNames', { returnObjects: true }) as string[] | string
  const monthLabels = getMonthLabels(yearSuffix, monthNames, t('calendar.monthSuffix'))
  const atMinYear = isAtMinYear(year)

  // タイトルの中央・直下に合わせつつ、画面からはみ出さない位置にする
  useLayoutEffect(() => {
    const updatePosition = () => {
      const anchor = anchorRef.current
      const popup = popupRef.current
      if (!anchor || !popup) return
      const anchorRect = anchor.getBoundingClientRect()
      const width = popup.offsetWidth
      // 高さを制限した後の再計算でも、中身全体の高さを使う
      const height = popup.scrollHeight + popup.offsetHeight - popup.clientHeight
      const centered = anchorRect.left + anchorRect.width / 2 - width / 2
      const viewportWidth = document.documentElement.clientWidth
      const { top, maxHeight } = placePopupVertically(anchorRect.bottom, height, window.innerHeight)
      setPosition({
        left: clampPopupLeft(centered, width, viewportWidth) - anchorRect.left,
        top: top - anchorRect.top,
        maxHeight,
      })
    }
    updatePosition()
    window.addEventListener('resize', updatePosition)
    return () => window.removeEventListener('resize', updatePosition)
  }, [anchorRef])

  useEffect(() => {
    currentMonthRef.current?.focus({ preventScroll: true })
  }, [])

  const handleSelect = (month: number) => {
    setView(year, month)
    onClose()
  }

  return (
    <div
      ref={popupRef}
      role="dialog"
      aria-label={t('aria.monthPicker')}
      className="absolute z-50 w-[240px] max-w-[calc(100vw-16px)] overflow-y-auto overscroll-contain rounded-lg border p-2 shadow-lg"
      style={{
        ...position,
        backgroundColor: appTheme.surface,
        color: appTheme.text,
        borderColor: `${appTheme.textMuted}40`,
      }}
    >
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => {
            if (!atMinYear) setYear(year - 1)
          }}
          // disabled にするとフォーカスが body へ落ちるため aria-disabled にする
          aria-disabled={atMinYear}
          className={`h-8 w-10 rounded transition-opacity ${atMinYear ? 'cursor-default opacity-30' : 'hover:opacity-70'}`}
          aria-label={t('aria.previousYear')}
        >
          <FontAwesomeIcon icon={faChevronLeft} />
        </button>
        <span className="text-sm font-bold" aria-live="polite">
          {year}
          {yearSuffix}
        </span>
        <button
          type="button"
          onClick={() => setYear(year + 1)}
          className="h-8 w-10 rounded transition-opacity hover:opacity-70"
          aria-label={t('aria.nextYear')}
        >
          <FontAwesomeIcon icon={faChevronRight} />
        </button>
      </div>
      <div className="mt-2 grid grid-cols-4 gap-1">
        {monthLabels.map((label, month) => {
          const isCurrent = year === view.year && month === view.month
          return (
            <button
              key={month}
              ref={month === view.month ? currentMonthRef : undefined}
              type="button"
              onClick={() => handleSelect(month)}
              disabled={isBeforeMinMonth(year, month)}
              aria-current={isCurrent ? 'date' : undefined}
              className="h-9 whitespace-nowrap rounded text-xs transition-opacity hover:opacity-70 disabled:opacity-30"
              style={{
                backgroundColor: isCurrent ? appTheme.accent : appTheme.bg,
                color: isCurrent ? '#ffffff' : appTheme.text,
              }}
            >
              {label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
