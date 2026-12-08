import type { CSSProperties } from 'react'
import type {
  BlockLayoutOffsets,
  LongLabelStyle,
  PageDensitySettings,
  PageKey,
  PageMeasurement,
} from '../types/bulletin'

export const BASE_FONT_SIZE_PT = 11.0

export const DENSITY_BOUNDS = {
  fontSizePt: { min: 8.0, max: 13.0, step: 0.1 },
  lineHeight: { min: 1.12, max: 1.85, step: 0.02 },
  paragraphSpacingPt: { min: 0.5, max: 9.0, step: 0.25 },
  sectionSpacingPt: { min: 2.0, max: 14.0, step: 0.5 },
} as const

export const BLOCK_OVERRIDE_BOUNDS = {
  fontSizeOffsetPt: { min: -2.0, max: 2.0, step: 0.5 },
  lineHeightOffset: { min: -0.3, max: 0.3, step: 0.02 },
  paragraphSpacingOffsetPt: { min: -3.0, max: 4.0, step: 0.25 },
  sectionSpacingOffsetPt: { min: -4.0, max: 6.0, step: 0.5 },
} as const

export const EFFECTIVE_BLOCK_LIMITS = {
  fontSizePt: { min: 7.0, max: 15.0 },
  lineHeight: { min: 1.05, max: 2.2 },
  paragraphSpacingPt: { min: 0.25, max: 14.0 },
  sectionSpacingPt: { min: 1.0, max: 20.0 },
} as const

export const DEFAULT_LONG_LABEL_SCALE_X = 92
export const DEFAULT_LONG_LABEL_LETTER_SPACING_EM = -0.02

export const LONG_LABEL_BOUNDS = {
  scaleX: { min: 45, max: 100, step: 1 },
  letterSpacingEm: { min: -0.15, max: 0.05, step: 0.01 },
} as const

export function cleanWorshipLabel(label: string): string {
  return label.replace(/[\s\u3000]+/g, '')
}

export function getDefaultLongLabelScaleX(charCount: number): number {
  if (charCount <= 4) return 100
  if (charCount === 5) return 92
  if (charCount === 6) return 80
  if (charCount === 7) return 70
  const naturalEm = charCount + (charCount - 1) * DEFAULT_LONG_LABEL_LETTER_SPACING_EM
  return Math.max(
    LONG_LABEL_BOUNDS.scaleX.min,
    Math.min(70, Math.round((4.75 / naturalEm) * 100)),
  )
}

export function getDefaultLongLabelStyle(charCount: number): LongLabelStyle {
  return {
    scaleX: getDefaultLongLabelScaleX(charCount),
    letterSpacingEm: DEFAULT_LONG_LABEL_LETTER_SPACING_EM,
  }
}

export function getEffectiveLongLabelStyle(
  overrides: Record<string, LongLabelStyle> | undefined,
  rowKey: string,
  charCount: number,
): LongLabelStyle {
  const def = getDefaultLongLabelStyle(charCount)
  const raw = overrides?.[rowKey]
  if (!raw) return def
  return {
    scaleX:
      typeof raw.scaleX === 'number' && Number.isFinite(raw.scaleX)
        ? raw.scaleX
        : def.scaleX,
    letterSpacingEm:
      typeof raw.letterSpacingEm === 'number' &&
      Number.isFinite(raw.letterSpacingEm)
        ? raw.letterSpacingEm
        : def.letterSpacingEm,
  }
}

export function isLongLabelStyleModified(
  style: LongLabelStyle,
  charCount: number,
): boolean {
  const def = getDefaultLongLabelStyle(charCount)
  return (
    style.scaleX !== def.scaleX ||
    Math.abs(style.letterSpacingEm - def.letterSpacingEm) > 1e-6
  )
}

export const DEFAULT_OFFERING_LONG_LABEL_SCALE_X = 68
export const DEFAULT_OFFERING_LONG_LABEL_LETTER_SPACING_EM = -0.02

export const OFFERING_LONG_LABEL_BOUNDS = {
  scaleX: { min: 45, max: 100, step: 1 },
  letterSpacingEm: { min: -0.15, max: 0.05, step: 0.01 },
} as const

