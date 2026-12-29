import {
  useRef,
  useEffect,
  useState,
  useCallback,
  useMemo,
  forwardRef,
  useImperativeHandle,
  type KeyboardEvent as ReactKeyboardEvent,
  type FocusEvent as ReactFocusEvent,
} from 'react'
import { Stage, Layer, Rect, Text, Group, Circle, Line, Image as KonvaImage } from 'react-konva'
import { useTranslation } from 'react-i18next'
import Konva from 'konva'
import { useCalendarStore } from '../lib/store'
import { getCalendarDays, getWeekdayHeaders, getYearMonthParams } from '../lib/calendar'
import {
  isArrowKey,
  isSelectionKey,
  moveFocusedDate,
  initialFocusedDate,
  focusWithinGrid,
} from '../lib/calendarKeyboard'
import { isHoliday } from '../lib/holidays'
import { getRokuyoName } from '../lib/rokuyo'
import { getWarekiYear } from '../lib/wareki'
import { useMonthSwipe } from '../hooks/useMonthSwipe'
import { createHitAreaProps } from '../lib/hitArea'
import { countTextLines, fitFreeTextFontSize } from '../lib/cellText'
import { useFontLoadCount } from '../hooks/useFontLoadCount'
import { THEMES, SYMBOL_STYLES, STAMP_STYLES } from '../lib/types'

/** 記号系スタイルを取得 */
function getSymbolStyle(symbolKey: string | null | undefined) {
  if (!symbolKey) return null
  return SYMBOL_STYLES.find((s) => s.key === symbolKey) ?? null
}

/** スタンプ系スタイルを取得 */
function getStampStyle(stampKey: string | null | undefined) {
  if (!stampKey) return null
  return STAMP_STYLES.find((s) => s.key === stampKey) ?? null
}

/** Canvas のベースサイズ（論理ピクセル） */
const BASE_SIZE = 500
const PADDING = 12
const HEADER_HEIGHT = 32
const WEEKDAY_HEADER_HEIGHT = 28
const GAP = 4
const CELL_RADIUS = 4
/** 年月表示（ヘッダー右側）のタップ領域の幅 */
const YEAR_MONTH_HIT_WIDTH = 160
/**
 * 年月表示のタップ領域の高さ（上端から）。狭い画面でも指で押せるよう曜日ヘッダーの下端まで取る。
 * 日付セルには重ならない
 */
const YEAR_MONTH_HIT_HEIGHT = PADDING + HEADER_HEIGHT + 8 + WEEKDAY_HEADER_HEIGHT

/** フォントファミリー（index.cssと同じ） */
const FONT_FAMILY =
  'Inter, "Zen Kaku Gothic Antique", "Noto Sans SC", system-ui, Avenir, Helvetica, Arial, sans-serif'

/** アニメーション付き選択枠 */
interface SelectionRectProps {
  days: ReturnType<typeof getCalendarDays>
  selectedDate: string | null
  getCellPosition: (index: number) => { x: number; y: number }
  cellWidth: number
  cellHeight: number
  theme: (typeof THEMES)[keyof typeof THEMES]
  isLinedStyle: boolean
}

function SelectionRect({
  days,
  selectedDate,
  getCellPosition,
  cellWidth,
  cellHeight,
  theme,
  isLinedStyle,
}: SelectionRectProps) {
  const [animatedPos, setAnimatedPos] = useState<{ x: number; y: number } | null>(null)
  const animationRef = useRef<number | null>(null)

  const selectedIndex = days.findIndex((d) => d.dateString === selectedDate)
  const targetPos = selectedIndex !== -1 ? getCellPosition(selectedIndex) : null

  useEffect(() => {
    if (!targetPos) {
      setAnimatedPos(null)
      return
    }

    // 初回または月が変わった場合は即座に移動
    if (!animatedPos) {
      setAnimatedPos(targetPos)
      return
    }

    // アニメーション
    const startPos = { ...animatedPos }
    const startTime = performance.now()
    const duration = 150 // ms

    const animate = (currentTime: number) => {
      const elapsed = currentTime - startTime
      const progress = Math.min(elapsed / duration, 1)
      // easeOutCubic
      const eased = 1 - Math.pow(1 - progress, 3)

      setAnimatedPos({
        x: startPos.x + (targetPos.x - startPos.x) * eased,
        y: startPos.y + (targetPos.y - startPos.y) * eased,
      })

      if (progress < 1) {
        animationRef.current = requestAnimationFrame(animate)
      }
    }

    animationRef.current = requestAnimationFrame(animate)

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current)
      }
    }
  }, [targetPos?.x, targetPos?.y])

  if (!animatedPos) return null

  return (
    <Rect
      x={animatedPos.x}
      y={animatedPos.y}
      width={cellWidth}
      height={cellHeight}
      stroke={theme.accent}
      strokeWidth={2}
      cornerRadius={isLinedStyle ? 0 : CELL_RADIUS}
    />
  )
}

