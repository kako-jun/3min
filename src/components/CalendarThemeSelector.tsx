import { useState, useRef, useEffect, useLayoutEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faPalette, faTableCells, faSquare, faChevronDown } from '@fortawesome/free-solid-svg-icons'
import { useCalendarStore } from '../lib/store'
import { isOutsideElements } from '../lib/monthPicker'
import { THEMES, APP_THEMES, type CalendarThemeId, type GridStyle } from '../lib/types'

// 上段: 明るい系（白→虹）
const LIGHT_THEME_IDS: CalendarThemeId[] = [
  'light',
  'light-red',
  'light-orange',
  'light-yellow',
  'light-green',
  'light-blue',
  'light-purple',
]

// 下段: 暗い系（黒→虹）
const DARK_THEME_IDS: CalendarThemeId[] = [
  'dark',
  'dark-red',
  'dark-orange',
  'dark-yellow',
  'dark-green',
  'dark-blue',
  'dark-purple',
]

export function CalendarThemeSelector() {
  const { t } = useTranslation()
  const settings = useCalendarStore((state) => state.settings)
  const view = useCalendarStore((state) => state.view)
  // スライスを直接購読する。getter 関数経由だと参照が安定で、テーマ/グリッド変更時に
  // この選択リング（白枠）が再レンダされず追従しない（Canvas はスライス購読済みなので本体だけ反映される）
  const calendarThemes = useCalendarStore((state) => state.calendarThemes)
  const calendarGridStyles = useCalendarStore((state) => state.calendarGridStyles)
  const updateCalendarTheme = useCalendarStore((state) => state.updateCalendarTheme)
  const updateCalendarGridStyle = useCalendarStore((state) => state.updateCalendarGridStyle)
  const appTheme = APP_THEMES[settings.appTheme]
  const [isOpen, setIsOpen] = useState(false)
  const [popupLeft, setPopupLeft] = useState(0)
  const containerRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const popupRef = useRef<HTMLDivElement>(null)

  // 現在表示中の月のテーマとグリッドスタイルを取得（store の getter と同じフォールバック）
  const monthKey = `${view.year}-${String(view.month + 1).padStart(2, '0')}`
  const currentThemeId = calendarThemes[monthKey] ?? settings.calendarTheme
  const currentGridStyle = calendarGridStyles[monthKey] ?? 'rounded'

  const handleThemeChange = (theme: CalendarThemeId) => {
    updateCalendarTheme(view.year, view.month, theme)
    // クリックしても閉じない（次々とプレビューできる）
  }

  const handleGridStyleChange = (style: GridStyle) => {
    updateCalendarGridStyle(view.year, view.month, style)
  }

  // ビューポート端でポップアップが切れないよう、開くたびに左右位置を収める。
  useLayoutEffect(() => {
    if (!isOpen) return

    const updatePopupPosition = () => {
      const button = buttonRef.current
      const container = containerRef.current
      const popup = popupRef.current
      if (!button || !container || !popup) return

      const margin = 8
      const viewportWidth = document.documentElement.clientWidth
      const popupWidth = popup.getBoundingClientRect().width
      const maxLeft = Math.max(margin, viewportWidth - popupWidth - margin)
      const viewportLeft = Math.min(Math.max(button.getBoundingClientRect().left, margin), maxLeft)

      setPopupLeft(viewportLeft - container.getBoundingClientRect().left)
    }

    updatePopupPosition()
    window.addEventListener('resize', updatePopupPosition)
    window.addEventListener('scroll', updatePopupPosition, true)
    return () => {
      window.removeEventListener('resize', updatePopupPosition)
      window.removeEventListener('scroll', updatePopupPosition, true)
    }
  }, [isOpen])

  // 外側クリック・フォーカスの移動・Escape で閉じる
  useEffect(() => {
    if (!isOpen) return

    const handleOutside = (event: Event) => {
      if (isOutsideElements(event.target as Node, [containerRef.current])) {
        setIsOpen(false)
      }
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setIsOpen(false)
      buttonRef.current?.focus({ preventScroll: true })
    }

    // タッチ操作では mousedown が発火しない場合があるため pointerdown を使う
    document.addEventListener('pointerdown', handleOutside)
    document.addEventListener('focusin', handleOutside)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handleOutside)
      document.removeEventListener('focusin', handleOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  const currentTheme = THEMES[currentThemeId]

  return (
    <div className="relative" ref={containerRef}>
      {/* テーマ選択トグルボタン */}
      <button
        ref={buttonRef}
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        className="flex h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2 text-xs transition-opacity hover:opacity-80"
        style={{
          backgroundColor: appTheme.surface,
          color: appTheme.text,
          borderColor: `${appTheme.textMuted}40`,
        }}
        title={t('settings.calendarTheme')}
      >
        <FontAwesomeIcon icon={faPalette} />
        <span className="h-3 w-3 rounded-full" style={{ backgroundColor: currentTheme.bg }} />
        <FontAwesomeIcon
          icon={faChevronDown}
          className={`text-[10px] transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>

      {/* テーマ選択ポップアップ */}
      {isOpen && (
        <div
          ref={popupRef}
          className="absolute z-10 mt-1 w-[208px] max-w-[calc(100vw-16px)] rounded-lg p-2 shadow-lg"
          style={{ backgroundColor: appTheme.surface, left: popupLeft }}
        >
          {/* テーマカラー選択（2段） */}
          <div className="flex flex-col gap-1">
            {/* 上段: 明るい系 */}
            <div className="grid grid-cols-[repeat(auto-fit,minmax(24px,1fr))] justify-items-center gap-1">
              {LIGHT_THEME_IDS.map((themeId) => {
                const theme = THEMES[themeId]
                const isSelected = currentThemeId === themeId

                return (
                  <button
                    key={themeId}
                    onClick={() => handleThemeChange(themeId)}
                    className={`flex h-6 w-6 items-center justify-center rounded-full transition-all ${
                      isSelected ? 'ring-2 ring-offset-1' : 'opacity-70 hover:opacity-100'
                    }`}
                    style={{
                      backgroundColor: theme.bg,
                      // @ts-expect-error CSS custom property for Tailwind ring color
                      '--tw-ring-color': isSelected ? appTheme.accent : undefined,
                      '--tw-ring-offset-color': appTheme.surface,
                    }}
                    title={t(`calendarThemes.${themeId}`)}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: theme.surface }}
                    />
                  </button>
                )
              })}
            </div>
            {/* 下段: 暗い系 */}
            <div className="grid grid-cols-[repeat(auto-fit,minmax(24px,1fr))] justify-items-center gap-1">
              {DARK_THEME_IDS.map((themeId) => {
                const theme = THEMES[themeId]
                const isSelected = currentThemeId === themeId

                return (
                  <button
                    key={themeId}
                    onClick={() => handleThemeChange(themeId)}
                    className={`flex h-6 w-6 items-center justify-center rounded-full transition-all ${
                      isSelected ? 'ring-2 ring-offset-1' : 'opacity-70 hover:opacity-100'
                    }`}
                    style={{
                      backgroundColor: theme.bg,
                      // @ts-expect-error CSS custom property for Tailwind ring color
                      '--tw-ring-color': isSelected ? appTheme.accent : undefined,
                      '--tw-ring-offset-color': appTheme.surface,
                    }}
                    title={t(`calendarThemes.${themeId}`)}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: theme.surface }}
                    />
                  </button>
                )
              })}
            </div>
          </div>

          {/* 区切り線 */}
          <div className="my-2 border-t" style={{ borderColor: `${appTheme.textMuted}40` }} />

          {/* グリッドスタイル選択 */}
          <div className="flex items-center justify-center gap-1">
            <button
              onClick={() => handleGridStyleChange('rounded')}
              className={`flex h-7 w-7 items-center justify-center rounded transition-all ${
                currentGridStyle === 'rounded'
                  ? 'ring-2 ring-offset-1'
                  : 'opacity-50 hover:opacity-100'
              }`}
              style={{
                backgroundColor: appTheme.bg,
                color: appTheme.text,
                // @ts-expect-error CSS custom property for Tailwind ring color
                '--tw-ring-color': currentGridStyle === 'rounded' ? appTheme.accent : undefined,
                '--tw-ring-offset-color': appTheme.surface,
              }}
              title={t('gridStyles.rounded')}
            >
              <FontAwesomeIcon icon={faSquare} className="text-xs" />
            </button>
            <button
              onClick={() => handleGridStyleChange('lined')}
              className={`flex h-7 w-7 items-center justify-center rounded transition-all ${
                currentGridStyle === 'lined'
                  ? 'ring-2 ring-offset-1'
                  : 'opacity-50 hover:opacity-100'
              }`}
              style={{
                backgroundColor: appTheme.bg,
                color: appTheme.text,
                // @ts-expect-error CSS custom property for Tailwind ring color
                '--tw-ring-color': currentGridStyle === 'lined' ? appTheme.accent : undefined,
                '--tw-ring-offset-color': appTheme.surface,
              }}
              title={t('gridStyles.lined')}
            >
              <FontAwesomeIcon icon={faTableCells} className="text-xs" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