export const DEFAULT_SERVICE_TITLE_STYLE = {
  scaleX: 100,
  letterSpacingEm: 0,
  fontSizeOffsetPt: 0,
} as const

export const SERVICE_TITLE_STYLE_BOUNDS = {
  scaleX: { min: 60, max: 105, step: 1 },
  letterSpacingEm: { min: -0.1, max: 0.15, step: 0.01 },
  fontSizeOffsetPt: { min: -3.0, max: 2.0, step: 0.5 },
} as const

export function cloneDefaultServiceTitleStyle(): {
  scaleX: number
  letterSpacingEm: number
  fontSizeOffsetPt: number
} {
  return { ...DEFAULT_SERVICE_TITLE_STYLE }
}

export function isServiceTitleStyleModified(style: {
  scaleX: number
  letterSpacingEm: number
  fontSizeOffsetPt: number
}): boolean {
  return (
    style.scaleX !== DEFAULT_SERVICE_TITLE_STYLE.scaleX ||
    Math.abs(style.letterSpacingEm - DEFAULT_SERVICE_TITLE_STYLE.letterSpacingEm) >
      1e-6 ||
    Math.abs(
      style.fontSizeOffsetPt - DEFAULT_SERVICE_TITLE_STYLE.fontSizeOffsetPt,
    ) > 1e-6
  )
}

export function getServiceTitleInlineStyle(
  style: { scaleX: number; letterSpacingEm: number; fontSizeOffsetPt: number },
  baseLetterSpacingEm = 0,
  options?: {
    allowWrapAtDefaultScale?: boolean
    compensateWidth?: boolean
  },
): {
  display?: 'inline-block'
  whiteSpace?: 'nowrap'
  transformOrigin?: string
  transform?: string
  width?: string
  letterSpacing?: string
  fontSize?: string
} {
  const scaleRatio = style.scaleX / 100
  const isScaled = Math.abs(scaleRatio - 1) > 1e-6
  const totalLetterSpacing = baseLetterSpacingEm + style.letterSpacingEm
  const textStyles: {
    letterSpacing?: string
    fontSize?: string
  } = {
    ...(Math.abs(style.letterSpacingEm) > 1e-6 ||
    Math.abs(baseLetterSpacingEm) > 1e-6
      ? { letterSpacing: `${totalLetterSpacing.toFixed(3)}em` }
      : {}),
    ...(Math.abs(style.fontSizeOffsetPt) > 1e-6
      ? { fontSize: `calc(1em + ${style.fontSizeOffsetPt}pt)` }
      : {}),
  }

  if (options?.allowWrapAtDefaultScale && !isScaled) {
    return textStyles
  }

  return {
    display: 'inline-block',
    whiteSpace: 'nowrap',
    transformOrigin: 'left center',
    ...(isScaled ? { transform: `scaleX(${scaleRatio.toFixed(4)})` } : {}),
    ...(options?.compensateWidth && scaleRatio < 1
      ? { width: `${(100 / scaleRatio).toFixed(2)}%` }
      : {}),
    ...textStyles,
  }
}

export function estimateTextWidthEm(text: string): number {
  let width = 0
  for (const ch of text) {
    if (/^[\u0020-\u007e\uff61-\uff9f]$/.test(ch)) {
      width += 0.55
    } else {
      width += 1.0
    }
  }
  return width
}

export function computeAutoScaleX(
  available: number,
  content: number,
  minScale = 0.5,
): number {
  if (available <= 0 || content <= 0 || content <= available) return 1
  return Math.max(minScale, Math.min(1, available / content))
}

export function computeMeetingTimeScaleX(
  text: string,
  maxWidthEm: number,
  measuredAvailablePx?: number,
  measuredContentPx?: number,
  minScale = 0.5,
): number {
  if (
    measuredAvailablePx !== undefined &&
    measuredContentPx !== undefined &&
    measuredAvailablePx > 0 &&
    measuredContentPx > 0
  ) {
    return computeAutoScaleX(measuredAvailablePx, measuredContentPx, minScale)
  }
  return computeAutoScaleX(maxWidthEm, estimateTextWidthEm(text), minScale)
}

