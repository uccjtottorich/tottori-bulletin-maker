import React, { useEffect, useRef, useState } from 'react'
import { RotateCcw, Save, Settings } from 'lucide-react'
import type {
  BlockLayoutOffsets,
  CustomDefaultsStore,
  CustomLayoutDefault,
  LeaderLineStyle,
  LongLabelStyle,
  NextWeekHymnsPsalmStyle,
  OfferingLabelStyle,
  PageDensitySettings,
  PageKey,
  RegularMeetingsColumns,
  RegularMeetingsStyle,
  ServiceTitleStyle,
} from '../../types/bulletin'
import {
  BLOCK_OVERRIDE_BOUNDS,
  DEFAULT_NEXT_WEEK_HYMNS_PSALM_STYLE,
  DEFAULT_REGULAR_MEETINGS_STYLE,
  DEFAULT_SERVICE_TITLE_STYLE,
  EFFECTIVE_BLOCK_LIMITS,
  getDefaultOfferingLabelStyle,
  getEffectiveBlockLayout,
  isOfferingLabelStyleModified,
  NEXT_WEEK_HYMNS_PSALM_STYLE_BOUNDS,
  OFFERING_ITEM_LABEL_BOUNDS,
  REGULAR_MEETINGS_STYLE_BOUNDS,
  resolveOfferingLabelStyle,
  SERVICE_TITLE_STYLE_BOUNDS,
} from '../../utils/autoFit'
import {
  getBlockEditorBaseline,
  hasCustomBlockDefault,
  isBlockLayoutModified,
  isNextWeekHymnsPsalmStyleModifiedAgainstDefault,
  isRegularMeetingsStyleModifiedAgainstDefault,
  isServiceTitleModifiedAgainstDefault,
} from '../../utils/customDefaults'

function roundTo(val: number, decimals: number): number {
  const factor = 10 ** decimals
  return Math.round(val * factor) / factor
}

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val))
}

export function formatSigned(val: number, decimals: number, unit: string): string {
  if (Math.abs(val) < 1e-6) return '±0'
  const sign = val > 0 ? '+' : ''
  return `${sign}${val.toFixed(decimals)}${unit}`
}

export function SaveDefaultButton({
  onSave,
  title = '現在の数値をこの項目のデフォルト（基準値）として保存',
}: {
  onSave: () => void
  title?: string
}) {
  const [saved, setSaved] = useState(false)
  const timerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current)
      }
    }
  }, [])

  const handleClick = () => {
    onSave()
    setSaved(true)
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current)
    }
    timerRef.current = window.setTimeout(() => {
      setSaved(false)
      timerRef.current = null
    }, 1500)
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      title={title}
      className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-semibold transition ${
        saved
          ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
          : 'border-indigo-200 bg-indigo-50/70 text-indigo-700 hover:bg-indigo-100'
      }`}
    >
      {saved ? (
        <span>保存完了 ✓</span>
      ) : (
        <>
          <Save className="h-2.5 w-2.5" />
          <span>デフォルト保存</span>
        </>
      )}
    </button>
  )
}

export function CardTuningToggleButton({
  open,
  onToggle,
  isModified = false,
  label = '余白・間隔・文字サイズを微調整',
  buttonText = '微調整',
  compact = false,
}: {
  open: boolean
  onToggle: () => void
  isModified?: boolean
  label?: string
  buttonText?: string
  compact?: boolean
}) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation()
        onToggle()
      }}
      aria-expanded={open}
      title={label}
      className={`relative inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-[var(--md-sys-shape-corner-full)] border whitespace-nowrap transition ${
        compact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1 text-[11px]'
      } font-medium ${
        open
          ? 'border-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]'
          : 'border-[var(--md-sys-color-outline-variant)] bg-transparent text-[var(--md-sys-color-on-surface-variant)] hover:border-[var(--md-sys-color-outline)] hover:bg-[var(--md-sys-state-hover-primary)] hover:text-[var(--md-sys-color-on-surface)]'
      }`}
    >
      <Settings
        className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ${
          open ? 'rotate-45 text-[var(--theme-primary)]' : ''
        }`}
      />
      {!compact && <span className="hidden sm:inline">{buttonText}</span>}
      {isModified && (
        <span
          className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-[var(--theme-primary)] ring-2 ring-white"
          title="標準値から微調整中"
        />
      )}
    </button>
  )
}

