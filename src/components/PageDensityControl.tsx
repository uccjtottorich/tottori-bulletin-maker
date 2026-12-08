import { useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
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
  onScriptureStyleReset?: () => void
}

const PX_PER_MM = 96 / 25.4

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
  onScriptureStyleReset,
}: PageDensityControlProps) {
  const [open, setOpen] = useState(false)

  const occupancyPct = measurement ? Math.round(measurement.occupancy * 100) : 0
  const overflowMm =
    measurement && measurement.overflowPx > 0
      ? (measurement.overflowPx / PX_PER_MM).toFixed(1)
      : '0.0'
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
    if (pageKey === 'page1' && onScriptureStyleReset) {
      onScriptureStyleReset()
    }
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white/95 px-3 py-2 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate text-xs font-bold text-slate-700">
            {pageLabel}
          </span>
          {measurement && (
            <span
              className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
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
            className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white shadow-2xs transition hover:bg-indigo-700 active:bg-indigo-800"
          >
            <Sparkles className="h-3 w-3" />
            自動調整 (Auto-Fit)
          </button>
          <CardTuningToggleButton
            open={open}
            onToggle={() => setOpen((v) => !v)}
            isModified={isPageModified}
            label="ページ全体の基準文字サイズ・行間・間隔を調整"
          />
        </div>
      </div>

      {/* Slim occupancy meter bar */}
      {measurement && (
        <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-slate-200">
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
      )}

      {isOverflow && (
        <div className="mt-2 flex items-start gap-2 rounded-md border border-red-300 bg-red-50 px-2.5 py-1.5 text-xs text-red-800">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600" />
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

      <CollapsibleTuningDrawer open={open}>
        <div className="rounded-md border border-slate-200 bg-slate-50/80 p-2.5">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-1.5">
              <span className="text-[11px] font-bold text-slate-700">
                ページ全体の基準レイアウト設定
              </span>
              {hasCustom && (
                <span className="shrink-0 rounded bg-indigo-100 px-1.5 py-0.5 text-[9.5px] font-semibold text-indigo-700">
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