export function splitOfferingLabel(
  fullLabel: string,
): { open: string; inner: string; close: string } | null {
  const m = fullLabel.match(/^([（(])([\s\S]*)([）)])$/)
  if (!m) return null
  return { open: m[1], inner: m[2], close: m[3] }
}

/**
 * 献金報告の種別ラベルが「長め（括弧内3文字以上、または括弧なし4文字以上）」かを判定する。
 * 標準2文字（（誕　生）、（受　洗）、（感　謝）、（指　定）、（特別）等）は false を返す。
 */
export function isLongOfferingLabel(fullLabel: string): boolean {
  const clean = fullLabel.replace(/[\s\u3000]+/g, '')
  const parenMatch = clean.match(/^[（(]([\s\S]*)[）)]$/)
  if (parenMatch) {
    return Array.from(parenMatch[1]).length >= 3
  }
  return Array.from(clean).length >= 4
}

export interface PageBlockSpec {
  key: string
  label: string
  isLongTextPriority?: boolean
  onlyIfPresent?: boolean
}

export const PAGE_BLOCK_SPECS: Record<PageKey, PageBlockSpec[]> = {
  page1: [
    { key: 'header', label: '教会ヘッダー' },
    { key: 'orderOfWorship', label: '礼拝式順' },
    { key: 'ministersAndNote', label: '奉仕者欄・注記' },
  ],
  page2: [
    {
      key: 'seasonalNotice',
      label: '季節・特別案内',
      isLongTextPriority: true,
      onlyIfPresent: true,
    },
    { key: 'meetings', label: '集会予定' },
    { key: 'personalAndReports', label: '個人消息・報告', isLongTextPriority: true },
    { key: 'notices', label: 'お知らせ', isLongTextPriority: true },
  ],
  page3: [
    { key: 'notices', label: 'お知らせ（続き）', isLongTextPriority: true },
    { key: 'anniversaries', label: '今週の記念日' },
    { key: 'offerings', label: '献金報告', isLongTextPriority: true },
    { key: 'meetingReports', label: '集会報告' },
  ],
  page4: [
    { key: 'nextWeek', label: '次週礼拝予告' },
    { key: 'sermonMemo', label: '説教メモ', isLongTextPriority: true },
    { key: 'worshipGuide', label: '礼拝・信仰案内', isLongTextPriority: true },
    { key: 'regularMeetings', label: '定例集会' },
  ],
}

export const ZERO_BLOCK_OFFSETS: BlockLayoutOffsets = {
  fontSizeOffsetPt: 0,
  lineHeightOffset: 0,
  paragraphSpacingOffsetPt: 0,
  sectionSpacingOffsetPt: 0,
}

export function createDefaultBlockOverrides(
  pageKey: PageKey,
): Record<string, BlockLayoutOffsets> {
  const result: Record<string, BlockLayoutOffsets> = {}
  for (const spec of PAGE_BLOCK_SPECS[pageKey]) {
    result[spec.key] = { ...ZERO_BLOCK_OFFSETS }
  }
  return result
}

export function cloneBlockOverrides(
  overrides: Record<string, BlockLayoutOffsets> | undefined,
  pageKey: PageKey,
): Record<string, BlockLayoutOffsets> {
  const result = createDefaultBlockOverrides(pageKey)
  if (!overrides) return result
  for (const spec of PAGE_BLOCK_SPECS[pageKey]) {
    const src = overrides[spec.key]
    if (src) {
      result[spec.key] = {
        fontSizeOffsetPt: src.fontSizeOffsetPt ?? 0,
        lineHeightOffset: src.lineHeightOffset ?? 0,
        paragraphSpacingOffsetPt: src.paragraphSpacingOffsetPt ?? 0,
        sectionSpacingOffsetPt: src.sectionSpacingOffsetPt ?? 0,
      }
    }
  }
  return result
}