/** キーボードフォーカス中のセル枠（選択枠の実線と区別できるよう破線で描く） */
interface FocusRectProps {
  days: ReturnType<typeof getCalendarDays>
  focusedDate: string | null
  getCellPosition: (index: number) => { x: number; y: number }
  cellWidth: number
  cellHeight: number
  theme: (typeof THEMES)[keyof typeof THEMES]
  isLinedStyle: boolean
}

function FocusRect({
  days,
  focusedDate,
  getCellPosition,
  cellWidth,
  cellHeight,
  theme,
  isLinedStyle,
}: FocusRectProps) {
  const focusedIndex = days.findIndex((d) => d.dateString === focusedDate)
  if (focusedIndex === -1) return null
  const pos = getCellPosition(focusedIndex)

  return (
    <Rect
      x={pos.x + 2}
      y={pos.y + 2}
      width={cellWidth - 4}
      height={cellHeight - 4}
      stroke={theme.text}
      strokeWidth={2}
      dash={[6, 4]}
      cornerRadius={isLinedStyle ? 0 : CELL_RADIUS}
      listening={false}
    />
  )
}

/** 画像をロードする */
function useLoadImage(src: string | null): HTMLImageElement | null {
  const [image, setImage] = useState<HTMLImageElement | null>(null)

  useEffect(() => {
    if (!src) {
      setImage(null)
      return
    }
    const img = new window.Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => setImage(img)
    img.onerror = () => setImage(null)
    img.src = src
  }, [src])

  return image
}

export interface CalendarGridCanvasHandle {
  toDataURL: (pixelRatio?: number) => string
}

interface CalendarGridCanvasProps {
  comment?: string
  /** カレンダー内の年月表示がタップ・クリックされた */
  onYearMonthPress?: () => void
}

