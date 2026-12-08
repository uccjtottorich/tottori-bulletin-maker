import React from 'react'
import { RotateCcw, Settings } from 'lucide-react'
import type {
  BlockLayoutOffsets,
  LeaderLineStyle,
  PageDensitySettings,
  ServiceTitleStyle,
} from '../../types/bulletin'
import {
  BLOCK_OVERRIDE_BOUNDS,
  cloneDefaultServiceTitleStyle,
  getEffectiveBlockLayout,
  isBlockOverrideModified,
  isServiceTitleStyleModified,
  SERVICE_TITLE_STYLE_BOUNDS,
  ZERO_BLOCK_OFFSETS,
} from '../../utils/autoFit'

export function formatSigned(val: number, decimals: number, unit: string): string {
  if (Math.abs(val) < 1e-6) return '±0'
  const sign = val > 0 ? '+' : ''
  return `${sign}${val.toFixed(decimals)}${unit}`
}

export function CardTuningToggleButton({
  open,
  onToggle,
  isModified = false,
  label = '余白・間隔・文字サイズを微調整',
  compact = false,
}: {
  open: boolean
  onToggle: () => void
  isModified?: boolean
  label?: string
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
      className={`relative inline-flex cursor-pointer items-center gap-1 rounded-md border transition ${
        compact ? 'px-1.5 py-1 text-[11px]' : 'px-2 py-1 text-[11px]'
      } font-medium ${
        open
          ? 'border-indigo-400 bg-indigo-50 text-indigo-700'
          : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900'
      }`}
    >
      <Settings
        className={`h-3.5 w-3.5 transition-transform duration-200 ${
          open ? 'rotate-45 text-indigo-600' : ''
        }`}
      />
      {!compact && <span className="hidden sm:inline">微調整</span>}
      {isModified && (
        <span
          className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-indigo-600 ring-2 ring-white"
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
  onChange,
}: {
  label: string
  value: number
  display: string
  min: number
  max: number
  step: number
  onChange: (val: number) => void
}) {
  return (
    <label className="block">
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
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="h-1.5 w-full cursor-pointer accent-indigo-600"
      />
    </label>
  )
}

export function BlockOffsetsEditor({
  title,
  density,
  blockKey,
  onChangeDensity,
}: {
  title: string
  density: PageDensitySettings
  blockKey: string
  onChangeDensity: (next: PageDensitySettings) => void
}) {
  const offsets = density.blockOverrides?.[blockKey] ?? ZERO_BLOCK_OFFSETS
  const effective = getEffectiveBlockLayout(density, blockKey)
  const modified = isBlockOverrideModified(offsets)

  const updateOffset = (field: keyof BlockLayoutOffsets, value: number) => {
    const prevBlock = density.blockOverrides?.[blockKey] ?? ZERO_BLOCK_OFFSETS
    onChangeDensity({
      ...density,
      blockOverrides: {
        ...(density.blockOverrides ?? {}),
        [blockKey]: {
          ...prevBlock,
          [field]: value,
        },
      },
    })
  }

  const resetBlock = () => {
    onChangeDensity({
      ...density,
      blockOverrides: {
        ...(density.blockOverrides ?? {}),
        [blockKey]: { ...ZERO_BLOCK_OFFSETS },
      },
    })
  }

  return (
    <div className="rounded-md border border-slate-200 bg-slate-50/80 p-2.5">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold text-slate-700">{title}</span>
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
      <div className="grid grid-cols-2 gap-x-4 gap-y-2">
        <SliderRow
          label="文字サイズ"
          value={offsets.fontSizeOffsetPt}
          display={`${effective.fontSizePt.toFixed(1)}pt (${formatSigned(offsets.fontSizeOffsetPt, 1, '')})`}
          min={BLOCK_OVERRIDE_BOUNDS.fontSizeOffsetPt.min}
          max={BLOCK_OVERRIDE_BOUNDS.fontSizeOffsetPt.max}
          step={BLOCK_OVERRIDE_BOUNDS.fontSizeOffsetPt.step}
          onChange={(v) => updateOffset('fontSizeOffsetPt', v)}
        />
        <SliderRow
          label="行間倍率"
          value={offsets.lineHeightOffset}
          display={`${effective.lineHeight.toFixed(2)}× (${formatSigned(offsets.lineHeightOffset, 2, '')})`}
          min={BLOCK_OVERRIDE_BOUNDS.lineHeightOffset.min}
          max={BLOCK_OVERRIDE_BOUNDS.lineHeightOffset.max}
          step={BLOCK_OVERRIDE_BOUNDS.lineHeightOffset.step}
          onChange={(v) => updateOffset('lineHeightOffset', v)}
        />
        <SliderRow
          label="段落／項目間隔"
          value={offsets.paragraphSpacingOffsetPt}
          display={`${effective.paragraphSpacingPt.toFixed(2)}pt (${formatSigned(offsets.paragraphSpacingOffsetPt, 2, '')})`}
          min={BLOCK_OVERRIDE_BOUNDS.paragraphSpacingOffsetPt.min}
          max={BLOCK_OVERRIDE_BOUNDS.paragraphSpacingOffsetPt.max}
          step={BLOCK_OVERRIDE_BOUNDS.paragraphSpacingOffsetPt.step}
          onChange={(v) => updateOffset('paragraphSpacingOffsetPt', v)}
        />
        <SliderRow
          label="見出し／ブロック間隔"
          value={offsets.sectionSpacingOffsetPt}
          display={`${effective.sectionSpacingPt.toFixed(1)}pt (${formatSigned(offsets.sectionSpacingOffsetPt, 1, '')})`}
          min={BLOCK_OVERRIDE_BOUNDS.sectionSpacingOffsetPt.min}
          max={BLOCK_OVERRIDE_BOUNDS.sectionSpacingOffsetPt.max}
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
  onChange,
}: {
  title: string
  style: ServiceTitleStyle
  onChange: (next: ServiceTitleStyle) => void
}) {
  const modified = isServiceTitleStyleModified(style)
  const letterDisplay =
    Math.abs(style.letterSpacingEm) < 1e-6
      ? '0.00 em'
      : `${style.letterSpacingEm > 0 ? '+' : ''}${style.letterSpacingEm.toFixed(2)} em`
  const fontOffsetDisplay =
    Math.abs(style.fontSizeOffsetPt) < 1e-6
      ? '±0 pt'
      : formatSigned(style.fontSizeOffsetPt, 1, ' pt')

  return (
    <div className="rounded-md border border-slate-200 bg-slate-50/80 p-2.5">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-slate-700">{title}</span>
        <button
          type="button"
          disabled={!modified}
          onClick={() => onChange(cloneDefaultServiceTitleStyle())}
          className="inline-flex cursor-pointer items-center gap-0.5 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-600 hover:bg-slate-100 disabled:cursor-default disabled:opacity-35"
        >
          <RotateCcw className="h-2.5 w-2.5" />
          リセット
        </button>
      </div>
      <div className="grid grid-cols-3 gap-x-3 gap-y-2">
        <SliderRow
          label="横幅（水平倍率）"
          value={style.scaleX}
          display={`${style.scaleX}%`}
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

export function LongLabelStyleEditor({
  title,
  scaleX,
  letterSpacingEm,
  defaultScaleX,
  defaultLetterSpacingEm,
  bounds,
  onChange,
}: {
  title: string
  scaleX: number
  letterSpacingEm: number
  defaultScaleX: number
  defaultLetterSpacingEm: number
  bounds: {
    scaleX: { min: number; max: number; step: number }
    letterSpacingEm: { min: number; max: number; step: number }
  }
  onChange: (patch: { scaleX?: number; letterSpacingEm?: number }) => void
}) {
  const modified =
    scaleX !== defaultScaleX ||
    Math.abs(letterSpacingEm - defaultLetterSpacingEm) > 1e-6

  return (
    <div className="rounded-md border border-slate-200 bg-slate-50/80 p-2.5">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-slate-700">{title}</span>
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
      <div className="grid grid-cols-2 gap-x-4 gap-y-2">
        <SliderRow
          label="横幅（水平倍率）"
          value={scaleX}
          display={`${scaleX}%`}
          min={bounds.scaleX.min}
          max={bounds.scaleX.max}
          step={bounds.scaleX.step}
          onChange={(v) => onChange({ scaleX: v })}
        />
        <SliderRow
          label="字間"
          value={letterSpacingEm}
          display={`${letterSpacingEm >= 0 ? '+' : ''}${letterSpacingEm.toFixed(2)} em`}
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
  onChange,
}: {
  style: LeaderLineStyle
  onChange: (style: LeaderLineStyle) => void
}) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50/80 px-2.5 py-2">
      <span className="text-[11px] font-medium text-slate-700">
        式順リーダー線（つなぎ線）
      </span>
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
                ? 'bg-indigo-600 text-white'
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