export function isBlockOverrideModified(
  off?: Partial<BlockLayoutOffsets>,
): boolean {
  if (!off) return false
  return (
    Math.abs(off.fontSizeOffsetPt ?? 0) > 1e-6 ||
    Math.abs(off.lineHeightOffset ?? 0) > 1e-6 ||
    Math.abs(off.paragraphSpacingOffsetPt ?? 0) > 1e-6 ||
    Math.abs(off.sectionSpacingOffsetPt ?? 0) > 1e-6
  )
}

export const DEFAULT_DENSITY_BY_PAGE: Record<PageKey, PageDensitySettings> = {
  page1: {
    fontSizePt: BASE_FONT_SIZE_PT,
    lineHeight: 1.32,
    paragraphSpacingPt: 2.0,
    sectionSpacingPt: 5.0,
    blockOverrides: createDefaultBlockOverrides('page1'),
  },
  page2: {
    fontSizePt: BASE_FONT_SIZE_PT,
    lineHeight: 1.32,
    paragraphSpacingPt: 2.0,
    sectionSpacingPt: 5.0,
    blockOverrides: createDefaultBlockOverrides('page2'),
  },
  page3: {
    fontSizePt: BASE_FONT_SIZE_PT,
    lineHeight: 1.32,
    paragraphSpacingPt: 2.0,
    sectionSpacingPt: 5.0,
    blockOverrides: createDefaultBlockOverrides('page3'),
  },
  page4: {
    fontSizePt: BASE_FONT_SIZE_PT,
    lineHeight: 1.32,
    paragraphSpacingPt: 2.0,
    sectionSpacingPt: 5.0,
    blockOverrides: createDefaultBlockOverrides('page4'),
  },
}

export function cloneDefaultDensity(pageKey: PageKey): PageDensitySettings {
  const base = DEFAULT_DENSITY_BY_PAGE[pageKey]
  return {
    ...base,
    blockOverrides: createDefaultBlockOverrides(pageKey),
  }
}

function roundTo(val: number, decimals: number): number {
  const factor = 10 ** decimals
  return Math.round(val * factor) / factor
}

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val))
}

export interface EffectiveBlockLayout {
  fontSizePt: number
  lineHeight: number
  paragraphSpacingPt: number
  sectionSpacingPt: number
}

/**
 * Computes effective numeric layout values for a block (used by both CSS preview
 * and @media print PDF output).
 */
export function getEffectiveBlockLayout(
  density: PageDensitySettings,
  blockKey: string,
): EffectiveBlockLayout {
  const off = density.blockOverrides?.[blockKey] ?? ZERO_BLOCK_OFFSETS
  return {
    fontSizePt: roundTo(
      clamp(
        density.fontSizePt + (off.fontSizeOffsetPt ?? 0),
        EFFECTIVE_BLOCK_LIMITS.fontSizePt.min,
        EFFECTIVE_BLOCK_LIMITS.fontSizePt.max,
      ),
      1,
    ),
    lineHeight: roundTo(
      clamp(
        density.lineHeight + (off.lineHeightOffset ?? 0),
        EFFECTIVE_BLOCK_LIMITS.lineHeight.min,
        EFFECTIVE_BLOCK_LIMITS.lineHeight.max,
      ),
      2,
    ),
    paragraphSpacingPt: roundTo(
      clamp(
        density.paragraphSpacingPt + (off.paragraphSpacingOffsetPt ?? 0),
        EFFECTIVE_BLOCK_LIMITS.paragraphSpacingPt.min,
        EFFECTIVE_BLOCK_LIMITS.paragraphSpacingPt.max,
      ),
      2,
    ),
    sectionSpacingPt: roundTo(
      clamp(
        density.sectionSpacingPt + (off.sectionSpacingOffsetPt ?? 0),
        EFFECTIVE_BLOCK_LIMITS.sectionSpacingPt.min,
        EFFECTIVE_BLOCK_LIMITS.sectionSpacingPt.max,
      ),
      2,
    ),
  }
}

