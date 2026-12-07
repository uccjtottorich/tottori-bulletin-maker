import { useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  RotateCcw,
  Sparkles,
} from 'lucide-react'
import type {
  BlockLayoutOffsets,
  LeaderLineStyle,
  PageDensitySettings,
  PageKey,
  PageMeasurement,
  ServiceTitleStyle,
} from '../types/bulletin'
import {
  BLOCK_OVERRIDE_BOUNDS,
  cloneDefaultDensity,
  cloneDefaultServiceTitleStyle,
  DEFAULT_LONG_LABEL_LETTER_SPACING_EM,
  DEFAULT_LONG_LABEL_SCALE_X,
  DEFAULT_OFFERING_LONG_LABEL_LETTER_SPACING_EM,
  DEFAULT_OFFERING_LONG_LABEL_SCALE_X,
  DENSITY_BOUNDS,
  getEffectiveBlockLayout,
  isBlockOverrideModified,
  isServiceTitleStyleModified,
  LONG_LABEL_BOUNDS,
  OFFERING_LONG_LABEL_BOUNDS,
  PAGE_BLOCK_SPECS,
  SERVICE_TITLE_STYLE_BOUNDS,
  ZERO_BLOCK_OFFSETS,
} from '../utils/autoFit'

interface PageDensityControlProps {
  pageKey: PageKey
  pageLabel: string
  density: PageDensitySettings
  measurement: PageMeasurement | undefined
  onChange: (next: PageDensitySettings) => void
  onAutoFit: () => void
  leaderLineStyle?: LeaderLineStyle
  onLeaderLineStyleChange?: (style: LeaderLineStyle) => void
  longLabelScaleX?: number
  longLabelLetterSpacingEm?: number
  onLongLabelChange?: (patch: {
    longLabelScaleX?: number
    longLabelLetterSpacingEm?: number
  }) => void
  offeringLongLabelScaleX?: number
  offeringLongLabelLetterSpacingEm?: number
  onOfferingLongLabelChange?: (patch: {
    offeringLongLabelScaleX?: number
    offeringLongLabelLetterSpacingEm?: number
  }) => void
  serviceTitleStyle?: ServiceTitleStyle
  onServiceTitleStyleChange?: (next: ServiceTitleStyle) => void
  scriptureStyle?: ServiceTitleStyle
  onScriptureStyleChange?: (next: ServiceTitleStyle) => void
}

const PX_PER_MM = 96 / 25.4

function formatSigned(val: number, decimals: number, unit: string): string {
  if (Math.abs(val) < 1e-6) return '±0'
  const sign = val > 0 ? '+' : ''
  return `${sign}${val.toFixed(decimals)}${unit}`
}