export const CalendarGridCanvas = forwardRef<CalendarGridCanvasHandle, CalendarGridCanvasProps>(
  function CalendarGridCanvas({ comment: propComment, onYearMonthPress }, ref) {
    const { t } = useTranslation()
    const stageRef = useRef<Konva.Stage>(null)
    const calendarLayerRef = useRef<Konva.Layer>(null)
    const selectionLayerRef = useRef<Konva.Layer>(null)

    const view = useCalendarStore((state) => state.view)
    const settings = useCalendarStore((state) => state.settings)
    const entries = useCalendarStore((state) => state.entries)
    const calendarComments = useCalendarStore((state) => state.calendarComments)
    const selectedDate = useCalendarStore((state) => state.selectedDate)
    const setSelectedDate = useCalendarStore((state) => state.setSelectedDate)
    const goToPrevMonth = useCalendarStore((state) => state.goToPrevMonth)
    const goToNextMonth = useCalendarStore((state) => state.goToNextMonth)
    // 状態変更を検知するために直接購読
    const calendarThemes = useCalendarStore((state) => state.calendarThemes)
    const calendarGridStyles = useCalendarStore((state) => state.calendarGridStyles)
    const getCalendarTheme = useCalendarStore((state) => state.getCalendarTheme)
    const getCalendarGridStyle = useCalendarStore((state) => state.getCalendarGridStyle)
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    ;(void calendarThemes, calendarGridStyles) // 購読のみ、直接使用はgetterで行う

    const days = getCalendarDays(view.year, view.month, settings.weekStartsOn)
    const weekdays = getWeekdayHeaders(settings.weekStartsOn)
    const yearMonthParams = getYearMonthParams(view.year, view.month)
    const gridStyle = getCalendarGridStyle(view.year, view.month)
    const isLinedStyle = gridStyle === 'lined'
    const rowCount = Math.ceil(days.length / 7)

    // 月ごとのカレンダーテーマ
    const calendarThemeId = getCalendarTheme(view.year, view.month)
    const theme = THEMES[calendarThemeId]
    const isDarkTheme = calendarThemeId.startsWith('dark')

    // 罫線色
    const lineColor = `${theme.textMuted}60`

    // 月のコメント
    const commentKey = `${view.year}-${String(view.month + 1).padStart(2, '0')}`
    const storedComment = calendarComments[commentKey] ?? ''
    const comment = propComment !== undefined ? propComment : storedComment

    // 背景画像
    const backgroundImage = useLoadImage(settings.backgroundImage)
    // 店名ロゴ
    const shopLogoImage = useLoadImage(settings.shopLogo)

    // Web フォントが後から届いたら、予定テキストを測り直して描き直す
    const fontLoadCount = useFontLoadCount()
    // 同じ入力は測り直さない（コメントの打鍵などで再描画のたびに全セルを測らない）。
    // フォントが届くたびに作り直して捨てる
    const fontSizeCache = useMemo(() => new Map<string, number>(), [fontLoadCount])

    const entryMap = useMemo(() => {
      const map = new Map<string, (typeof entries)[number]>()
      for (const e of entries) {
        map.set(e.date, e)
      }
      return map
    }, [entries])

    const getEntry = useCallback((date: string) => entryMap.get(date), [entryMap])

    // コンテナのサイズに合わせてスケール
    const [containerSize, setContainerSize] = useState(BASE_SIZE)
    const containerRef = useRef<HTMLDivElement>(null)

    useEffect(() => {
      const updateSize = () => {
        if (containerRef.current) {
          const width = containerRef.current.clientWidth
          setContainerSize(Math.min(width, BASE_SIZE))
        }
      }
      updateSize()
      window.addEventListener('resize', updateSize)
      return () => window.removeEventListener('resize', updateSize)
    }, [])

    const scale = containerSize / BASE_SIZE

    const suppressTapRef = useMonthSwipe(containerRef, (direction) => {
      if (direction === 'prev') goToPrevMonth()
      else goToNextMonth()
    })

    // キーボード操作: フォーカス中の日付と、キーボード由来のフォーカスが当たっているか
    // （マウス・タッチでコンテナにフォーカスが当たっただけではフォーカス枠を出さない）
    const [focusedDate, setFocusedDate] = useState<string | null>(null)
    const [hasKeyboardFocus, setHasKeyboardFocus] = useState(false)
    // フォーカス日は表示グリッド（前月・翌月の食み出しセルを含む）の内側だけ。
    // グリッドの外の日付は初期値（選択日→今日→表示月の初日）に落とす。
    // 矢印キーで表示月を切り替えることはしない（月移動は既存のボタン／スワイプの役割）。
    const effectiveFocusedDate =
      focusWithinGrid(days, focusedDate) ?? initialFocusedDate(days, selectedDate)
    const focusedDay = effectiveFocusedDate
      ? days.find((d) => d.dateString === effectiveFocusedDate)
      : undefined

    // 日付の選択（マウス・タッチと共通）。選択した日付にキーボードフォーカスも合わせる
    const handleSelectDate = useCallback(
      (dateString: string) => {
        setFocusedDate(dateString)
        setSelectedDate(dateString)
      },
      [setSelectedDate]
    )

    // フォーカスがキーボード由来のときだけフォーカス枠を出す。
    // ブラウザの :focus-visible 判定に寄せ、マウス・タッチでのフォーカスでは立てない。
    // :focus-visible に対応しない環境では従来どおりフォーカス全般で立てる。
    const handleFocus = (e: ReactFocusEvent<HTMLDivElement>) => {
      try {
        setHasKeyboardFocus(e.currentTarget.matches(':focus-visible'))
      } catch {
        setHasKeyboardFocus(true)
      }
    }

    const handleKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
      if (isArrowKey(e.key) || isSelectionKey(e.key)) {
        // キー操作中は確実にキーボードフォーカスとして扱う（:focus-visible の取りこぼし対策）
        setHasKeyboardFocus(true)
      }
      if (isArrowKey(e.key)) {
        e.preventDefault()
        if (!effectiveFocusedDate) return
        const next = moveFocusedDate(effectiveFocusedDate, e.key)
        // グリッドの外へは移動しない（端で止まる。表示月は切り替えない）
        if (next && focusWithinGrid(days, next)) setFocusedDate(next)
        return
      }
      if (isSelectionKey(e.key)) {
        e.preventDefault()
        // マウス・タッチと同じく、選択できるのは表示月の日付だけ
        if (focusedDay?.isCurrentMonth) handleSelectDate(focusedDay.dateString)
      }
    }

    // エクスポート用メソッド
    useImperativeHandle(ref, () => ({
      toDataURL: (pixelRatio = 2) => {
        if (!stageRef.current || !selectionLayerRef.current) return ''
        // 選択枠を非表示にしてエクスポート
        selectionLayerRef.current.hide()
        const dataURL = stageRef.current.toDataURL({ pixelRatio })
        selectionLayerRef.current.show()
        return dataURL
      },
    }))

    // グリッド領域の計算（ヘッダーとの間隔を広げる）
    const gridTop = PADDING + HEADER_HEIGHT + WEEKDAY_HEADER_HEIGHT + 8 + (isLinedStyle ? 0 : GAP)
    const gridHeight = BASE_SIZE - gridTop - PADDING - (comment ? 24 : 0)
    const gridWidth = BASE_SIZE - PADDING * 2
    const cellWidth = isLinedStyle ? gridWidth / 7 : (gridWidth - GAP * 6) / 7
    const cellHeight = isLinedStyle
      ? gridHeight / rowCount
      : (gridHeight - GAP * (rowCount - 1)) / rowCount

    // 日付の色を決定
    const getDayColor = (day: ReturnType<typeof getCalendarDays>[0], holidayInfo: boolean) => {
      if (!day.isCurrentMonth) return theme.textMuted
      const dayOfWeek = day.date.getDay()
      if (holidayInfo || dayOfWeek === 0) return theme.sunday
      if (dayOfWeek === 6) return theme.saturday
      return theme.text
    }

    // セル位置の計算
    const getCellPosition = (index: number) => {
      const col = index % 7
      const row = Math.floor(index / 7)
      if (isLinedStyle) {
        return {
          x: PADDING + col * cellWidth,
          y: gridTop + row * cellHeight,
        }
      }
      return {
        x: PADDING + col * (cellWidth + GAP),
        y: gridTop + row * (cellHeight + GAP),
      }
    }

    return (
      <div
        ref={containerRef}
        tabIndex={0}
        role="grid"
        aria-label={t('aria.calendarGrid', { year: view.year, month: view.month + 1 })}
        onKeyDown={handleKeyDown}
        onFocus={handleFocus}
        onBlur={() => setHasKeyboardFocus(false)}
        style={{
          position: 'relative',
          width: '100%',
          maxWidth: `${BASE_SIZE}px`,
          aspectRatio: '1 / 1',
          // 縦スクロールと拡大はブラウザに任せ、横方向の操作は月移動のスワイプに使う
          touchAction: 'pan-y pinch-zoom',
        }}
      >
        <Stage
          ref={stageRef}
          width={containerSize}
          height={containerSize}
          scaleX={scale}
          scaleY={scale}
        >
          {/* カレンダー本体レイヤー */}
          <Layer ref={calendarLayerRef} listening={false}>
            {/* 背景 */}
            <Rect
              x={0}
              y={0}
              width={BASE_SIZE}
              height={BASE_SIZE}
              fill={theme.surface}
              cornerRadius={8}
            />

            {/* 背景画像 */}
            {backgroundImage &&
              (() => {
                // アスペクト比を維持して、短い方の辺に合わせてクロップ
                const imgWidth = backgroundImage.width
                const imgHeight = backgroundImage.height
                const imgAspect = imgWidth / imgHeight
                const canvasAspect = BASE_SIZE / BASE_SIZE // 1

                let drawWidth: number
                let drawHeight: number
                let offsetX = 0
                let offsetY = 0

                if (imgAspect > canvasAspect) {
                  // 画像が横長 → 高さに合わせて、左右をクロップ
                  drawHeight = BASE_SIZE
                  drawWidth = drawHeight * imgAspect
                  offsetX = -(drawWidth - BASE_SIZE) / 2
                } else {
                  // 画像が縦長 → 幅に合わせて、上下をクロップ
                  drawWidth = BASE_SIZE
                  drawHeight = drawWidth / imgAspect
                  offsetY = -(drawHeight - BASE_SIZE) / 2
                }

                return (
                  <Group
                    clipFunc={(ctx) => {
                      ctx.rect(0, 0, BASE_SIZE, BASE_SIZE)
                    }}
                  >
                    <KonvaImage
                      image={backgroundImage}
                      x={offsetX}
                      y={offsetY}
                      width={drawWidth}
                      height={drawHeight}
                      opacity={settings.backgroundOpacity}
                    />
                  </Group>
                )
              })()}

            {/* ヘッダー: 店名（左）と年月（右） */}
            <Group x={PADDING + 4} y={PADDING + 4}>
              {/* 店名ロゴ */}
              {shopLogoImage && (
                <KonvaImage image={shopLogoImage} x={0} y={0} width={20} height={20} />
              )}
              {/* 店名 */}
              {settings.shopName && (
                <Text
                  x={shopLogoImage ? 24 : 0}
                  y={2}
                  text={settings.shopName}
                  fontSize={14}
                  fontStyle="500"
                  fontFamily={FONT_FAMILY}
                  fill={theme.text}
                />
              )}
            </Group>

            {/* 年月（右寄せ） - 言語に応じて形式を変更、右端からの距離を固定 */}
            {(() => {
              const yearSuffix = t('calendar.yearSuffix')
              const monthNames = t('calendar.monthNames', { returnObjects: true }) as
                | string[]
                | string
              const yearValue = settings.useWareki
                ? getWarekiYear(new Date(view.year, view.month, 1))
                : yearMonthParams.year
              const monthValue = yearMonthParams.month

              // monthNamesが配列として存在する場合は「月名 年」形式（西洋言語）
              const hasMonthNames = Array.isArray(monthNames) && monthNames.length === 12
              const useMonthName = hasMonthNames && !yearSuffix

              // 右端の基準位置
              const rightEdge = BASE_SIZE - PADDING

              if (useMonthName) {
                // 「月名 年」形式: Dec 2025
                const monthName = (monthNames as string[])[view.month]
                const yearText = `${yearValue}`

                return (
                  <Group y={PADDING + 4}>
                    {/* 年 (16px, opacity 0.6) - 右端に配置 */}
                    <Text
                      x={rightEdge}
                      y={8}
                      text={yearText}
                      fontSize={16}
                      fontStyle="bold"
                      fontFamily={FONT_FAMILY}
                      fill={theme.text}
                      opacity={0.6}
                      align="right"
                      width={200}
                      offsetX={200}
                    />
                    {/* 月名 (24px) - 年の左に配置 */}
                    <Text
                      x={rightEdge - 50}
                      y={0}
                      text={monthName}
                      fontSize={24}
                      fontStyle="bold"
                      fontFamily={FONT_FAMILY}
                      fill={theme.text}
                      align="right"
                      width={200}
                      offsetX={200}
                    />
                  </Group>
                )
              } else {
                // 「年 月」形式: 2025年 12月（東アジア言語）
                const yearText = `${yearValue}${yearSuffix}`
                const monthText = `${monthValue}${t('calendar.monthSuffix')}`

                return (
                  <Group y={PADDING + 4}>
                    {/* 月 + suffix (24px) - 右端に配置 */}
                    <Text
                      x={rightEdge}
                      y={0}
                      text={monthText}
                      fontSize={24}
                      fontStyle="bold"
                      fontFamily={FONT_FAMILY}
                      fill={theme.text}
                      align="right"
                      width={200}
                      offsetX={200}
                    />
                    {/* 年 + suffix (16px, opacity 0.6) - 月の左に配置 */}
                    <Text
                      x={rightEdge - 60}
                      y={8}
                      text={yearText}
                      fontSize={16}
                      fontStyle="bold"
                      fontFamily={FONT_FAMILY}
                      fill={theme.text}
                      opacity={0.6}
                      align="right"
                      width={200}
                      offsetX={200}
                    />
                  </Group>
                )
              }
            })()}

            {/* 曜日ヘッダー */}
            {weekdays.map((day, index) => {
              const x = PADDING + index * (isLinedStyle ? cellWidth : cellWidth + GAP)
              const width = cellWidth
              const color =
                day.dayOfWeek === 0
                  ? theme.sunday
                  : day.dayOfWeek === 6
                    ? theme.saturday
                    : theme.textMuted

              return (
                <Group key={day.dayOfWeek}>
                  {isLinedStyle && (
                    <>
                      {/* 罫線スタイルの枠 */}
                      <Rect
                        x={x}
                        y={PADDING + HEADER_HEIGHT + 8}
                        width={width}
                        height={WEEKDAY_HEADER_HEIGHT}
                        stroke={lineColor}
                        strokeWidth={0.5}
                      />
                    </>
                  )}
                  <Text
                    x={x}
                    y={PADDING + HEADER_HEIGHT + 8 + (WEEKDAY_HEADER_HEIGHT - 14) / 2}
                    width={width}
                    text={t(day.labelKey)}
                    fontSize={14}
                    fontStyle="600"
                    fontFamily={FONT_FAMILY}
                    fill={color}
                    align="center"
                  />
                </Group>
              )
            })}

            {/* 日付グリッド */}
            {days.map((day, index) => {
              const pos = getCellPosition(index)
              const entry = getEntry(day.dateString)
              const holidayInfo =
                settings.showHolidays && day.isCurrentMonth ? isHoliday(day.date) : false
              const dayColor = getDayColor(day, holidayInfo)

              // エントリから値を取得
              const symbolStyle = getSymbolStyle(entry?.symbol) // 背景記号（◯△✕）
              const stampStyle = getStampStyle(entry?.stamp) // コーナースタンプ（満休）
              const timeFrom = entry?.timeFrom ?? ''
              const timeTo = entry?.timeTo ?? ''
              const time = timeFrom || timeTo ? `${timeFrom}-${timeTo}` : ''
              const freeText = entry?.text ?? ''

              // 罫線モード用の背景色
              const cellBgColor = isLinedStyle
                ? day.isCurrentMonth
                  ? 'transparent'
                  : `${theme.bg}40`
                : day.isCurrentMonth
                  ? theme.bg
                  : `${theme.bg}80`

              return (
                <Group key={day.dateString} x={pos.x} y={pos.y}>
                  {/* セル背景 */}
                  <Rect
                    width={cellWidth}
                    height={cellHeight}
                    fill={cellBgColor}
                    cornerRadius={isLinedStyle ? 0 : CELL_RADIUS}
                    stroke={isLinedStyle ? lineColor : undefined}
                    strokeWidth={isLinedStyle ? 0.5 : 0}
                  />

                  {/* 記号系背景（◯ △ ✕）- セル全体に薄く大きく表示（やや下寄せ） */}
                  {symbolStyle &&
                    (() => {
                      const cx = cellWidth / 2
                      const cy = cellHeight / 2 + cellHeight * 0.08 // やや下にオフセット
                      // ダークテーマ: screen合成で明るく、ライトテーマ: 通常合成で暗く
                      const blendMode = isDarkTheme ? 'screen' : 'source-over'
                      const symbolOpacity = isDarkTheme ? 0.5 : 0.3
                      return (
                        <Group globalCompositeOperation={blendMode}>
                          {symbolStyle.key === 'available' && (
                            <Circle
                              x={cx}
                              y={cy}
                              radius={Math.min(cellWidth, cellHeight) * 0.35}
                              stroke={symbolStyle.bgColor}
                              strokeWidth={4}
                              opacity={symbolOpacity}
                            />
                          )}
                          {symbolStyle.key === 'few' &&
                            (() => {
                              // 正三角形を計算
                              const size = Math.min(cellWidth, cellHeight) * 0.65
                              const h = (size * Math.sqrt(3)) / 2 // 正三角形の高さ
                              return (
                                <Line
                                  points={[
                                    cx,
                                    cy - h / 2, // 頂点（上）
                                    cx + size / 2,
                                    cy + h / 2, // 右下
                                    cx - size / 2,
                                    cy + h / 2, // 左下
                                  ]}
                                  stroke={symbolStyle.bgColor}
                                  strokeWidth={4}
                                  closed
                                  lineJoin="round"
                                  opacity={symbolOpacity}
                                />
                              )
                            })()}
                          {symbolStyle.key === 'reserved' &&
                            (() => {
                              // 対称な×を計算
                              const size = Math.min(cellWidth, cellHeight) * 0.3
                              return (
                                <>
                                  <Line
                                    points={[cx - size, cy - size, cx + size, cy + size]}
                                    stroke={symbolStyle.bgColor}
                                    strokeWidth={4}
                                    lineCap="round"
                                    opacity={symbolOpacity}
                                  />
                                  <Line
                                    points={[cx + size, cy - size, cx - size, cy + size]}
                                    stroke={symbolStyle.bgColor}
                                    strokeWidth={4}
                                    lineCap="round"
                                    opacity={symbolOpacity}
                                  />
                                </>
                              )
                            })()}
                        </Group>
                      )
                    })()}

                  {/* 六曜と日付（右上） - 日付は右揃え、六曜は日付の左 */}
                  {(() => {
                    const dayStr = String(day.day)
                    // 日付の幅を推定（六曜の位置決めに使用）
                    const dayWidth = dayStr.length === 1 ? 8 : 14
                    return (
                      <Group y={4}>
                        {/* 六曜 - 日付の左に4pxの間隔で配置 */}
                        {settings.showRokuyo && day.isCurrentMonth && (
                          <Text
                            x={cellWidth - 4 - dayWidth - 4}
                            y={6}
                            text={getRokuyoName(day.date)}
                            fontSize={6}
                            fontFamily={FONT_FAMILY}
                            fill={dayColor}
                            align="right"
                            width={30}
                            offsetX={30}
                          />
                        )}
                        {/* 日付 - 右端から4pxの位置に右揃え */}
                        <Text
                          x={cellWidth - 4}
                          y={0}
                          text={dayStr}
                          fontSize={12}
                          fontStyle="bold"
                          fontFamily={FONT_FAMILY}
                          fill={dayColor}
                          align="right"
                          width={30}
                          offsetX={30}
                        />
                      </Group>
                    )
                  })()}

                  {/* スタンプ（左上） - 満・休 */}
                  {stampStyle &&
                    (() => {
                      const stampText = t(`quickInput.${stampStyle.key}`)
                      // テキスト幅を推定: 日本語1文字=11px, 英語1文字=7px + 左右padding 4px
                      const isJapanese = /[\u3000-\u9fff]/.test(stampText)
                      const textWidth = isJapanese ? stampText.length * 11 : stampText.length * 7
                      const stampWidth = Math.min(textWidth + 8, cellWidth / 2)
                      return (
                        <Group x={4} y={4}>
                          <Rect
                            width={stampWidth}
                            height={16}
                            fill={stampStyle.bgColor}
                            cornerRadius={2}
                          />
                          <Text
                            x={0}
                            y={2}
                            width={stampWidth}
                            text={stampText}
                            fontSize={11}
                            fontStyle="bold"
                            fontFamily={FONT_FAMILY}
                            fill={stampStyle.textColor}
                            align="center"
                          />
                        </Group>
                      )
                    })()}

                  {/* 時刻 - marginTop: 4px from first row (~22px) */}
                  {time && (
                    <Text
                      x={4}
                      y={26}
                      text={time}
                      fontSize={9}
                      fontStyle="bold"
                      fontFamily={FONT_FAMILY}
                      fill={theme.textMuted}
                    />
                  )}

                  {/* 予定コメント - marginTop: 4px from time or first row */}
                  {freeText &&
                    (() => {
                      const availableH = cellHeight - (time ? 44 : 30)
                      if (availableH < 10) return null
                      // 時刻があるセルは使える高さが減るが、その範囲でも全文が収まれば文字を大きくする（スタンプは上帯にあり干渉しない）
                      const textWidth = cellWidth - 8
                      const cacheKey = JSON.stringify([textWidth, availableH, freeText])
                      let fontSize = fontSizeCache.get(cacheKey)
                      if (fontSize === undefined) {
                        fontSize = fitFreeTextFontSize(availableH, (size) =>
                          countTextLines((config) => new Konva.Text(config), {
                            text: freeText,
                            width: textWidth,
                            fontSize: size,
                            fontFamily: FONT_FAMILY,
                            availableH,
                          })
                        )
                        fontSizeCache.set(cacheKey, fontSize)
                      }
                      return (
                        <Text
                          // Konva は折り返し結果を保持するため、フォント到着後は作り直す
                          key={fontLoadCount}
                          x={4}
                          y={time ? 40 : 26}
                          width={textWidth}
                          height={availableH}
                          text={freeText}
                          fontSize={fontSize}
                          fontStyle="bold"
                          fontFamily={FONT_FAMILY}
                          fill={theme.text}
                          wrap="char"
                        />
                      )
                    })()}
                </Group>
              )
            })}

            {/* コメント（右下） */}
            {comment && (
              <Text
                x={PADDING}
                y={BASE_SIZE - PADDING - 16}
                width={BASE_SIZE - PADDING * 2}
                text={comment}
                fontSize={12}
                fontFamily={FONT_FAMILY}
                fill={theme.text}
                align="right"
              />
            )}
          </Layer>

          {/* 選択枠レイヤー（エクスポート時は非表示） */}
          <Layer ref={selectionLayerRef} listening={false}>
            <SelectionRect
              days={days}
              selectedDate={selectedDate}
              getCellPosition={getCellPosition}
              cellWidth={cellWidth}
              cellHeight={cellHeight}
              theme={theme}
              isLinedStyle={isLinedStyle}
            />
            {/* キーボードフォーカス枠（フォーカス中のみ。選択枠と一緒にエクスポート時は隠れる） */}
            {hasKeyboardFocus && (
              <FocusRect
                days={days}
                focusedDate={effectiveFocusedDate}
                getCellPosition={getCellPosition}
                cellWidth={cellWidth}
                cellHeight={cellHeight}
                theme={theme}
                isLinedStyle={isLinedStyle}
              />
            )}
          </Layer>

          {/* 操作レイヤー（透明。描画はせず、タップ・クリックだけを受ける） */}
          <Layer>
            {days.map((day, index) => {
              if (!day.isCurrentMonth) return null
              const pos = getCellPosition(index)
              return (
                <Rect
                  key={day.dateString}
                  x={pos.x}
                  y={pos.y}
                  width={cellWidth}
                  height={cellHeight}
                  {...createHitAreaProps(() => handleSelectDate(day.dateString), suppressTapRef)}
                />
              )
            })}
            {onYearMonthPress && (
              <Rect
                x={BASE_SIZE - PADDING - YEAR_MONTH_HIT_WIDTH}
                y={0}
                width={YEAR_MONTH_HIT_WIDTH}
                height={YEAR_MONTH_HIT_HEIGHT}
                {...createHitAreaProps(onYearMonthPress, suppressTapRef)}
                onMouseEnter={(e) => {
                  const container = e.target.getStage()?.container()
                  if (container) container.style.cursor = 'pointer'
                }}
                onMouseLeave={(e) => {
                  const container = e.target.getStage()?.container()
                  if (container) container.style.cursor = ''
                }}
              />
            )}
          </Layer>
        </Stage>
        {/* スクリーンリーダー向け: フォーカス中の日付を読み上げる */}
        <span className="sr-only" role="status">
          {focusedDay ? t('aria.focusedDate', { date: focusedDay.dateString }) : ''}
        </span>
      </div>
    )
  }
)