export function CollapsibleTuningDrawer({
  open,
  children,
}: {
  open: boolean
  children: React.ReactNode
}) {
  return (
    <div
      className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
        open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
      }`}
      aria-hidden={!open}
    >
      <div className="overflow-hidden">
        {open && <div className="pt-2.5">{children}</div>}
      </div>
    </div>
  )
}

export function SliderRow({
  label,
  value,
  display,
  min,
  max,
  step,
  disabled = false,
  onChange,
}: {
  label: string
  value: number
  display: string
  min: number
  max: number
  step: number
  disabled?: boolean
  onChange: (val: number) => void
}) {
  return (
    <label className={`block ${disabled ? 'opacity-50' : ''}`.trim()}>
      <div className="mb-0.5 flex items-center justify-between text-[11px]">
        <span className="font-medium text-slate-600">{label}</span>
        <span className="font-mono font-semibold text-slate-800">{display}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className={`h-1.5 w-full accent-[var(--theme-primary)] ${
          disabled ? 'cursor-not-allowed' : 'cursor-pointer'
        }`}
      />
    </label>
  )
}

export function BlockOffsetsEditor({
  title,
  pageKey,
  density,
  blockKey,
  customDefaults,
  onChangeDensity,
  onSaveDefault,
}: {
  title: string
  pageKey: PageKey
  density: PageDensitySettings
  blockKey: string
  customDefaults?: CustomDefaultsStore
  onChangeDensity: (next: PageDensitySettings) => void
  onSaveDefault?: (layout: CustomLayoutDefault) => void
}) {
  const effective = getEffectiveBlockLayout(density, blockKey)
  const baseline = getBlockEditorBaseline(
    pageKey,
    blockKey,
    density,
    customDefaults,
  )
  const hasCustom = hasCustomBlockDefault(customDefaults, pageKey, blockKey)
  const modified = isBlockLayoutModified(
    pageKey,
    blockKey,
    density,
    customDefaults,
  )

  const deltaFont = roundTo(effective.fontSizePt - baseline.fontSizePt, 1)
  const deltaLh = roundTo(effective.lineHeight - baseline.lineHeight, 2)
  const deltaP = roundTo(
    effective.paragraphSpacingPt - baseline.paragraphSpacingPt,
    2,
  )
  const deltaSec = roundTo(
    effective.sectionSpacingPt - baseline.sectionSpacingPt,
    2,
  )

  const updateOffset = (field: keyof BlockLayoutOffsets, nextDelta: number) => {
    const prevBlock = density.blockOverrides?.[blockKey] ?? {
      fontSizeOffsetPt: 0,
      lineHeightOffset: 0,
      paragraphSpacingOffsetPt: 0,
      sectionSpacingOffsetPt: 0,
    }
    let nextOffset = prevBlock[field]
    if (field === 'fontSizeOffsetPt') {
      const target = clamp(
        baseline.fontSizePt + nextDelta,
        EFFECTIVE_BLOCK_LIMITS.fontSizePt.min,
        EFFECTIVE_BLOCK_LIMITS.fontSizePt.max,
      )
      nextOffset = roundTo(target - density.fontSizePt, 1)
    } else if (field === 'lineHeightOffset') {
      const target = clamp(
        baseline.lineHeight + nextDelta,
        EFFECTIVE_BLOCK_LIMITS.lineHeight.min,
        EFFECTIVE_BLOCK_LIMITS.lineHeight.max,
      )
      nextOffset = roundTo(target - density.lineHeight, 2)
    } else if (field === 'paragraphSpacingOffsetPt') {
      const target = clamp(
        baseline.paragraphSpacingPt + nextDelta,
        EFFECTIVE_BLOCK_LIMITS.paragraphSpacingPt.min,
        EFFECTIVE_BLOCK_LIMITS.paragraphSpacingPt.max,
      )
      nextOffset = roundTo(target - density.paragraphSpacingPt, 2)
    } else if (field === 'sectionSpacingOffsetPt') {
      const target = clamp(
        baseline.sectionSpacingPt + nextDelta,
        EFFECTIVE_BLOCK_LIMITS.sectionSpacingPt.min,
        EFFECTIVE_BLOCK_LIMITS.sectionSpacingPt.max,
      )
      nextOffset = roundTo(target - density.sectionSpacingPt, 2)
    }

    onChangeDensity({
      ...density,
      blockOverrides: {
        ...(density.blockOverrides ?? {}),
        [blockKey]: {
          ...prevBlock,
          [field]: nextOffset,
        },
      },
    })
  }

  const resetBlock = () => {
    onChangeDensity({
      ...density,
      blockOverrides: {
        ...(density.blockOverrides ?? {}),
        [blockKey]: {
          fontSizeOffsetPt: roundTo(baseline.fontSizePt - density.fontSizePt, 1),
          lineHeightOffset: roundTo(baseline.lineHeight - density.lineHeight, 2),
          paragraphSpacingOffsetPt: roundTo(
            baseline.paragraphSpacingPt - density.paragraphSpacingPt,
            2,
          ),
          sectionSpacingOffsetPt: roundTo(
            baseline.sectionSpacingPt - density.sectionSpacingPt,
            2,
          ),
        },
      },
    })
  }

  return (
    <div className="rounded-md border border-[var(--md-sys-outline-hairline)] bg-[var(--md-sys-color-surface-container-low)] p-2.5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="text-[11px] font-bold text-slate-700">{title}</span>
          {hasCustom && (
            <span className="shrink-0 rounded bg-indigo-100 px-1.5 py-0.5 text-[9.5px] font-semibold text-indigo-700">
              基準設定済
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {onSaveDefault && (
            <SaveDefaultButton onSave={() => onSaveDefault(effective)} />
          )}
          <button
            type="button"
            disabled={!modified}
            onClick={resetBlock}
            className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-medium text-slate-600 hover:bg-slate-100 disabled:cursor-default disabled:opacity-35"
          >
            <RotateCcw className="h-2.5 w-2.5" />
            リセット
          </button>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-2">
        <SliderRow
          label="文字サイズ"
          value={deltaFont}
          display={`${effective.fontSizePt.toFixed(1)}pt (${formatSigned(deltaFont, 1, '')})`}
          min={Math.min(BLOCK_OVERRIDE_BOUNDS.fontSizeOffsetPt.min, deltaFont)}
          max={Math.max(BLOCK_OVERRIDE_BOUNDS.fontSizeOffsetPt.max, deltaFont)}
          step={BLOCK_OVERRIDE_BOUNDS.fontSizeOffsetPt.step}
          onChange={(v) => updateOffset('fontSizeOffsetPt', v)}
        />
        <SliderRow
          label="行間倍率"
          value={deltaLh}
          display={`${effective.lineHeight.toFixed(2)}× (${formatSigned(deltaLh, 2, '')})`}
          min={Math.min(BLOCK_OVERRIDE_BOUNDS.lineHeightOffset.min, deltaLh)}
          max={Math.max(BLOCK_OVERRIDE_BOUNDS.lineHeightOffset.max, deltaLh)}
          step={BLOCK_OVERRIDE_BOUNDS.lineHeightOffset.step}
          onChange={(v) => updateOffset('lineHeightOffset', v)}
        />
        <SliderRow
          label="段落／項目間隔"
          value={deltaP}
          display={`${effective.paragraphSpacingPt.toFixed(2)}pt (${formatSigned(deltaP, 2, '')})`}
          min={Math.min(
            BLOCK_OVERRIDE_BOUNDS.paragraphSpacingOffsetPt.min,
            deltaP,
          )}
          max={Math.max(
            BLOCK_OVERRIDE_BOUNDS.paragraphSpacingOffsetPt.max,
            deltaP,
          )}
          step={BLOCK_OVERRIDE_BOUNDS.paragraphSpacingOffsetPt.step}
          onChange={(v) => updateOffset('paragraphSpacingOffsetPt', v)}
        />
        <SliderRow
          label="見出し／ブロック間隔"
          value={deltaSec}
          display={`${effective.sectionSpacingPt.toFixed(1)}pt (${formatSigned(deltaSec, 1, '')})`}
          min={Math.min(
            BLOCK_OVERRIDE_BOUNDS.sectionSpacingOffsetPt.min,
            deltaSec,
          )}
          max={Math.max(
            BLOCK_OVERRIDE_BOUNDS.sectionSpacingOffsetPt.max,
            deltaSec,
          )}
          step={BLOCK_OVERRIDE_BOUNDS.sectionSpacingOffsetPt.step}
          onChange={(v) => updateOffset('sectionSpacingOffsetPt', v)}
        />
      </div>
    </div>
  )
}

export function ServiceTitleStyleEditor({
  title,
  style,
  defaultStyle,
  hasCustomDefault = false,
  onChange,
  onSaveDefault,
}: {
  title: string
  style: ServiceTitleStyle
  defaultStyle?: ServiceTitleStyle
  hasCustomDefault?: boolean
  onChange: (next: ServiceTitleStyle) => void
  onSaveDefault?: (style: ServiceTitleStyle) => void
}) {
  const base = defaultStyle ?? DEFAULT_SERVICE_TITLE_STYLE
  const modified = isServiceTitleModifiedAgainstDefault(style, base)
  const deltaScaleX = roundTo(style.scaleX - base.scaleX, 0)
  const deltaLetter = roundTo(style.letterSpacingEm - base.letterSpacingEm, 2)
  const deltaFontPt = roundTo(style.fontSizeOffsetPt - base.fontSizeOffsetPt, 1)

  const letterBaseText =
    Math.abs(style.letterSpacingEm) < 1e-6
      ? '0.00 em'
      : `${style.letterSpacingEm > 0 ? '+' : ''}${style.letterSpacingEm.toFixed(2)} em`
  const letterDisplay = `${letterBaseText} (${formatSigned(deltaLetter, 2, '')})`
  const fontBaseText =
    Math.abs(style.fontSizeOffsetPt) < 1e-6
      ? '±0 pt'
      : formatSigned(style.fontSizeOffsetPt, 1, ' pt')
  const fontOffsetDisplay = `${fontBaseText} (${formatSigned(deltaFontPt, 1, '')})`

  return (
    <div className="rounded-md border border-[var(--md-sys-outline-hairline)] bg-[var(--md-sys-color-surface-container-low)] p-2.5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="text-[11px] font-semibold text-slate-700">{title}</span>
          {hasCustomDefault && (
            <span className="shrink-0 rounded bg-indigo-100 px-1.5 py-0.5 text-[9.5px] font-semibold text-indigo-700">
              基準設定済
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {onSaveDefault && (
            <SaveDefaultButton onSave={() => onSaveDefault({ ...style })} />
          )}
          <button
            type="button"
            disabled={!modified}
            onClick={() => onChange({ ...base })}
            className="inline-flex cursor-pointer items-center gap-0.5 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-600 hover:bg-slate-100 disabled:cursor-default disabled:opacity-35"
          >
            <RotateCcw className="h-2.5 w-2.5" />
            リセット
          </button>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-x-3 gap-y-2">
        <SliderRow
          label="横幅（水平倍率）"
          value={style.scaleX}
          display={`${style.scaleX}% (${formatSigned(deltaScaleX, 0, '')})`}
          min={SERVICE_TITLE_STYLE_BOUNDS.scaleX.min}
          max={SERVICE_TITLE_STYLE_BOUNDS.scaleX.max}
          step={SERVICE_TITLE_STYLE_BOUNDS.scaleX.step}
          onChange={(v) => onChange({ ...style, scaleX: v })}
        />
        <SliderRow
          label="字間"
          value={style.letterSpacingEm}
          display={letterDisplay}
          min={SERVICE_TITLE_STYLE_BOUNDS.letterSpacingEm.min}
          max={SERVICE_TITLE_STYLE_BOUNDS.letterSpacingEm.max}
          step={SERVICE_TITLE_STYLE_BOUNDS.letterSpacingEm.step}
          onChange={(v) => onChange({ ...style, letterSpacingEm: v })}
        />
        <SliderRow
          label="文字サイズ（基準差）"
          value={style.fontSizeOffsetPt}
          display={fontOffsetDisplay}
          min={SERVICE_TITLE_STYLE_BOUNDS.fontSizeOffsetPt.min}
          max={SERVICE_TITLE_STYLE_BOUNDS.fontSizeOffsetPt.max}
          step={SERVICE_TITLE_STYLE_BOUNDS.fontSizeOffsetPt.step}
          onChange={(v) => onChange({ ...style, fontSizeOffsetPt: v })}
        />
      </div>
    </div>
  )
}

export function NextWeekHymnsPsalmStyleEditor({
  title,
  style,
  defaultStyle,
  hasCustomDefault = false,
  onChange,
  onSaveDefault,
}: {
  title: string
  style: NextWeekHymnsPsalmStyle
  defaultStyle?: NextWeekHymnsPsalmStyle
  hasCustomDefault?: boolean
  onChange: (next: NextWeekHymnsPsalmStyle) => void
  onSaveDefault?: (style: NextWeekHymnsPsalmStyle) => void
}) {
  const base = defaultStyle ?? DEFAULT_NEXT_WEEK_HYMNS_PSALM_STYLE
  const modified = isNextWeekHymnsPsalmStyleModifiedAgainstDefault(style, base)
  const deltaScaleX = roundTo(style.scaleX - base.scaleX, 0)
  const deltaLetter = roundTo(style.letterSpacingEm - base.letterSpacingEm, 2)
  const deltaGap = roundTo(style.itemGapEm - base.itemGapEm, 1)

  const letterBaseText =
    Math.abs(style.letterSpacingEm) < 1e-6
      ? '0.00 em'
      : `${style.letterSpacingEm > 0 ? '+' : ''}${style.letterSpacingEm.toFixed(2)} em`
  const letterDisplay = `${letterBaseText} (${formatSigned(deltaLetter, 2, '')})`
  const gapDisplay = `${style.itemGapEm.toFixed(1)} em (${formatSigned(deltaGap, 1, '')})`

  return (
    <div className="rounded-md border border-[var(--md-sys-outline-hairline)] bg-[var(--md-sys-color-surface-container-low)] p-2.5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="text-[11px] font-semibold text-slate-700">{title}</span>
          {hasCustomDefault && (
            <span className="shrink-0 rounded bg-indigo-100 px-1.5 py-0.5 text-[9.5px] font-semibold text-indigo-700">
              基準設定済
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {onSaveDefault && (
            <SaveDefaultButton onSave={() => onSaveDefault({ ...style })} />
          )}
          <button
            type="button"
            disabled={!modified}
            onClick={() => onChange({ ...base })}
            className="inline-flex cursor-pointer items-center gap-0.5 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-600 hover:bg-slate-100 disabled:cursor-default disabled:opacity-35"
          >
            <RotateCcw className="h-2.5 w-2.5" />
            リセット
          </button>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-x-3 gap-y-2">
        <SliderRow
          label="横幅（水平倍率）"
          value={style.scaleX}
          display={`${style.scaleX}% (${formatSigned(deltaScaleX, 0, '')})`}
          min={NEXT_WEEK_HYMNS_PSALM_STYLE_BOUNDS.scaleX.min}
          max={NEXT_WEEK_HYMNS_PSALM_STYLE_BOUNDS.scaleX.max}
          step={NEXT_WEEK_HYMNS_PSALM_STYLE_BOUNDS.scaleX.step}
          onChange={(v) => onChange({ ...style, scaleX: v })}
        />
        <SliderRow
          label="字間"
          value={style.letterSpacingEm}
          display={letterDisplay}
          min={NEXT_WEEK_HYMNS_PSALM_STYLE_BOUNDS.letterSpacingEm.min}
          max={NEXT_WEEK_HYMNS_PSALM_STYLE_BOUNDS.letterSpacingEm.max}
          step={NEXT_WEEK_HYMNS_PSALM_STYLE_BOUNDS.letterSpacingEm.step}
          onChange={(v) => onChange({ ...style, letterSpacingEm: v })}
        />
        <SliderRow
          label="項目間の間隔"
          value={style.itemGapEm}
          display={gapDisplay}
          min={NEXT_WEEK_HYMNS_PSALM_STYLE_BOUNDS.itemGapEm.min}
          max={NEXT_WEEK_HYMNS_PSALM_STYLE_BOUNDS.itemGapEm.max}
          step={NEXT_WEEK_HYMNS_PSALM_STYLE_BOUNDS.itemGapEm.step}
          onChange={(v) => onChange({ ...style, itemGapEm: v })}
        />
      </div>
    </div>
  )
}

export function RegularMeetingsStyleEditor({
  title,
  style,
  defaultStyle,
  hasCustomDefault = false,
  columns,
  baseFontSizePt,
  baseLineHeight,
  isModified,
  onChange,
  onReset,
  onSaveDefault,
  onSavePreset,
}: {
  title: string
  style: RegularMeetingsStyle
  defaultStyle?: RegularMeetingsStyle
  hasCustomDefault?: boolean
  columns: RegularMeetingsColumns
  baseFontSizePt: number
  baseLineHeight: number
  isModified?: boolean
  onChange: (next: RegularMeetingsStyle) => void
  onReset?: () => void
  onSaveDefault?: (style: RegularMeetingsStyle) => void
  onSavePreset?: () => void
}) {
  const base = defaultStyle ?? DEFAULT_REGULAR_MEETINGS_STYLE
  const modified =
    isModified ?? isRegularMeetingsStyleModifiedAgainstDefault(style, base)
  const deltaFont = roundTo(style.fontSizeOffsetPt - base.fontSizeOffsetPt, 1)
  const deltaLetter = roundTo(style.letterSpacingEm - base.letterSpacingEm, 2)
  const deltaLh = roundTo(style.lineHeightOffset - base.lineHeightOffset, 2)
  const deltaGap = roundTo(style.columnGapMm - base.columnGapMm, 1)
  const deltaDayOffsetX = roundTo(style.dayOffsetX - base.dayOffsetX, 1)

  const effectiveFontSizePt = roundTo(baseFontSizePt + style.fontSizeOffsetPt, 1)
  const effectiveLineHeight = roundTo(baseLineHeight + style.lineHeightOffset, 2)

  const letterBaseText =
    Math.abs(style.letterSpacingEm) < 1e-6
      ? '0.00 em'
      : `${style.letterSpacingEm > 0 ? '+' : ''}${style.letterSpacingEm.toFixed(2)} em`
  const letterDisplay = `${letterBaseText} (${formatSigned(deltaLetter, 2, '')})`
  const gapDisplay =
    columns === 2
      ? `${style.columnGapMm.toFixed(1)} mm (${formatSigned(deltaGap, 1, '')})`
      : `${style.columnGapMm.toFixed(1)} mm（2列時）`
  const dayOffsetBaseText =
    Math.abs(style.dayOffsetX) < 1e-6
      ? '0.0 mm'
      : `${style.dayOffsetX > 0 ? '+' : ''}${style.dayOffsetX.toFixed(1)} mm`
  const dayOffsetDisplay = `${dayOffsetBaseText} (${formatSigned(deltaDayOffsetX, 1, '')})`

  return (
    <div className="rounded-md border border-[var(--md-sys-outline-hairline)] bg-[var(--md-sys-color-surface-container-low)] p-2.5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="text-[11px] font-semibold text-slate-700">{title}</span>
          {hasCustomDefault && (
            <span className="shrink-0 rounded bg-indigo-100 px-1.5 py-0.5 text-[9.5px] font-semibold text-indigo-700">
              基準設定済
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {(onSavePreset || onSaveDefault) && (
            <SaveDefaultButton
              onSave={() => {
                if (onSavePreset) onSavePreset()
                else onSaveDefault?.({ ...style })
              }}
            />
          )}
          <button
            type="button"
            disabled={!modified}
            onClick={() => {
              if (onReset) onReset()
              else onChange({ ...base })
            }}
            className="inline-flex cursor-pointer items-center gap-0.5 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-600 hover:bg-slate-100 disabled:cursor-default disabled:opacity-35"
          >
            <RotateCcw className="h-2.5 w-2.5" />
            リセット
          </button>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-2">
        <SliderRow
          label="フォントサイズ"
          value={style.fontSizeOffsetPt}
          display={`${effectiveFontSizePt.toFixed(1)}pt (${formatSigned(deltaFont, 1, '')})`}
          min={REGULAR_MEETINGS_STYLE_BOUNDS.fontSizeOffsetPt.min}
          max={REGULAR_MEETINGS_STYLE_BOUNDS.fontSizeOffsetPt.max}
          step={REGULAR_MEETINGS_STYLE_BOUNDS.fontSizeOffsetPt.step}
          onChange={(v) => onChange({ ...style, fontSizeOffsetPt: v })}
        />
        <SliderRow
          label="字間"
          value={style.letterSpacingEm}
          display={letterDisplay}
          min={REGULAR_MEETINGS_STYLE_BOUNDS.letterSpacingEm.min}
          max={REGULAR_MEETINGS_STYLE_BOUNDS.letterSpacingEm.max}
          step={REGULAR_MEETINGS_STYLE_BOUNDS.letterSpacingEm.step}
          onChange={(v) => onChange({ ...style, letterSpacingEm: v })}
        />
        <SliderRow
          label="行間"
          value={style.lineHeightOffset}
          display={`${effectiveLineHeight.toFixed(2)}× (${formatSigned(deltaLh, 2, '')})`}
          min={REGULAR_MEETINGS_STYLE_BOUNDS.lineHeightOffset.min}
          max={REGULAR_MEETINGS_STYLE_BOUNDS.lineHeightOffset.max}
          step={REGULAR_MEETINGS_STYLE_BOUNDS.lineHeightOffset.step}
          onChange={(v) => onChange({ ...style, lineHeightOffset: v })}
        />
        <SliderRow
          label="列間隔"
          value={style.columnGapMm}
          display={gapDisplay}
          min={REGULAR_MEETINGS_STYLE_BOUNDS.columnGapMm.min}
          max={REGULAR_MEETINGS_STYLE_BOUNDS.columnGapMm.max}
          step={REGULAR_MEETINGS_STYLE_BOUNDS.columnGapMm.step}
          disabled={columns !== 2}
          onChange={(v) => onChange({ ...style, columnGapMm: v })}
        />
        <div className="col-span-2">
          <SliderRow
            label="曜日位置（X）"
            value={style.dayOffsetX}
            display={dayOffsetDisplay}
            min={REGULAR_MEETINGS_STYLE_BOUNDS.dayOffsetX.min}
            max={REGULAR_MEETINGS_STYLE_BOUNDS.dayOffsetX.max}
            step={REGULAR_MEETINGS_STYLE_BOUNDS.dayOffsetX.step}
            onChange={(v) => onChange({ ...style, dayOffsetX: v })}
          />
        </div>
      </div>
    </div>
  )
}

export interface PerItemLongLabelEntry {
  key: string
  label: string
  charCount: number
  scaleX: number
  letterSpacingEm: number
  defaultScaleX: number
  defaultLetterSpacingEm: number
  hasCustomDefault?: boolean
}

export function PerItemLongLabelStyleEditor({
  title,
  items,
  bounds,
  onChangeItem,
  onResetItem,
  onResetAll,
  onSaveDefaultItem,
}: {
  title: string
  items: PerItemLongLabelEntry[]
  bounds: {
    scaleX: { min: number; max: number; step: number }
    letterSpacingEm: { min: number; max: number; step: number }
  }
  onChangeItem: (
    key: string,
    patch: { scaleX?: number; letterSpacingEm?: number },
  ) => void
  onResetItem: (key: string) => void
  onResetAll?: () => void
  onSaveDefaultItem?: (key: string, style: LongLabelStyle) => void
}) {
  if (items.length === 0) {
    return (
      <div className="rounded-md border border-dashed border-slate-200 bg-slate-50/50 px-2.5 py-2">
        <p className="text-[11px] font-semibold text-slate-700">{title}</p>
        <p className="mt-0.5 text-[10.5px] text-slate-500">
          現在、式順に5文字以上のラベルはありません（特別式順や臨時式順で5文字以上の項目を追加すると個別に調整できます）。
        </p>
      </div>
    )
  }

  const anyModified = items.some(
    (item) =>
      item.scaleX !== item.defaultScaleX ||
      Math.abs(item.letterSpacingEm - item.defaultLetterSpacingEm) > 1e-6,
  )

  return (
    <div className="rounded-md border border-slate-200 bg-slate-50/80 p-2.5">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-slate-700">{title}</span>
        {items.length > 1 && onResetAll && (
          <button
            type="button"
            disabled={!anyModified}
            onClick={onResetAll}
            className="inline-flex cursor-pointer items-center gap-0.5 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-600 hover:bg-slate-100 disabled:cursor-default disabled:opacity-35"
          >
            <RotateCcw className="h-2.5 w-2.5" />
            全てリセット
          </button>
        )}
      </div>

      <div className="space-y-2">
        {items.map((item) => {
          const modified =
            item.scaleX !== item.defaultScaleX ||
            Math.abs(item.letterSpacingEm - item.defaultLetterSpacingEm) > 1e-6
          const deltaScaleX = roundTo(item.scaleX - item.defaultScaleX, 0)
          const deltaLetter = roundTo(
            item.letterSpacingEm - item.defaultLetterSpacingEm,
            2,
          )

          return (
            <div
              key={item.key}
              className="rounded border border-slate-200/80 bg-white/80 p-2"
            >
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-1.5">
                  <span className="truncate text-[11px] font-bold text-slate-800">
                    {item.label}
                  </span>
                  <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                    {item.charCount}文字・基準 {item.defaultScaleX}%
                  </span>
                  {item.hasCustomDefault && (
                    <span className="shrink-0 rounded bg-indigo-100 px-1.5 py-0.5 text-[9.5px] font-semibold text-indigo-700">
                      基準設定済
                    </span>
                  )}
                  {modified && (
                    <span
                      className="h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-600"
                      title="基準値から調整中"
                    />
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  {onSaveDefaultItem && (
                    <SaveDefaultButton
                      onSave={() =>
                        onSaveDefaultItem(item.key, {
                          scaleX: item.scaleX,
                          letterSpacingEm: item.letterSpacingEm,
                        })
                      }
                    />
                  )}
                  <button
                    type="button"
                    disabled={!modified}
                    onClick={() => onResetItem(item.key)}
                    className="inline-flex shrink-0 cursor-pointer items-center gap-0.5 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-600 hover:bg-slate-100 disabled:cursor-default disabled:opacity-35"
                  >
                    <RotateCcw className="h-2.5 w-2.5" />
                    リセット
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                <SliderRow
                  label="横幅（水平倍率）"
                  value={item.scaleX}
                  display={`${item.scaleX}% (${formatSigned(deltaScaleX, 0, '')})`}
                  min={bounds.scaleX.min}
                  max={bounds.scaleX.max}
                  step={bounds.scaleX.step}
                  onChange={(v) => onChangeItem(item.key, { scaleX: v })}
                />
                <SliderRow
                  label="字間"
                  value={item.letterSpacingEm}
                  display={`${item.letterSpacingEm >= 0 ? '+' : ''}${item.letterSpacingEm.toFixed(2)} em (${formatSigned(deltaLetter, 2, '')})`}
                  min={bounds.letterSpacingEm.min}
                  max={bounds.letterSpacingEm.max}
                  step={bounds.letterSpacingEm.step}
                  onChange={(v) =>
                    onChangeItem(item.key, { letterSpacingEm: v })
                  }
                />
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function LongLabelStyleEditor({
  title,
  scaleX,
  letterSpacingEm,
  defaultScaleX,
  defaultLetterSpacingEm,
  hasCustomDefault = false,
  bounds,
  onChange,
  onSaveDefault,
}: {
  title: string
  scaleX: number
  letterSpacingEm: number
  defaultScaleX: number
  defaultLetterSpacingEm: number
  hasCustomDefault?: boolean
  bounds: {
    scaleX: { min: number; max: number; step: number }
    letterSpacingEm: { min: number; max: number; step: number }
  }
  onChange: (patch: { scaleX?: number; letterSpacingEm?: number }) => void
  onSaveDefault?: (style: LongLabelStyle) => void
}) {
  const modified =
    scaleX !== defaultScaleX ||
    Math.abs(letterSpacingEm - defaultLetterSpacingEm) > 1e-6
  const deltaScaleX = roundTo(scaleX - defaultScaleX, 0)
  const deltaLetter = roundTo(letterSpacingEm - defaultLetterSpacingEm, 2)

  return (
    <div className="rounded-md border border-[var(--md-sys-outline-hairline)] bg-[var(--md-sys-color-surface-container-low)] p-2.5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="text-[11px] font-semibold text-slate-700">{title}</span>
          {hasCustomDefault && (
            <span className="shrink-0 rounded bg-indigo-100 px-1.5 py-0.5 text-[9.5px] font-semibold text-indigo-700">
              基準設定済
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {onSaveDefault && (
            <SaveDefaultButton
              onSave={() => onSaveDefault({ scaleX, letterSpacingEm })}
            />
          )}
          <button
            type="button"
            disabled={!modified}
            onClick={() =>
              onChange({
                scaleX: defaultScaleX,
                letterSpacingEm: defaultLetterSpacingEm,
              })
            }
            className="inline-flex cursor-pointer items-center gap-0.5 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-600 hover:bg-slate-100 disabled:cursor-default disabled:opacity-35"
          >
            <RotateCcw className="h-2.5 w-2.5" />
            リセット
          </button>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-2">
        <SliderRow
          label="横幅（水平倍率）"
          value={scaleX}
          display={`${scaleX}% (${formatSigned(deltaScaleX, 0, '')})`}
          min={bounds.scaleX.min}
          max={bounds.scaleX.max}
          step={bounds.scaleX.step}
          onChange={(v) => onChange({ scaleX: v })}
        />
        <SliderRow
          label="字間"
          value={letterSpacingEm}
          display={`${letterSpacingEm >= 0 ? '+' : ''}${letterSpacingEm.toFixed(2)} em (${formatSigned(deltaLetter, 2, '')})`}
          min={bounds.letterSpacingEm.min}
          max={bounds.letterSpacingEm.max}
          step={bounds.letterSpacingEm.step}
          onChange={(v) => onChange({ letterSpacingEm: v })}
        />
      </div>
    </div>
  )
}

export function LeaderLineStyleEditor({
  style,
  defaultStyle = 'none',
  hasCustomDefault = false,
  onChange,
  onSaveDefault,
}: {
  style: LeaderLineStyle
  defaultStyle?: LeaderLineStyle
  hasCustomDefault?: boolean
  onChange: (style: LeaderLineStyle) => void
  onSaveDefault?: (style: LeaderLineStyle) => void
}) {
  const modified = style !== defaultStyle

  return (
    <div className="space-y-2 rounded-md border border-[var(--md-sys-outline-hairline)] bg-[var(--md-sys-color-surface-container-low)] px-2.5 py-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="text-[11px] font-medium text-slate-700">
            式順リーダー線（つなぎ線）
          </span>
          {hasCustomDefault && (
            <span className="shrink-0 rounded bg-indigo-100 px-1.5 py-0.5 text-[9.5px] font-semibold text-indigo-700">
              基準設定済
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {onSaveDefault && (
            <SaveDefaultButton onSave={() => onSaveDefault(style)} />
          )}
          <button
            type="button"
            disabled={!modified}
            onClick={() => onChange(defaultStyle)}
            className="inline-flex cursor-pointer items-center gap-0.5 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-600 hover:bg-slate-100 disabled:cursor-default disabled:opacity-35"
          >
            <RotateCcw className="h-2.5 w-2.5" />
            リセット
          </button>
        </div>
      </div>
      <div className="inline-flex rounded-md border border-slate-300 bg-white p-0.5 text-[11px]">
        {(
          [
            { key: 'none', label: 'なし' },
            { key: 'dotted', label: '点線' },
            { key: 'solid', label: '実線' },
          ] as Array<{ key: LeaderLineStyle; label: string }>
        ).map((opt) => (
          <button
            key={opt.key}
            type="button"
            onClick={() => onChange(opt.key)}
            className={`cursor-pointer rounded px-2.5 py-0.5 font-semibold transition ${
              style === opt.key
                ? 'bg-[var(--theme-primary)] text-[var(--theme-primary-text)]'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  )
}