export function getBlockStyleVars(
  pageKey: PageKey,
  settings: PageDensitySettings,
): Record<string, string> {
  const vars: Record<string, string> = {}
  for (const spec of PAGE_BLOCK_SPECS[pageKey]) {
    const eff = getEffectiveBlockLayout(settings, spec.key)
    vars[`--block-font-${spec.key}`] = `${eff.fontSizePt}pt`
    vars[`--block-lh-${spec.key}`] = `${eff.lineHeight}`
    vars[`--block-pgap-${spec.key}`] = `${eff.paragraphSpacingPt}pt`
    vars[`--block-sgap-${spec.key}`] = `${eff.sectionSpacingPt}pt`
  }
  return vars
}

export function getBlockContainerStyle(blockKey: string): CSSProperties {
  return {
    fontSize: `var(--block-font-${blockKey}, var(--page-font-size))`,
    lineHeight: `var(--block-lh-${blockKey}, var(--page-line-height))`,
    '--page-p-gap': `var(--block-pgap-${blockKey})`,
    '--page-sec-gap': `var(--block-sgap-${blockKey})`,
  } as CSSProperties
}

export function applyDensityVarsToElement(
  el: HTMLElement,
  pageKey: PageKey,
  settings: PageDensitySettings,
): void {
  el.style.setProperty('--page-font-size', `${settings.fontSizePt}pt`)
  el.style.setProperty('--page-line-height', `${settings.lineHeight}`)
  el.style.setProperty('--page-p-gap', `${settings.paragraphSpacingPt}pt`)
  el.style.setProperty('--page-sec-gap', `${settings.sectionSpacingPt}pt`)
  const blockVars = getBlockStyleVars(pageKey, settings)
  for (const [varName, val] of Object.entries(blockVars)) {
    el.style.setProperty(varName, val)
  }
}

export function measurePageElements(
  contentBoxEl: HTMLElement,
  contentFlowEl: HTMLElement,
): PageMeasurement {
  const availableHeight = contentBoxEl.clientHeight
  const usedHeight = contentFlowEl.offsetHeight
  const overflowPx = Math.max(0, usedHeight - availableHeight)
  const occupancy = availableHeight > 0 ? usedHeight / availableHeight : 0

  return {
    usedHeight,
    availableHeight,
    occupancy,
    overflowPx,
    isOverflowing: usedHeight > availableHeight + 1,
  }
}

export interface AutoFitResult {
  next: PageDensitySettings
  status: 'fitted' | 'overflow-at-min' | 'already-optimal'
  measurement: PageMeasurement
}

/**
 * Automatically adjusts page-level density parameters and long-text block offsets
 * (spacing, line height, and font size) for a single A5 page.
 */
