import { useEffect, useId, useRef, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  RotateCcw,
  Sparkles,
} from 'lucide-react'
import type {
  CustomDefaultsStore,
  CustomLayoutDefault,
  PageDensitySettings,
  PageKey,
  PageMeasurement,
} from '../types/bulletin'
import { DENSITY_BOUNDS } from '../utils/autoFit'
import {
  buildBaselineDensityForPage,
  getEffectiveOfferingLongLabelDefault,
  getEffectivePageDefault,
  hasCustomPageDefault,
} from '../utils/customDefaults'
import {
  CardTuningToggleButton,
  CollapsibleTuningDrawer,
  formatSigned,
  SaveDefaultButton,
  SliderRow,
} from './editor/CardTuningPanel'

interface PageDensityControlProps {
  pageKey: PageKey
  pageLabel: string
  density: PageDensitySettings
  measurement: PageMeasurement | undefined
  customDefaults?: CustomDefaultsStore
  onChange: (next: PageDensitySettings) => void
  onAutoFit: () => void
  onSavePageDefault?: (layout: CustomLayoutDefault) => void
  onLongLabelOverridesReset?: () => void
  onLeaderLineStyleReset?: () => void
  onOfferingLongLabelChange?: (patch: {
    offeringLongLabelScaleX?: number
    offeringLongLabelLetterSpacingEm?: number
  }) => void
  onServiceTitleStyleReset?: () => void
  onNextWeekHymnsPsalmStyleReset?: () => void
  onRegularMeetingsStyleReset?: () => void
  onScriptureStyleReset?: () => void
}

const PX_PER_MM = 96 / 25.4

function getOverflowGuidance(pageKey: PageKey): string[] {
  const autoFitLine =
    '自動調整で行間・間隔を詰めてください（文字サイズ・字間・横幅は変わりません）。'
  switch (pageKey) {
    case 'page1':
      return [
        autoFitLine,
        '式順の項目や下部注記の文章を短くしてください。',
        '「ページ調整」または各項目の「微調整」で間隔を整えてください。',
      ]
    case 'page2':
      return [
        autoFitLine,
        'お知らせの掲載面を変更してください（2面⇔3面）。',
        '文章を短くしてください。',
      ]
    case 'page3':
      return [
        autoFitLine,
        'お知らせ・記念日・献金報告の掲載面を2面へ、または集会報告を4面へ変更してください。',
        '文章を短くしてください。',
      ]
    case 'page4':
      return [
        autoFitLine,
        '集会報告を3面へ戻すか、説教メモの表示設定を見直してください。',
        '説教メモや案内の文章を短くしてください。',
      ]
  }
}