export function OfferingItemLabelTuningPanel({
  label,
  style,
  sectionLongStyle,
  onChange,
}: {
  label: string
  style?: OfferingLabelStyle
  sectionLongStyle: LongLabelStyle
  onChange: (next: OfferingLabelStyle | undefined) => void
}) {
  const effectiveLabel = label.trim() || '特別'
  const def = getDefaultOfferingLabelStyle(effectiveLabel, sectionLongStyle)
  const resolved = resolveOfferingLabelStyle(
    effectiveLabel,
    style,
    sectionLongStyle,
  )
  const modified = isOfferingLabelStyleModified(
    effectiveLabel,
    style,
    sectionLongStyle,
  )

  const badgeText =
    def.charCount <= 3
      ? `${def.charCount}文字・圧縮なし`
      : `${def.charCount}文字・既定 ${def.scaleX}%`

  const deltaScaleX = roundTo(resolved.scaleX - def.scaleX, 0)
  const deltaLetter = roundTo(resolved.letterSpacingEm - def.letterSpacingEm, 2)

  const applyPatch = (patch: { scaleX?: number; letterSpacingEm?: number }) => {
    const next: OfferingLabelStyle = {
      widthMode: resolved.widthMode,
      scaleX: patch.scaleX ?? resolved.scaleX,
      letterSpacingEm: patch.letterSpacingEm ?? resolved.letterSpacingEm,
    }
    if (
      next.widthMode === def.widthMode &&
      next.scaleX === def.scaleX &&
      Math.abs(next.letterSpacingEm - def.letterSpacingEm) <= 1e-6
    ) {
      onChange(undefined)
    } else {
      onChange(next)
    }
  }

  return (
    <div className="space-y-2 rounded-md border border-[var(--md-sys-outline-hairline)] bg-[var(--md-sys-color-surface-container-low)] p-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="text-[11px] font-semibold text-slate-700">
            ラベル表示の微調整
          </span>
          <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
            {badgeText}
          </span>
        </div>
        <button
          type="button"
          disabled={!modified}
          onClick={() => onChange(undefined)}
          className="inline-flex shrink-0 cursor-pointer items-center gap-0.5 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-600 hover:bg-slate-100 disabled:cursor-default disabled:opacity-35"
        >
          <RotateCcw className="h-2.5 w-2.5" />
          リセット
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-medium text-slate-600">幅モード</span>
        <div
          role="group"
          aria-label="幅モード"
          className="inline-flex rounded-md border border-slate-300 bg-slate-50 p-0.5 text-[11px]"
        >
          <button
            type="button"
            aria-pressed={resolved.widthMode === 'fixed'}
            onClick={() => {
              if (resolved.widthMode !== 'fixed') {
                onChange(undefined)
              }
            }}
            className={`cursor-pointer rounded px-2 py-0.5 font-semibold transition ${
              resolved.widthMode === 'fixed'
                ? 'bg-[var(--theme-primary)] text-[var(--theme-primary-text)]'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            固定幅（括弧合わせ）
          </button>
          <button
            type="button"
            aria-pressed={resolved.widthMode === 'free'}
            onClick={() => {
              onChange({
                widthMode: 'free',
                scaleX: 100,
                letterSpacingEm: 0,
              })
            }}
            className={`cursor-pointer rounded px-2 py-0.5 font-semibold transition ${
              resolved.widthMode === 'free'
                ? 'bg-[var(--theme-primary)] text-[var(--theme-primary-text)]'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            自由幅（圧縮解除）
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-x-4 gap-y-2">
        <SliderRow
          label="長体（横幅）"
          value={resolved.scaleX}
          display={
            resolved.widthMode === 'free'
              ? '100%（自由幅）'
              : `${resolved.scaleX}% (${formatSigned(deltaScaleX, 0, '')})`
          }
          min={OFFERING_ITEM_LABEL_BOUNDS.scaleX.min}
          max={OFFERING_ITEM_LABEL_BOUNDS.scaleX.max}
          step={OFFERING_ITEM_LABEL_BOUNDS.scaleX.step}
          disabled={resolved.widthMode === 'free'}
          onChange={(v) => applyPatch({ scaleX: v })}
        />
        <SliderRow
          label="字間"
          value={resolved.letterSpacingEm}
          display={`${resolved.letterSpacingEm >= 0 ? '+' : ''}${resolved.letterSpacingEm.toFixed(2)} em (${formatSigned(deltaLetter, 2, '')})`}
          min={OFFERING_ITEM_LABEL_BOUNDS.letterSpacingEm.min}
          max={OFFERING_ITEM_LABEL_BOUNDS.letterSpacingEm.max}
          step={OFFERING_ITEM_LABEL_BOUNDS.letterSpacingEm.step}
          onChange={(v) => applyPatch({ letterSpacingEm: v })}
        />
      </div>
    </div>
  )
}