export function computeAutoFit(
  pageKey: PageKey,
  pageEl: HTMLElement,
  contentBoxEl: HTMLElement,
  contentFlowEl: HTMLElement,
  current: PageDensitySettings,
): AutoFitResult {
  const specs = PAGE_BLOCK_SPECS[pageKey]
  const prevInline: Record<string, string> = {
    '--page-font-size': pageEl.style.getPropertyValue('--page-font-size'),
    '--page-line-height': pageEl.style.getPropertyValue('--page-line-height'),
    '--page-p-gap': pageEl.style.getPropertyValue('--page-p-gap'),
    '--page-sec-gap': pageEl.style.getPropertyValue('--page-sec-gap'),
  }
  for (const spec of specs) {
    for (const prefix of ['font', 'lh', 'pgap', 'sgap']) {
      const varName = `--block-${prefix}-${spec.key}`
      prevInline[varName] = pageEl.style.getPropertyValue(varName)
    }
  }

  const measureWith = (s: PageDensitySettings): PageMeasurement => {
    applyDensityVarsToElement(pageEl, pageKey, s)
    return measurePageElements(contentBoxEl, contentFlowEl)
  }

  let candidate: PageDensitySettings = {
    ...current,
    blockOverrides: cloneBlockOverrides(current.blockOverrides, pageKey),
  }
  let m = measureWith(candidate)
  const safetyBufferPx = 2

  const isTooTall = (meas: PageMeasurement) =>
    meas.usedHeight > meas.availableHeight - safetyBufferPx

  if (isTooTall(m)) {
    // 1. Tighten page-wide spacing & line-height down to 1.18
    const firstShrinkPass: Array<{
      key: keyof Omit<PageDensitySettings, 'blockOverrides'>
      min: number
      step: number
      decimals: number
    }> = [
      { key: 'sectionSpacingPt', ...DENSITY_BOUNDS.sectionSpacingPt, decimals: 2 },
      { key: 'paragraphSpacingPt', ...DENSITY_BOUNDS.paragraphSpacingPt, decimals: 2 },
      {
        key: 'lineHeight',
        min: 1.18,
        step: DENSITY_BOUNDS.lineHeight.step,
        decimals: 2,
      },
    ]

    for (const item of firstShrinkPass) {
      while (isTooTall(m) && candidate[item.key] > item.min + 1e-6) {
        candidate = {
          ...candidate,
          [item.key]: roundTo(
            Math.max(item.min, candidate[item.key] - item.step),
            item.decimals,
          ),
        }
        m = measureWith(candidate)
      }
      if (!isTooTall(m)) break
    }

    // 2. Cooperatively tighten long-text priority blocks (paragraphSpacing -> lineHeight -> fontSize)
    if (isTooTall(m)) {
      const longTextSpecs = specs.filter((s) => s.isLongTextPriority)
      const blockShrinkSteps: Array<{
        field: keyof BlockLayoutOffsets
        minOffset: number
        step: number
        decimals: number
      }> = [
        { field: 'paragraphSpacingOffsetPt', minOffset: -1.5, step: 0.25, decimals: 2 },
        { field: 'lineHeightOffset', minOffset: -0.12, step: 0.02, decimals: 2 },
        { field: 'fontSizeOffsetPt', minOffset: -1.5, step: 0.5, decimals: 1 },
      ]

      for (const pass of blockShrinkSteps) {
        let changed = true
        while (isTooTall(m) && changed) {
          changed = false
          for (const spec of longTextSpecs) {
            if (!isTooTall(m)) break
            if (
              spec.onlyIfPresent &&
              !contentFlowEl.querySelector(`[data-block-key="${spec.key}"]`)
            ) {
              continue
            }
            const cur = candidate.blockOverrides[spec.key] ?? ZERO_BLOCK_OFFSETS
            if (cur[pass.field] > pass.minOffset + 1e-6) {
              candidate = {
                ...candidate,
                blockOverrides: {
                  ...candidate.blockOverrides,
                  [spec.key]: {
                    ...cur,
                    [pass.field]: roundTo(
                      Math.max(pass.minOffset, cur[pass.field] - pass.step),
                      pass.decimals,
                    ),
                  },
                },
              }
              m = measureWith(candidate)
              changed = true
            }
          }
        }
        if (!isTooTall(m)) break
      }
    }

    // 3. Final pass: lineHeight down to 1.12, then page-wide fontSizePt down to 8.0pt
    if (isTooTall(m)) {
      const finalShrinkPass: Array<{
        key: 'lineHeight' | 'fontSizePt'
        decimals: number
      }> = [
        { key: 'lineHeight', decimals: 2 },
        { key: 'fontSizePt', decimals: 1 },
      ]
      for (const item of finalShrinkPass) {
        const { min, step } = DENSITY_BOUNDS[item.key]
        while (isTooTall(m) && candidate[item.key] > min + 1e-6) {
          candidate = {
            ...candidate,
            [item.key]: roundTo(
              Math.max(min, candidate[item.key] - step),
              item.decimals,
            ),
          }
          m = measureWith(candidate)
        }
        if (!isTooTall(m)) break
      }
    }

    const finalMeasurement = measureWith(candidate)
    restoreInlineVars(pageEl, prevInline)
    return {
      next: candidate,
      status: isTooTall(finalMeasurement) ? 'overflow-at-min' : 'fitted',
      measurement: finalMeasurement,
    }
  }

  if (m.occupancy >= 0.88 && m.occupancy <= 0.95) {
    restoreInlineVars(pageEl, prevInline)
    return {
      next: candidate,
      status: 'already-optimal',
      measurement: m,
    }
  }

  if (m.occupancy < 0.88) {
    // Restore any negative block overrides back toward 0 first
    const restoreFields: Array<{
      field: keyof BlockLayoutOffsets
      step: number
      decimals: number
    }> = [
      { field: 'fontSizeOffsetPt', step: BLOCK_OVERRIDE_BOUNDS.fontSizeOffsetPt.step, decimals: 1 },
      { field: 'lineHeightOffset', step: BLOCK_OVERRIDE_BOUNDS.lineHeightOffset.step, decimals: 2 },
      { field: 'paragraphSpacingOffsetPt', step: BLOCK_OVERRIDE_BOUNDS.paragraphSpacingOffsetPt.step, decimals: 2 },
      { field: 'sectionSpacingOffsetPt', step: BLOCK_OVERRIDE_BOUNDS.sectionSpacingOffsetPt.step, decimals: 2 },
    ]

    for (const rf of restoreFields) {
      let restored = true
      while (m.occupancy < 0.91 && restored) {
        restored = false
        for (const spec of specs) {
          if (m.occupancy >= 0.91) break
          const cur = candidate.blockOverrides[spec.key] ?? ZERO_BLOCK_OFFSETS
          if (cur[rf.field] < -1e-6) {
            const trial: PageDensitySettings = {
              ...candidate,
              blockOverrides: {
                ...candidate.blockOverrides,
                [spec.key]: {
                  ...cur,
                  [rf.field]: roundTo(
                    Math.min(0, cur[rf.field] + rf.step),
                    rf.decimals,
                  ),
                },
              },
            }
            const trialMeas = measureWith(trial)
            if (!isTooTall(trialMeas) && trialMeas.occupancy <= 0.95) {
              candidate = trial
              m = trialMeas
              restored = true
            }
          }
        }
      }
    }

    // Restore shrunk fontSizePt back toward 11.0pt baseline if space permits
    while (
      candidate.fontSizePt < BASE_FONT_SIZE_PT - 1e-6 &&
      m.occupancy < 0.9
    ) {
      const trial: PageDensitySettings = {
        ...candidate,
        fontSizePt: roundTo(
          Math.min(
            BASE_FONT_SIZE_PT,
            candidate.fontSizePt + DENSITY_BOUNDS.fontSizePt.step,
          ),
          1,
        ),
      }
      const trialMeas = measureWith(trial)
      if (!isTooTall(trialMeas) && trialMeas.occupancy <= 0.95) {
        candidate = trial
        m = trialMeas
      } else {
        break
      }
    }

    const expandOrder: Array<
      keyof Omit<PageDensitySettings, 'fontSizePt' | 'blockOverrides'>
    > = ['sectionSpacingPt', 'paragraphSpacingPt', 'lineHeight']

    // Expand in gentle rounds so spacing & lineHeight grow harmoniously
    let changed = true
    let rounds = 0
    while (changed && m.occupancy < 0.92 && rounds < 60) {
      changed = false
      rounds += 1
      for (const key of expandOrder) {
        if (m.occupancy >= 0.92) break
        const { max, step } = DENSITY_BOUNDS[key]
        if (candidate[key] >= max - 1e-6) continue

        const trial: PageDensitySettings = {
          ...candidate,
          [key]: roundTo(Math.min(max, candidate[key] + step), 2),
        }
        const trialMeas = measureWith(trial)
        if (!isTooTall(trialMeas) && trialMeas.occupancy <= 0.95) {
          candidate = trial
          m = trialMeas
          changed = true
        }
      }
    }
  }

  const finalMeasurement = measureWith(candidate)
  restoreInlineVars(pageEl, prevInline)
  return {
    next: candidate,
    status: 'fitted',
    measurement: finalMeasurement,
  }
}

function restoreInlineVars(
  pageEl: HTMLElement,
  prev: Record<string, string>,
) {
  for (const [name, val] of Object.entries(prev)) {
    if (val) pageEl.style.setProperty(name, val)
    else pageEl.style.removeProperty(name)
  }
}