export function PageDensityControl({
  pageKey,
  pageLabel,
  density,
  measurement,
  customDefaults,
  onChange,
  onAutoFit,
  onSavePageDefault,
  onLongLabelOverridesReset,
  onLeaderLineStyleReset,
  onOfferingLongLabelChange,
  onServiceTitleStyleReset,
  onNextWeekHymnsPsalmStyleReset,
  onRegularMeetingsStyleReset,
  onScriptureStyleReset,
}: PageDensityControlProps) {
  const [open, setOpen] = useState(false)
  const [helpPinned, setHelpPinned] = useState(false)
  const [helpHover, setHelpHover] = useState(false)
  const [helpFocus, setHelpFocus] = useState(false)
  const helpId = useId()
  const helpContainerRef = useRef<HTMLDivElement>(null)
  const helpBtnRef = useRef<HTMLButtonElement>(null)
  const suppressFocusOpenRef = useRef(false)

  const helpOpen = helpPinned || helpHover || helpFocus

  useEffect(() => {
    if (!helpOpen) return
    const handleOutside = (e: PointerEvent) => {
      if (
        e.target instanceof Node &&
        !helpContainerRef.current?.contains(e.target)
      ) {
        setHelpPinned(false)
        setHelpHover(false)
        setHelpFocus(false)
      }
    }
    document.addEventListener('pointerdown', handleOutside)
    return () => document.removeEventListener('pointerdown', handleOutside)
  }, [helpOpen])

  const occupancyPct = measurement ? Math.round(measurement.occupancy * 100) : 0
  const overflowMm =
    measurement && measurement.overflowPx > 0
      ? (measurement.overflowPx / PX_PER_MM).toFixed(1)
      : '0.0'
  const marginPx = measurement
    ? Math.max(0, measurement.availableHeight - measurement.usedHeight)
    : 0
  const marginMm = (marginPx / PX_PER_MM).toFixed(1)
  const isOverflow = measurement?.isOverflowing ?? false

  const base = getEffectivePageDefault(pageKey, customDefaults)
  const hasCustom = hasCustomPageDefault(customDefaults, pageKey)
  const deltaFont = Math.round((density.fontSizePt - base.fontSizePt) * 10) / 10
  const deltaLh = Math.round((density.lineHeight - base.lineHeight) * 100) / 100
  const deltaP =
    Math.round((density.paragraphSpacingPt - base.paragraphSpacingPt) * 100) / 100
  const deltaSec =
    Math.round((density.sectionSpacingPt - base.sectionSpacingPt) * 100) / 100

  const isPageModified =
    Math.abs(deltaFont) > 1e-6 ||
    Math.abs(deltaLh) > 1e-6 ||
    Math.abs(deltaP) > 1e-6 ||
    Math.abs(deltaSec) > 1e-6

  const updateField = (
    field: keyof Omit<PageDensitySettings, 'blockOverrides'>,
    value: number,
  ) => {
    onChange({
      ...density,
      [field]: value,
    })
  }

  const handleResetAll = () => {
    onChange(buildBaselineDensityForPage(pageKey, customDefaults))
    if (pageKey === 'page1' && onLongLabelOverridesReset) {
      onLongLabelOverridesReset()
    }
    if (pageKey === 'page1' && onLeaderLineStyleReset) {
      onLeaderLineStyleReset()
    }
    if (pageKey === 'page3' && onOfferingLongLabelChange) {
      const defOffering = getEffectiveOfferingLongLabelDefault(customDefaults)
      onOfferingLongLabelChange({
        offeringLongLabelScaleX: defOffering.scaleX,
        offeringLongLabelLetterSpacingEm: defOffering.letterSpacingEm,
      })
    }
    if ((pageKey === 'page1' || pageKey === 'page4') && onServiceTitleStyleReset) {
      onServiceTitleStyleReset()
    }
    if (pageKey === 'page4' && onNextWeekHymnsPsalmStyleReset) {
      onNextWeekHymnsPsalmStyleReset()
    }
    if (pageKey === 'page4' && onRegularMeetingsStyleReset) {
      onRegularMeetingsStyleReset()
    }
    if (pageKey === 'page1' && onScriptureStyleReset) {
      onScriptureStyleReset()
    }
  }

  return (
    <div
      className="page-density relative rounded-[var(--md-sys-shape-corner-medium)] border border-[var(--md-sys-outline-hairline)] bg-[var(--md-sys-color-surface-container-lowest)] px-2.5 py-1.5 shadow-[var(--md-sys-elevation-level1)]"
      data-open={open}
    >
      <div className="density-bar flex min-h-[26px] items-center justify-between gap-1.5">
        <div className="flex min-w-0 items-center gap-1.5 whitespace-nowrap tabular-nums">
          {measurement ? (
            <>
              <span
                className={`inline-flex shrink-0 items-center gap-1 rounded-full px-1.5 py-0.5 text-[11px] font-bold ${
                  isOverflow
                    ? 'bg-red-100 text-red-700'
                    : occupancyPct >= 85 && occupancyPct <= 97
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-amber-100 text-amber-800'
                }`}
              >
                {isOverflow ? (
                  <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                )}
                <span>{occupancyPct}%</span>
              </span>
              <span
                className={`truncate text-[11px] font-semibold ${
                  isOverflow ? 'text-red-700' : 'text-slate-600'
                }`}
              >
                {isOverflow ? `約${overflowMm}mm 溢れ` : `余白 約${marginMm}mm`}
              </span>
            </>
          ) : (
            <span className="text-[11px] text-slate-400">計測中...</span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onAutoFit}
            title="文字サイズ・字間・横幅はそのままに、行間と間隔のみを自動調整します"
            className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-[var(--md-sys-shape-corner-full)] px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap transition ${
              isOverflow
                ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] shadow-[var(--md-sys-elevation-level1)] hover:brightness-95'
                : 'border border-transparent bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] hover:brightness-95'
            }`}
          >
            <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>自動調整</span>
          </button>

          <CardTuningToggleButton
            open={open}
            onToggle={() => setOpen((v) => !v)}
            isModified={isPageModified}
            label="ページ全体の基準文字サイズ・行間・間隔を調整"
            buttonText="ページ調整"
          />

          <div
            ref={helpContainerRef}
            className="relative flex shrink-0 items-center"
            onMouseEnter={() => setHelpHover(true)}
            onMouseLeave={() => setHelpHover(false)}
            onFocus={() => {
              if (suppressFocusOpenRef.current) {
                suppressFocusOpenRef.current = false
                return
              }
              setHelpFocus(true)
            }}
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                suppressFocusOpenRef.current = false
                setHelpFocus(false)
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && helpOpen) {
                e.stopPropagation()
                suppressFocusOpenRef.current = true
                setHelpPinned(false)
                setHelpHover(false)
                setHelpFocus(false)
                helpBtnRef.current?.focus({ preventScroll: true })
                suppressFocusOpenRef.current = false
              }
            }}
          >
            <button
              ref={helpBtnRef}
              type="button"
              aria-expanded={helpOpen}
              aria-controls={helpId}
              aria-label={`${pageLabel}の状態詳細と対処案内`}
              title="状態の詳細と対処案内"
              onClick={() => {
                if (helpPinned) {
                  setHelpPinned(false)
                  setHelpHover(false)
                  setHelpFocus(false)
                } else {
                  setHelpPinned(true)
                }
              }}
              className={`inline-flex h-[26px] w-[26px] shrink-0 cursor-pointer items-center justify-center rounded-[var(--md-sys-shape-corner-full)] border transition ${
                isOverflow
                  ? helpOpen
                    ? 'border-red-400 bg-red-100 text-red-700'
                    : 'border-red-200 bg-red-50 text-red-600 hover:border-red-300 hover:bg-red-100'
                  : helpOpen
                    ? 'border-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]'
                    : 'border-[var(--md-sys-color-outline-variant)] bg-transparent text-[var(--md-sys-color-on-surface-variant)] hover:border-[var(--md-sys-color-outline)] hover:bg-[var(--md-sys-state-hover-primary)] hover:text-[var(--md-sys-color-on-surface)]'
              }`}
            >
              <Info className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            {helpOpen && (
              <div
                id={helpId}
                role="region"
                aria-label={`${pageLabel}の対処案内`}
                className={`absolute top-full right-0 z-30 mt-1.5 w-[min(340px,calc(100vw-2rem))] rounded-md border p-2.5 text-xs shadow-lg ${
                  isOverflow
                    ? 'border-red-300 bg-red-50 text-red-900'
                    : 'border-slate-200 bg-white text-slate-700'
                }`}
              >
                <p
                  className={`text-[11px] font-bold ${
                    isOverflow ? 'text-red-800' : 'text-slate-800'
                  }`}
                >
                  {pageLabel}
                </p>
                {isOverflow ? (
                  <>
                    <p className="mt-1 font-bold text-red-800">
                      A5ページの高さから約{overflowMm}mm溢れています。
                    </p>
                    <ul className="mt-1 space-y-0.5 text-[11px] leading-snug text-red-800">
                      {getOverflowGuidance(pageKey).map((line) => (
                        <li key={line}>・{line}</li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <div className="mt-1 space-y-1 text-[11px] leading-snug text-slate-600">
                    <p>
                      A5ページ内に収まっています（占有率 {occupancyPct}%・余白 約
                      {marginMm}mm）。
                    </p>
                    <p>
                      ・「自動調整」は文字サイズ・字間・横幅をそのままに、行間と間隔のみを整えます。
                    </p>
                    <p>
                      ・文字サイズや個別項目の調整は「ページ調整」や各項目カードの「微調整」をご利用ください。
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Slim occupancy meter bar */}
      <div className="mt-1 h-1 w-full overflow-hidden rounded-[var(--md-sys-shape-corner-full)] bg-[var(--md-sys-color-surface-container-highest)]">
        <div
          className={`h-full transition-all duration-150 ${
            isOverflow
              ? 'bg-[var(--theme-danger)]'
              : occupancyPct >= 85
                ? 'bg-emerald-500'
                : 'bg-[var(--theme-primary)]'
          }`}
          style={{ width: `${measurement ? Math.min(100, occupancyPct) : 0}%` }}
        />
      </div>

      <CollapsibleTuningDrawer open={open}>
        <div className="rounded-[var(--md-sys-shape-corner-small)] border border-[var(--md-sys-outline-hairline)] bg-[var(--md-sys-color-surface-container-low)] p-2.5">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-1.5">
              <span className="text-[11px] font-bold text-[var(--theme-text-main)]">
                ページ全体の基準レイアウト設定
              </span>
              {hasCustom && (
                <span className="shrink-0 rounded bg-[var(--theme-primary-soft)] px-1.5 py-0.5 text-[9.5px] font-semibold text-[var(--theme-primary)]">
                  基準設定済
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              {onSavePageDefault && (
                <SaveDefaultButton
                  onSave={() =>
                    onSavePageDefault({
                      fontSizePt: density.fontSizePt,
                      lineHeight: density.lineHeight,
                      paragraphSpacingPt: density.paragraphSpacingPt,
                      sectionSpacingPt: density.sectionSpacingPt,
                    })
                  }
                />
              )}
              <button
                type="button"
                onClick={handleResetAll}
                title="ページ全体と全ブロックの調整を基準値に戻す"
                className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-medium text-slate-700 transition hover:bg-slate-100"
              >
                <RotateCcw className="h-2.5 w-2.5" />
                標準に戻す
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
            <SliderRow
              label="文字サイズ（基準）"
              value={density.fontSizePt}
              display={`${density.fontSizePt.toFixed(1)} pt (${formatSigned(deltaFont, 1, '')})`}
              min={DENSITY_BOUNDS.fontSizePt.min}
              max={DENSITY_BOUNDS.fontSizePt.max}
              step={DENSITY_BOUNDS.fontSizePt.step}
              onChange={(v) => updateField('fontSizePt', v)}
            />
            <SliderRow
              label="行間倍率（基準）"
              value={density.lineHeight}
              display={`${density.lineHeight.toFixed(2)} × (${formatSigned(deltaLh, 2, '')})`}
              min={DENSITY_BOUNDS.lineHeight.min}
              max={DENSITY_BOUNDS.lineHeight.max}
              step={DENSITY_BOUNDS.lineHeight.step}
              onChange={(v) => updateField('lineHeight', v)}
            />
            <SliderRow
              label="段落間隔（基準）"
              value={density.paragraphSpacingPt}
              display={`${density.paragraphSpacingPt.toFixed(2)} pt (${formatSigned(deltaP, 2, '')})`}
              min={DENSITY_BOUNDS.paragraphSpacingPt.min}
              max={DENSITY_BOUNDS.paragraphSpacingPt.max}
              step={DENSITY_BOUNDS.paragraphSpacingPt.step}
              onChange={(v) => updateField('paragraphSpacingPt', v)}
            />
            <SliderRow
              label="見出し間隔（基準）"
              value={density.sectionSpacingPt}
              display={`${density.sectionSpacingPt.toFixed(1)} pt (${formatSigned(deltaSec, 1, '')})`}
              min={DENSITY_BOUNDS.sectionSpacingPt.min}
              max={DENSITY_BOUNDS.sectionSpacingPt.max}
              step={DENSITY_BOUNDS.sectionSpacingPt.step}
              onChange={(v) => updateField('sectionSpacingPt', v)}
            />
          </div>
        </div>
      </CollapsibleTuningDrawer>
    </div>
  )
}
