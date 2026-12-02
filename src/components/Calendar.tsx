import { useRef, useState, useEffect, useLayoutEffect, useMemo, useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faGear, faCopy } from '@fortawesome/free-solid-svg-icons'
import { useCalendarStore } from '../lib/store'
import { APP_THEMES } from '../lib/types'
import { useFitHeaderTitle } from '../hooks/useFitHeaderTitle'
import { useFitTagline } from '../hooks/useFitTagline'
import { widestTitleCandidates } from '../lib/taglineFit'
import { AppHeader } from './AppHeader'
import { MonthSelector } from './MonthSelector'
import { CalendarGridCanvas, type CalendarGridCanvasHandle } from './CalendarGridCanvas'
import { CalendarThemeSelector } from './CalendarThemeSelector'
import { DayEditor } from './DayEditor'
import { ActionButtons } from './ActionButtons'
import { SettingsPanel } from './SettingsPanel'

export function Calendar() {
  const { t } = useTranslation()
  const view = useCalendarStore((state) => state.view)
  const settings = useCalendarStore((state) => state.settings)
  const copyFromPreviousMonth = useCalendarStore((state) => state.copyFromPreviousMonth)
  const getCalendarComment = useCalendarStore((state) => state.getCalendarComment)
  const updateCalendarComment = useCalendarStore((state) => state.updateCalendarComment)
  const appTheme = APP_THEMES[settings.appTheme]
  const calendarRef = useRef<CalendarGridCanvasHandle>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [monthPickerOpen, setMonthPickerOpen] = useState(false)
  const [isCopying, setIsCopying] = useState(false)
  const [comment, setComment] = useState('')
  // コメント入力欄ラッパ。実測してDayEditorが下に確保すべき余白として渡す（画面外に消さない）
  const commentBoxRef = useRef<HTMLDivElement>(null)
  // 単一行inputの概算初期値。useLayoutEffectの実測で即上書きされるが、初回フレームでリストが過大高さになるのを防ぐ
  const [commentReserve, setCommentReserve] = useState(44)

  // コメント欄の高さを実測し、DayEditorの下端reserveとして反映する
  useLayoutEffect(() => {
    const box = commentBoxRef.current
    if (!box) return
    const measure = () => {
      // offsetHeightはマージンを含まないので、ラッパのmt-2(8px)分を足して下の余白を確保する
      setCommentReserve(box.offsetHeight + 8)
    }
    measure()
    window.addEventListener('resize', measure)
    const ro = new ResizeObserver(measure)
    ro.observe(box)
    return () => {
      window.removeEventListener('resize', measure)
      ro.disconnect()
    }
  }, [])

  // 月が変わったらコメントを読み込む
  useEffect(() => {
    setComment(getCalendarComment(view.year, view.month))
  }, [view.year, view.month, getCalendarComment])

  const handleCopyFromPrev = async () => {
    if (isCopying) return
    setIsCopying(true)
    await copyFromPreviousMonth()
    setIsCopying(false)
  }

  const formatTitle = useCallback(
    (year: number | string, month: number) => {
      const monthNames = t('calendar.monthNames', { returnObjects: true }) as string[] | string
      const monthName = Array.isArray(monthNames) ? monthNames[month] : String(month + 1)
      return t('calendar.yearMonth', { year, month: month + 1, monthName })
    },
    [t]
  )
  const title = formatTitle(view.year, view.month)
  const titleCandidates = useMemo(() => widestTitleCandidates(formatTitle), [formatTitle])
  const filename = `calendar-${view.year}-${String(view.month + 1).padStart(2, '0')}`

  const headerRowRef = useRef<HTMLDivElement>(null)
  const appHeaderRef = useRef<HTMLElement>(null)
  const appNameRef = useRef<HTMLButtonElement>(null)
  const monthSelectorRef = useRef<HTMLDivElement>(null)
  const monthTitleRef = useRef<HTMLHeadingElement>(null)
  const settingsButtonRef = useRef<HTMLButtonElement>(null)
  const taglineRef = useRef<HTMLParagraphElement>(null)
  useFitHeaderTitle(
    {
      row: headerRowRef,
      appHeader: appHeaderRef,
      appName: appNameRef,
      monthSelector: monthSelectorRef,
      title: monthTitleRef,
      settingsButton: settingsButtonRef,
    },
    title
  )
  useFitTagline(
    { row: headerRowRef, appName: appNameRef, tagline: taglineRef, limit: monthSelectorRef },
    t('app.tagline'),
    {
      appHeader: appHeaderRef,
      title: monthTitleRef,
      settingsButton: settingsButtonRef,
      candidates: titleCandidates,
    }
  )

  // overflow-x-clip: スワイプ中のスライドが画面外にはみ出しても横スクロールを生まないよう、横方向だけ切る
  return (
    <div className="mx-auto max-w-6xl overflow-x-clip px-2">
      {/* アプリヘッダー + 月セレクター */}
      <div ref={headerRowRef} className="flex items-center justify-between">
        <AppHeader headerRef={appHeaderRef} nameButtonRef={appNameRef} taglineRef={taglineRef} />
        <MonthSelector
          title={title}
          containerRef={monthSelectorRef}
          headingRef={monthTitleRef}
          isPickerOpen={monthPickerOpen}
          onPickerOpenChange={setMonthPickerOpen}
        />
        <button
          ref={settingsButtonRef}
          onClick={() => setSettingsOpen(true)}
          className="p-1 text-base transition-opacity hover:opacity-60"
          style={{ color: appTheme.textMuted }}
        >
          <FontAwesomeIcon icon={faGear} />
        </button>
      </div>

      {/* レスポンシブ: モバイルは縦並び、デスクトップは横並び */}
      <div className="mt-2 flex flex-col gap-2 lg:flex-row lg:items-start">
        {/* カレンダーグリッド + コントロール（テーマ＆アクション） */}
        <div className="flex flex-col items-center gap-2 lg:w-1/2">
          <CalendarGridCanvas
            ref={calendarRef}
            comment={comment}
            onYearMonthPress={() => setMonthPickerOpen(true)}
          />
          <div className="flex w-full flex-wrap items-center justify-center gap-1.5">
            <CalendarThemeSelector />
            <button
              onClick={handleCopyFromPrev}
              disabled={isCopying}
              className="flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2 text-xs transition-opacity hover:opacity-80 disabled:opacity-50"
              style={{
                backgroundColor: appTheme.surface,
                color: appTheme.text,
                borderColor: `${appTheme.textMuted}40`,
              }}
            >
              <FontAwesomeIcon icon={faCopy} />
              <span>{t('actions.copyFromPrevShort')}</span>
            </button>
            <ActionButtons calendarRef={calendarRef} filename={filename} />
          </div>
        </div>
        {/* 日ごとの編集領域 */}
        <div className="lg:w-1/2">
          <DayEditor reserveBottom={commentReserve} />
          {/* コメント入力欄 */}
          <div ref={commentBoxRef} className="mt-2">
            <input
              id="calendar-comment-input"
              type="text"
              value={comment}
              onChange={(e) => {
                setComment(e.target.value)
                updateCalendarComment(view.year, view.month, e.target.value)
              }}
              placeholder={t('calendar.commentPlaceholder')}
              className="w-full rounded border px-2 py-1 text-sm focus:outline-none"
              style={{
                backgroundColor: appTheme.surface,
                borderColor: appTheme.textMuted,
                color: appTheme.text,
              }}
            />
          </div>
        </div>
      </div>

      {/* 設定パネル */}
      <SettingsPanel isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  )
}