export function PageDensityControl({
  pageKey,
  pageLabel,
  density,
  measurement,
  onChange,
  onAutoFit,
  leaderLineStyle,
  onLeaderLineStyleChange,
  longLabelScaleX,
  longLabelLetterSpacingEm,
  onLongLabelChange,
  offeringLongLabelScaleX,
  offeringLongLabelLetterSpacingEm,
  onOfferingLongLabelChange,
  serviceTitleStyle,
  onServiceTitleStyleChange,
  scriptureStyle,
  onScriptureStyleChange,
}: PageDensityControlProps) {
  const [blocksOpen, setBlocksOpen] = useState(true)
  const [selectedBlockKey, setSelectedBlockKey] = useState<string>('')

  const occupancyPct = measurement ? Math.round(measurement.occupancy * 100) : 0
  const overflowMm =
    measurement && measurement.overflowPx > 0
      ? (measurement.overflowPx / PX_PER_MM).toFixed(1)
      : '0.0'
  const isOverflow = measurement?.isOverflowing ?? false

  const blockSpecs = PAGE_BLOCK_SPECS[pageKey]
  const activeBlockSpec =
    blockSpecs.find((s) => s.key === selectedBlockKey) ?? blockSpecs[0]
  const activeBlockKey = activeBlockSpec.key
  const activeOffsets =
    density.blockOverrides?.[activeBlockKey] ?? ZERO_BLOCK_OFFSETS
  const activeEffective = getEffectiveBlockLayout(density, activeBlockKey)
  const isActiveBlockModified = isBlockOverrideModified(activeOffsets)

  const modifiedBlockCount = blockSpecs.filter((spec) =>
    isBlockOverrideModified(density.blockOverrides?.[spec.key]),
  ).length

  const curScaleX = longLabelScaleX ?? DEFAULT_LONG_LABEL_SCALE_X
  const curLetterSpacing =
    longLabelLetterSpacingEm ?? DEFAULT_LONG_LABEL_LETTER_SPACING_EM
  const isLongLabelModified =
    curScaleX !== DEFAULT_LONG_LABEL_SCALE_X ||
    Math.abs(curLetterSpacing - DEFAULT_LONG_LABEL_LETTER_SPACING_EM) > 1e-6

  const curOfferingScaleX =
    offeringLongLabelScaleX ?? DEFAULT_OFFERING_LONG_LABEL_SCALE_X
  const curOfferingLetterSpacing =
    offeringLongLabelLetterSpacingEm ??
    DEFAULT_OFFERING_LONG_LABEL_LETTER_SPACING_EM
  const isOfferingLongLabelModified =
    curOfferingScaleX !== DEFAULT_OFFERING_LONG_LABEL_SCALE_X ||
    Math.abs(
      curOfferingLetterSpacing - DEFAULT_OFFERING_LONG_LABEL_LETTER_SPACING_EM,
    ) > 1e-6

  const updateField = (
    field: keyof Omit<PageDensitySettings, 'blockOverrides'>,
    value: number,
  ) => {
    onChange({
      ...density,
      [field]: value,
    })
  }

  const updateBlockOffset = (
    blockKey: string,
    field: keyof BlockLayoutOffsets,
    value: number,
  ) => {
    const prevBlock = density.blockOverrides?.[blockKey] ?? ZERO_BLOCK_OFFSETS
    onChange({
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

  const resetSingleBlock = (blockKey: string) => {
    onChange({
      ...density,
      blockOverrides: {
        ...(density.blockOverrides ?? {}),
        [blockKey]: { ...ZERO_BLOCK_OFFSETS },
      },
    })
  }

  const handleReset = () => {
    onChange(cloneDefaultDensity(pageKey))
    if (pageKey === 'page1' && onLongLabelChange) {
      onLongLabelChange({
        longLabelScaleX: DEFAULT_LONG_LABEL_SCALE_X,
        longLabelLetterSpacingEm: DEFAULT_LONG_LABEL_LETTER_SPACING_EM,
      })
    }
    if (pageKey === 'page3' && onOfferingLongLabelChange) {
      onOfferingLongLabelChange({
        offeringLongLabelScaleX: DEFAULT_OFFERING_LONG_LABEL_SCALE_X,
        offeringLongLabelLetterSpacingEm:
          DEFAULT_OFFERING_LONG_LABEL_LETTER_SPACING_EM,
      })
    }
    if (
      (pageKey === 'page1' || pageKey === 'page4') &&
      onServiceTitleStyleChange
    ) {
      onServiceTitleStyleChange(cloneDefaultServiceTitleStyle())
    }
    if (pageKey === 'page1' && onScriptureStyleChange) {
      onScriptureStyleChange(cloneDefaultServiceTitleStyle())
    }
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/90 p-3 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold tracking-wide text-slate-700">
            {pageLabel} レイアウト調整
          </span>
          {measurement && (
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${
                isOverflow
                  ? 'bg-red-100 text-red-700'
                  : occupancyPct >= 85 && occupancyPct <= 97
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-amber-100 text-amber-800'
              }`}
            >
              {isOverflow ? (
                <AlertTriangle className="h-3 w-3" />
              ) : (
                <CheckCircle2 className="h-3 w-3" />
              )}
              占有率 {occupancyPct}%
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onAutoFit}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-indigo-600 px-3 py-1 text-xs font-semibold text-white shadow-2xs transition hover:bg-indigo-700 active:bg-indigo-800"
          >
            <Sparkles className="h-3.5 w-3.5" />
            自動調整 (Auto-Fit)
          </button>
          <button
            type="button"
            onClick={handleReset}
            title="ページ全体と全ブロックの調整を標準値に戻す"
            className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
          >
            <RotateCcw className="h-3 w-3" />
            標準
          </button>
        </div>
      </div>

      {/* Occupancy meter bar */}
      {measurement && (
        <div className="mt-2">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className={`h-full transition-all duration-150 ${
                isOverflow
                  ? 'bg-red-600'
                  : occupancyPct >= 85
                    ? 'bg-emerald-500'
                    : 'bg-indigo-500'
              }`}
              style={{ width: `${Math.min(100, occupancyPct)}%` }}
            />
          </div>
        </div>
      )}

      {isOverflow && (
        <div className="mt-2 flex items-start gap-2 rounded-md border border-red-300 bg-red-50 px-2.5 py-2 text-xs text-red-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <div>
            <p className="font-bold">
              A5ページの高さから約 {overflowMm} mm 溢れています（{occupancyPct}%）
            </p>
            <p className="mt-0.5 text-[11px] text-red-700">
              「自動調整」ボタンを押すか、お知らせの2面⇔3面移動・文章短縮を行ってください。
            </p>
          </div>
        </div>
      )}

      <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2.5">
        <SliderRow
          label="文字サイズ（基準）"
          value={density.fontSizePt}
          display={`${density.fontSizePt.toFixed(1)} pt`}
          min={DENSITY_BOUNDS.fontSizePt.min}
          max={DENSITY_BOUNDS.fontSizePt.max}
          step={DENSITY_BOUNDS.fontSizePt.step}
          onChange={(v) => updateField('fontSizePt', v)}
        />
        <SliderRow
          label="行間倍率（基準）"
          value={density.lineHeight}
          display={`${density.lineHeight.toFixed(2)} ×`}
          min={DENSITY_BOUNDS.lineHeight.min}
          max={DENSITY_BOUNDS.lineHeight.max}
          step={DENSITY_BOUNDS.lineHeight.step}
          onChange={(v) => updateField('lineHeight', v)}
        />
        <SliderRow
          label="段落間隔（基準）"
          value={density.paragraphSpacingPt}
          display={`${density.paragraphSpacingPt.toFixed(2)} pt`}
          min={DENSITY_BOUNDS.paragraphSpacingPt.min}
          max={DENSITY_BOUNDS.paragraphSpacingPt.max}
          step={DENSITY_BOUNDS.paragraphSpacingPt.step}
          onChange={(v) => updateField('paragraphSpacingPt', v)}
        />
        <SliderRow
          label="見出し間隔（基準）"
          value={density.sectionSpacingPt}
          display={`${density.sectionSpacingPt.toFixed(1)} pt`}
          min={DENSITY_BOUNDS.sectionSpacingPt.min}
          max={DENSITY_BOUNDS.sectionSpacingPt.max}
          step={DENSITY_BOUNDS.sectionSpacingPt.step}
          onChange={(v) => updateField('sectionSpacingPt', v)}
        />
      </div>

      {/* 構成ブロック別の個別調整（文字サイズ・行間・段落間隔・見出し間隔） */}
      <div className="mt-3 border-t border-slate-200 pt-2">
        <button
          type="button"
          onClick={() => setBlocksOpen((v) => !v)}
          className="flex w-full cursor-pointer items-center justify-between text-left text-[11px] font-semibold text-slate-700 hover:text-indigo-700"
        >
          <span className="flex items-center gap-1">
            {blocksOpen ? (
              <ChevronDown className="h-3.5 w-3.5" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5" />
            )}
            構成ブロック別の個別調整（文字サイズ・行間・間隔）
          </span>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
              modifiedBlockCount > 0
                ? 'bg-indigo-100 text-indigo-700'
                : 'bg-slate-200 text-slate-600'
            }`}
          >
            {modifiedBlockCount > 0
              ? `調整中: ${modifiedBlockCount}件`
              : 'すべて標準'}
          </span>
        </button>

        {blocksOpen && (
          <div className="mt-2 rounded-md border border-slate-200 bg-white p-2.5">
            {/* Compact Block Selector Tabs */}
            <div className="flex flex-wrap gap-1 border-b border-slate-200 pb-2">
              {blockSpecs.map((spec) => {
                const isSelected = spec.key === activeBlockKey
                const isMod = isBlockOverrideModified(
                  density.blockOverrides?.[spec.key],
                )
                return (
                  <button
                    key={spec.key}
                    type="button"
                    onClick={() => setSelectedBlockKey(spec.key)}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition ${
                      isSelected
                        ? 'bg-indigo-600 text-white shadow-2xs'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    <span>{spec.label}</span>
                    {isMod && (
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          isSelected ? 'bg-amber-300' : 'bg-indigo-600'
                        }`}
                      />
                    )}
                  </button>
                )
              })}
            </div>

            {/* Selected Block Header & Individual Reset */}
            <div className="mt-2 flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-slate-700">
                「{activeBlockSpec.label}」の調整（基準値からの差）
              </span>
              <button
                type="button"
                disabled={!isActiveBlockModified}
                onClick={() => resetSingleBlock(activeBlockKey)}
                className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-medium text-slate-600 hover:bg-slate-100 disabled:cursor-default disabled:opacity-35"
              >
                <RotateCcw className="h-2.5 w-2.5" />
                このブロックをリセット
              </button>
            </div>

            {/* 2x2 Compact Sliders for Selected Block */}
            <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2">
              <SliderRow
                label="文字サイズ"
                value={activeOffsets.fontSizeOffsetPt}
                display={`${activeEffective.fontSizePt.toFixed(1)}pt (${formatSigned(activeOffsets.fontSizeOffsetPt, 1, '')})`}
                min={BLOCK_OVERRIDE_BOUNDS.fontSizeOffsetPt.min}
                max={BLOCK_OVERRIDE_BOUNDS.fontSizeOffsetPt.max}
                step={BLOCK_OVERRIDE_BOUNDS.fontSizeOffsetPt.step}
                onChange={(v) =>
                  updateBlockOffset(activeBlockKey, 'fontSizeOffsetPt', v)
                }
              />
              <SliderRow
                label="行間倍率"
                value={activeOffsets.lineHeightOffset}
                display={`${activeEffective.lineHeight.toFixed(2)}× (${formatSigned(activeOffsets.lineHeightOffset, 2, '')})`}
                min={BLOCK_OVERRIDE_BOUNDS.lineHeightOffset.min}
                max={BLOCK_OVERRIDE_BOUNDS.lineHeightOffset.max}
                step={BLOCK_OVERRIDE_BOUNDS.lineHeightOffset.step}
                onChange={(v) =>
                  updateBlockOffset(activeBlockKey, 'lineHeightOffset', v)
                }
              />
              <SliderRow
                label="段落／項目間隔"
                value={activeOffsets.paragraphSpacingOffsetPt}
                display={`${activeEffective.paragraphSpacingPt.toFixed(2)}pt (${formatSigned(activeOffsets.paragraphSpacingOffsetPt, 2, '')})`}
                min={BLOCK_OVERRIDE_BOUNDS.paragraphSpacingOffsetPt.min}
                max={BLOCK_OVERRIDE_BOUNDS.paragraphSpacingOffsetPt.max}
                step={BLOCK_OVERRIDE_BOUNDS.paragraphSpacingOffsetPt.step}
                onChange={(v) =>
                  updateBlockOffset(
                    activeBlockKey,
                    'paragraphSpacingOffsetPt',
                    v,
                  )
                }
              />
              <SliderRow
                label="見出し／ブロック間隔"
                value={activeOffsets.sectionSpacingOffsetPt}
                display={`${activeEffective.sectionSpacingPt.toFixed(1)}pt (${formatSigned(activeOffsets.sectionSpacingOffsetPt, 1, '')})`}
                min={BLOCK_OVERRIDE_BOUNDS.sectionSpacingOffsetPt.min}
                max={BLOCK_OVERRIDE_BOUNDS.sectionSpacingOffsetPt.max}
                step={BLOCK_OVERRIDE_BOUNDS.sectionSpacingOffsetPt.step}
                onChange={(v) =>
                  updateBlockOffset(activeBlockKey, 'sectionSpacingOffsetPt', v)
                }
              />
            </div>
          </div>
        )}
      </div>

      {/* 1面専用：5文字以上ラベル（誕生者祝福 等）の横幅・字間調整 & リーダー線 */}
      {pageKey === 'page1' && (
        <div className="mt-2.5 space-y-2.5 border-t border-slate-200 pt-2.5">
          {onLongLabelChange && (
            <div className="rounded-md border border-slate-200 bg-white p-2.5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-slate-700">
                  5文字以上の式順ラベル調整（誕生者祝福 等）
                </span>
                <button
                  type="button"
                  disabled={!isLongLabelModified}
                  onClick={() =>
                    onLongLabelChange({
                      longLabelScaleX: DEFAULT_LONG_LABEL_SCALE_X,
                      longLabelLetterSpacingEm:
                        DEFAULT_LONG_LABEL_LETTER_SPACING_EM,
                    })
                  }
                  className="inline-flex cursor-pointer items-center gap-0.5 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 hover:bg-slate-100 disabled:cursor-default disabled:opacity-35"
                >
                  <RotateCcw className="h-2.5 w-2.5" />
                  リセット
                </button>
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                <SliderRow
                  label="横幅（水平倍率）"
                  value={curScaleX}
                  display={`${curScaleX}%`}
                  min={LONG_LABEL_BOUNDS.scaleX.min}
                  max={LONG_LABEL_BOUNDS.scaleX.max}
                  step={LONG_LABEL_BOUNDS.scaleX.step}
                  onChange={(v) => onLongLabelChange({ longLabelScaleX: v })}
                />
                <SliderRow
                  label="字間"
                  value={curLetterSpacing}
                  display={`${curLetterSpacing >= 0 ? '+' : ''}${curLetterSpacing.toFixed(2)} em`}
                  min={LONG_LABEL_BOUNDS.letterSpacingEm.min}
                  max={LONG_LABEL_BOUNDS.letterSpacingEm.max}
                  step={LONG_LABEL_BOUNDS.letterSpacingEm.step}
                  onChange={(v) =>
                    onLongLabelChange({ longLabelLetterSpacingEm: v })
                  }
                />
              </div>
            </div>
          )}

          {onLeaderLineStyleChange && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-slate-600">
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
                    onClick={() => onLeaderLineStyleChange(opt.key)}
                    className={`cursor-pointer rounded px-2.5 py-0.5 font-semibold transition ${
                      (leaderLineStyle ?? 'none') === opt.key
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}
          {serviceTitleStyle && onServiceTitleStyleChange && (
            <ServiceTitleStyleCard
              title="主日・節気名の調整（礼拝式順下）"
              style={serviceTitleStyle}
              onChange={onServiceTitleStyleChange}
            />
          )}
          {scriptureStyle && onScriptureStyleChange && (
            <ServiceTitleStyleCard
              title="礼拝式順『聖書』欄の調整（長い新約聖書名等）"
              style={scriptureStyle}
              onChange={onScriptureStyleChange}
            />
          )}
        </div>
      )}
      {/* 4面専用：次週主日・節気名（日付・礼拝名）の横幅・字間・文字サイズ調整 */}
      {pageKey === 'page4' && serviceTitleStyle && onServiceTitleStyleChange && (
        <div className="mt-2.5 border-t border-slate-200 pt-2.5">
          <ServiceTitleStyleCard
            title="次週主日・節気名の調整（日付・礼拝名）"
            style={serviceTitleStyle}
            onChange={onServiceTitleStyleChange}
          />
        </div>
      )}
      {/* 3面専用：献金報告の長めラベル（（クリスマス）等）の横幅・字間調整 */}
      {pageKey === 'page3' && onOfferingLongLabelChange && (
        <div className="mt-2.5 border-t border-slate-200 pt-2.5">
          <div className="rounded-md border border-slate-200 bg-white p-2.5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-700">
                献金報告の長めラベル調整（（クリスマス）等）
              </span>
              <button
                type="button"
                disabled={!isOfferingLongLabelModified}
                onClick={() =>
                  onOfferingLongLabelChange({
                    offeringLongLabelScaleX: DEFAULT_OFFERING_LONG_LABEL_SCALE_X,
                    offeringLongLabelLetterSpacingEm:
                      DEFAULT_OFFERING_LONG_LABEL_LETTER_SPACING_EM,
                  })
                }
                className="inline-flex cursor-pointer items-center gap-0.5 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 hover:bg-slate-100 disabled:cursor-default disabled:opacity-35"
              >
                <RotateCcw className="h-2.5 w-2.5" />
                リセット
              </button>
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-2">
              <SliderRow
                label="横幅（水平倍率）"
                value={curOfferingScaleX}
                display={`${curOfferingScaleX}%`}
                min={OFFERING_LONG_LABEL_BOUNDS.scaleX.min}
                max={OFFERING_LONG_LABEL_BOUNDS.scaleX.max}
                step={OFFERING_LONG_LABEL_BOUNDS.scaleX.step}
                onChange={(v) =>
                  onOfferingLongLabelChange({ offeringLongLabelScaleX: v })
                }
              />
              <SliderRow
                label="字間"
                value={curOfferingLetterSpacing}
                display={`${curOfferingLetterSpacing >= 0 ? '+' : ''}${curOfferingLetterSpacing.toFixed(2)} em`}
                min={OFFERING_LONG_LABEL_BOUNDS.letterSpacingEm.min}
                max={OFFERING_LONG_LABEL_BOUNDS.letterSpacingEm.max}
                step={OFFERING_LONG_LABEL_BOUNDS.letterSpacingEm.step}
                onChange={(v) =>
                  onOfferingLongLabelChange({
                    offeringLongLabelLetterSpacingEm: v,
                  })
                }
              />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function ServiceTitleStyleCard({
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
    <div className="rounded-md border border-slate-200 bg-white p-2.5">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-slate-700">{title}</span>
        <button
          type="button"
          disabled={!modified}
          onClick={() => onChange(cloneDefaultServiceTitleStyle())}
          className="inline-flex cursor-pointer items-center gap-0.5 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 hover:bg-slate-100 disabled:cursor-default disabled:opacity-35"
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

function SliderRow({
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
