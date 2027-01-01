import type { CSSProperties } from 'react'
import type {
  BlockLayoutOffsets,
  CustomDefaultsStore,
  CustomLayoutDefault,
  LongLabelStyle,
  NextWeekHymnsPsalmStyle,
  OfferingLabelStyle,
  OfferingLabelWidthMode,
  PageDensitySettings,
  PageKey,
  PageMeasurement,
  RegularMeeting,
  RegularMeetingItemTuning,
  RegularMeetingsColumns,
  RegularMeetingsStyle,
} from '../types/bulletin'

export const BASE_FONT_SIZE_PT = 11.0

export const DENSITY_BOUNDS = {
  fontSizePt: { min: 8.0, max: 13.0, step: 0.1 },
  lineHeight: { min: 1.12, max: 2.0, step: 0.02 },
  paragraphSpacingPt: { min: 0.5, max: 14.0, step: 0.25 },
  sectionSpacingPt: { min: 2.0, max: 24.0, step: 0.5 },
} as const

export const BLOCK_OVERRIDE_BOUNDS = {
  fontSizeOffsetPt: { min: -2.0, max: 2.0, step: 0.1 },
  lineHeightOffset: { min: -0.3, max: 0.3, step: 0.02 },
  paragraphSpacingOffsetPt: { min: -3.0, max: 4.0, step: 0.25 },
  sectionSpacingOffsetPt: { min: -4.0, max: 6.0, step: 0.5 },
} as const

export const EFFECTIVE_BLOCK_LIMITS = {
  fontSizePt: { min: 7.0, max: 15.0 },
  lineHeight: { min: 1.05, max: 2.3 },
  paragraphSpacingPt: { min: 0.25, max: 18.0 },
  sectionSpacingPt: { min: 1.0, max: 28.0 },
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

export const DEFAULT_OFFERING_4CHAR_LABEL_SCALE_X = 84
export const DEFAULT_OFFERING_4CHAR_LABEL_LETTER_SPACING_EM = -0.01
export const DEFAULT_OFFERING_4CHAR_LABEL_FONT_SIZE_EM = 0.9

export const OFFERING_LONG_LABEL_BOUNDS = {
  scaleX: { min: 45, max: 100, step: 1 },
  letterSpacingEm: { min: -0.15, max: 0.05, step: 0.01 },
} as const

export const OFFERING_ITEM_LABEL_BOUNDS = {
  scaleX: { min: 50, max: 100, step: 1 },
  letterSpacingEm: { min: -0.15, max: 0.05, step: 0.01 },
} as const

export const DEFAULT_BOTTOM_NOTE_OFFSET_Y = 0

export const BOTTOM_NOTE_OFFSET_Y_BOUNDS = {
  min: -5,
  max: 15,
  step: 0.5,
} as const

export function normalizeBottomNoteOffsetY(raw: unknown): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return DEFAULT_BOTTOM_NOTE_OFFSET_Y
  }
  return Math.min(
    BOTTOM_NOTE_OFFSET_Y_BOUNDS.max,
    Math.max(BOTTOM_NOTE_OFFSET_Y_BOUNDS.min, raw),
  )
}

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

export const DEFAULT_NEXT_WEEK_HYMNS_PSALM_STYLE: NextWeekHymnsPsalmStyle = {
  scaleX: 100,
  letterSpacingEm: 0,
  itemGapEm: 1.0,
}

export const NEXT_WEEK_HYMNS_PSALM_STYLE_BOUNDS = {
  scaleX: { min: 70, max: 100, step: 1 },
  letterSpacingEm: { min: -0.1, max: 0.1, step: 0.01 },
  itemGapEm: { min: 0.4, max: 2.5, step: 0.1 },
} as const

export function cloneDefaultNextWeekHymnsPsalmStyle(): NextWeekHymnsPsalmStyle {
  return { ...DEFAULT_NEXT_WEEK_HYMNS_PSALM_STYLE }
}

export function normalizeNextWeekHymnsPsalmStyle(
  raw: unknown,
  fallback: NextWeekHymnsPsalmStyle = DEFAULT_NEXT_WEEK_HYMNS_PSALM_STYLE,
): NextWeekHymnsPsalmStyle {
  const safeFallback: NextWeekHymnsPsalmStyle = {
    scaleX: roundTo(
      clamp(
        fallback.scaleX,
        NEXT_WEEK_HYMNS_PSALM_STYLE_BOUNDS.scaleX.min,
        NEXT_WEEK_HYMNS_PSALM_STYLE_BOUNDS.scaleX.max,
      ),
      0,
    ),
    letterSpacingEm: roundTo(
      clamp(
        fallback.letterSpacingEm,
        NEXT_WEEK_HYMNS_PSALM_STYLE_BOUNDS.letterSpacingEm.min,
        NEXT_WEEK_HYMNS_PSALM_STYLE_BOUNDS.letterSpacingEm.max,
      ),
      2,
    ),
    itemGapEm: roundTo(
      clamp(
        fallback.itemGapEm,
        NEXT_WEEK_HYMNS_PSALM_STYLE_BOUNDS.itemGapEm.min,
        NEXT_WEEK_HYMNS_PSALM_STYLE_BOUNDS.itemGapEm.max,
      ),
      1,
    ),
  }

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return safeFallback
  }
  const rec = raw as Partial<NextWeekHymnsPsalmStyle>
  return {
    scaleX:
      typeof rec.scaleX === 'number' && Number.isFinite(rec.scaleX)
        ? roundTo(
            clamp(
              rec.scaleX,
              NEXT_WEEK_HYMNS_PSALM_STYLE_BOUNDS.scaleX.min,
              NEXT_WEEK_HYMNS_PSALM_STYLE_BOUNDS.scaleX.max,
            ),
            0,
          )
        : safeFallback.scaleX,
    letterSpacingEm:
      typeof rec.letterSpacingEm === 'number' &&
      Number.isFinite(rec.letterSpacingEm)
        ? roundTo(
            clamp(
              rec.letterSpacingEm,
              NEXT_WEEK_HYMNS_PSALM_STYLE_BOUNDS.letterSpacingEm.min,
              NEXT_WEEK_HYMNS_PSALM_STYLE_BOUNDS.letterSpacingEm.max,
            ),
            2,
          )
        : safeFallback.letterSpacingEm,
    itemGapEm:
      typeof rec.itemGapEm === 'number' && Number.isFinite(rec.itemGapEm)
        ? roundTo(
            clamp(
              rec.itemGapEm,
              NEXT_WEEK_HYMNS_PSALM_STYLE_BOUNDS.itemGapEm.min,
              NEXT_WEEK_HYMNS_PSALM_STYLE_BOUNDS.itemGapEm.max,
            ),
            1,
          )
        : safeFallback.itemGapEm,
  }
}

export function isNextWeekHymnsPsalmStyleModified(
  style: NextWeekHymnsPsalmStyle,
  baseline: NextWeekHymnsPsalmStyle = DEFAULT_NEXT_WEEK_HYMNS_PSALM_STYLE,
): boolean {
  return (
    style.scaleX !== baseline.scaleX ||
    Math.abs(style.letterSpacingEm - baseline.letterSpacingEm) > 1e-6 ||
    Math.abs(style.itemGapEm - baseline.itemGapEm) > 1e-6
  )
}

export function getNextWeekHymnsPsalmInlineStyle(
  style: NextWeekHymnsPsalmStyle,
): CSSProperties {
  const scaleRatio = style.scaleX / 100
  const isScaled = Math.abs(scaleRatio - 1) > 1e-6
  return {
    whiteSpace: 'nowrap',
    columnGap: `${style.itemGapEm.toFixed(2)}em`,
    transformOrigin: 'left center',
    ...(isScaled ? { transform: `scaleX(${scaleRatio.toFixed(4)})` } : {}),
    ...(Math.abs(style.letterSpacingEm) > 1e-6
      ? { letterSpacing: `${style.letterSpacingEm.toFixed(3)}em` }
      : {}),
  }
}

export const DEFAULT_REGULAR_MEETINGS_COLUMNS: RegularMeetingsColumns = 1

export const DEFAULT_REGULAR_MEETINGS_STYLE: RegularMeetingsStyle = {
  fontSizeOffsetPt: 0,
  letterSpacingEm: 0,
  lineHeightOffset: 0,
  columnGapMm: 4.0,
  dayOffsetX: 0,
}

export const REGULAR_MEETINGS_STYLE_BOUNDS = {
  fontSizeOffsetPt: { min: -3.5, max: 2.0, step: 0.1 },
  letterSpacingEm: { min: -0.1, max: 0.1, step: 0.01 },
  lineHeightOffset: { min: -0.3, max: 0.5, step: 0.02 },
  columnGapMm: { min: 1.0, max: 12.0, step: 0.5 },
  dayOffsetX: { min: -3.0, max: 3.0, step: 0.1 },
} as const

export function cloneDefaultRegularMeetingsStyle(): RegularMeetingsStyle {
  return { ...DEFAULT_REGULAR_MEETINGS_STYLE }
}

export function normalizeRegularMeetingsColumns(
  raw: unknown,
  fallback: RegularMeetingsColumns = DEFAULT_REGULAR_MEETINGS_COLUMNS,
): RegularMeetingsColumns {
  if (raw === 2 || raw === '2') return 2
  if (raw === 1 || raw === '1') return 1
  return fallback
}

export function normalizeRegularMeetingsStyle(
  raw: unknown,
  fallback: RegularMeetingsStyle = DEFAULT_REGULAR_MEETINGS_STYLE,
): RegularMeetingsStyle {
  const safeFallback: RegularMeetingsStyle = {
    fontSizeOffsetPt: roundTo(
      clamp(
        fallback.fontSizeOffsetPt,
        REGULAR_MEETINGS_STYLE_BOUNDS.fontSizeOffsetPt.min,
        REGULAR_MEETINGS_STYLE_BOUNDS.fontSizeOffsetPt.max,
      ),
      1,
    ),
    letterSpacingEm: roundTo(
      clamp(
        fallback.letterSpacingEm,
        REGULAR_MEETINGS_STYLE_BOUNDS.letterSpacingEm.min,
        REGULAR_MEETINGS_STYLE_BOUNDS.letterSpacingEm.max,
      ),
      2,
    ),
    lineHeightOffset: roundTo(
      clamp(
        fallback.lineHeightOffset,
        REGULAR_MEETINGS_STYLE_BOUNDS.lineHeightOffset.min,
        REGULAR_MEETINGS_STYLE_BOUNDS.lineHeightOffset.max,
      ),
      2,
    ),
    columnGapMm: roundTo(
      clamp(
        fallback.columnGapMm,
        REGULAR_MEETINGS_STYLE_BOUNDS.columnGapMm.min,
        REGULAR_MEETINGS_STYLE_BOUNDS.columnGapMm.max,
      ),
      1,
    ),
    dayOffsetX: normalizeRegularMeetingDayOffsetX(fallback.dayOffsetX),
  }

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return safeFallback
  }
  const rec = raw as Partial<RegularMeetingsStyle>
  return {
    fontSizeOffsetPt:
      typeof rec.fontSizeOffsetPt === 'number' &&
      Number.isFinite(rec.fontSizeOffsetPt)
        ? roundTo(
            clamp(
              rec.fontSizeOffsetPt,
              REGULAR_MEETINGS_STYLE_BOUNDS.fontSizeOffsetPt.min,
              REGULAR_MEETINGS_STYLE_BOUNDS.fontSizeOffsetPt.max,
            ),
            1,
          )
        : safeFallback.fontSizeOffsetPt,
    letterSpacingEm:
      typeof rec.letterSpacingEm === 'number' &&
      Number.isFinite(rec.letterSpacingEm)
        ? roundTo(
            clamp(
              rec.letterSpacingEm,
              REGULAR_MEETINGS_STYLE_BOUNDS.letterSpacingEm.min,
              REGULAR_MEETINGS_STYLE_BOUNDS.letterSpacingEm.max,
            ),
            2,
          )
        : safeFallback.letterSpacingEm,
    lineHeightOffset:
      typeof rec.lineHeightOffset === 'number' &&
      Number.isFinite(rec.lineHeightOffset)
        ? roundTo(
            clamp(
              rec.lineHeightOffset,
              REGULAR_MEETINGS_STYLE_BOUNDS.lineHeightOffset.min,
              REGULAR_MEETINGS_STYLE_BOUNDS.lineHeightOffset.max,
            ),
            2,
          )
        : safeFallback.lineHeightOffset,
    columnGapMm:
      typeof rec.columnGapMm === 'number' && Number.isFinite(rec.columnGapMm)
        ? roundTo(
            clamp(
              rec.columnGapMm,
              REGULAR_MEETINGS_STYLE_BOUNDS.columnGapMm.min,
              REGULAR_MEETINGS_STYLE_BOUNDS.columnGapMm.max,
            ),
            1,
          )
        : safeFallback.columnGapMm,
    dayOffsetX:
      typeof rec.dayOffsetX === 'number' && Number.isFinite(rec.dayOffsetX)
        ? normalizeRegularMeetingDayOffsetX(rec.dayOffsetX)
        : safeFallback.dayOffsetX,
  }
}

export const REGULAR_MEETINGS_ITEM_GRID_TEMPLATE =
  'auto minmax(0, 1fr) auto 3.15em'

export const DEFAULT_REGULAR_MEETING_NAME_LETTER_SPACING_EM = 0

export const REGULAR_MEETING_NAME_LETTER_SPACING_BOUNDS = {
  min: -0.15,
  max: 0.3,
  step: 0.01,
} as const

export const REGULAR_MEETING_NON_NUMERIC_TIME_LETTER_SPACING_EM = -0.04

export const DEFAULT_REGULAR_MEETING_NAME_SCALE_X = 100

export const REGULAR_MEETING_NAME_SCALE_X_BOUNDS = {
  min: 65,
  max: 110,
  step: 1,
} as const

export const DEFAULT_REGULAR_MEETING_DAY_OFFSET_X_MM = 0

export const REGULAR_MEETING_DAY_OFFSET_X_BOUNDS = {
  min: -3.0,
  max: 3.0,
  step: 0.1,
} as const

export function normalizeRegularMeetingNameLetterSpacing(raw: unknown): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return DEFAULT_REGULAR_MEETING_NAME_LETTER_SPACING_EM
  }
  const clamped = roundTo(
    clamp(
      raw,
      REGULAR_MEETING_NAME_LETTER_SPACING_BOUNDS.min,
      REGULAR_MEETING_NAME_LETTER_SPACING_BOUNDS.max,
    ),
    2,
  )
  return Math.abs(clamped) < 1e-6 ? 0 : clamped
}

export function normalizeRegularMeetingNameScaleX(raw: unknown): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return DEFAULT_REGULAR_MEETING_NAME_SCALE_X
  }
  return roundTo(
    clamp(
      raw,
      REGULAR_MEETING_NAME_SCALE_X_BOUNDS.min,
      REGULAR_MEETING_NAME_SCALE_X_BOUNDS.max,
    ),
    0,
  )
}

export function normalizeRegularMeetingDayOffsetX(raw: unknown): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return DEFAULT_REGULAR_MEETING_DAY_OFFSET_X_MM
  }
  const clamped = roundTo(
    clamp(
      raw,
      REGULAR_MEETING_DAY_OFFSET_X_BOUNDS.min,
      REGULAR_MEETING_DAY_OFFSET_X_BOUNDS.max,
    ),
    1,
  )
  return Math.abs(clamped) < 1e-6 ? 0 : clamped
}

export function getRegularMeetingNameInlineStyle(
  baseLetterSpacingEm: number,
  nameLetterSpacing?: number,
  nameScaleX?: number,
): CSSProperties | undefined {
  const itemLs = normalizeRegularMeetingNameLetterSpacing(nameLetterSpacing)
  const scaleX = normalizeRegularMeetingNameScaleX(nameScaleX)
  const hasLs = Math.abs(itemLs) > 1e-6
  const isScaled = scaleX !== DEFAULT_REGULAR_MEETING_NAME_SCALE_X
  if (!hasLs && !isScaled) return undefined

  return {
    ...(hasLs
      ? { letterSpacing: `${(baseLetterSpacingEm + itemLs).toFixed(3)}em` }
      : {}),
    ...(isScaled
      ? {
          display: 'inline-block',
          whiteSpace: 'nowrap',
          transformOrigin: 'left center',
          transform: `scaleX(${(scaleX / 100).toFixed(4)})`,
        }
      : {}),
  }
}

export function getRegularMeetingDayInlineStyle(
  baseLetterSpacingEm: number,
  baseDayOffsetX: number,
  dayLetterSpacing?: number,
  dayScaleX?: number,
  dayOffsetX?: number,
): CSSProperties | undefined {
  const itemLs = normalizeRegularMeetingNameLetterSpacing(dayLetterSpacing)
  const scaleX = normalizeRegularMeetingNameScaleX(dayScaleX)
  const totalOffsetX = roundTo(
    normalizeRegularMeetingDayOffsetX(baseDayOffsetX) +
      normalizeRegularMeetingDayOffsetX(dayOffsetX),
    1,
  )
  const hasLs = Math.abs(itemLs) > 1e-6
  const isScaled = scaleX !== DEFAULT_REGULAR_MEETING_NAME_SCALE_X
  const hasOffset = Math.abs(totalOffsetX) > 1e-6
  if (!hasLs && !isScaled && !hasOffset) return undefined

  const transforms: string[] = []
  if (hasOffset) {
    transforms.push(`translateX(${totalOffsetX.toFixed(1)}mm)`)
  }
  if (isScaled) {
    transforms.push(`scaleX(${(scaleX / 100).toFixed(4)})`)
  }

  return {
    ...(hasLs
      ? { letterSpacing: `${(baseLetterSpacingEm + itemLs).toFixed(3)}em` }
      : {}),
    ...(transforms.length > 0
      ? {
          display: 'inline-block',
          whiteSpace: 'nowrap',
          transformOrigin: 'right center',
          transform: transforms.join(' '),
        }
      : {}),
  }
}

export function getRegularMeetingTimeInlineStyle(
  baseLetterSpacingEm: number,
  isNonNumericTime: boolean,
  timeLetterSpacing?: number,
  timeScaleX?: number,
): CSSProperties | undefined {
  const itemLs = normalizeRegularMeetingNameLetterSpacing(timeLetterSpacing)
  const scaleX = normalizeRegularMeetingNameScaleX(timeScaleX)
  const nonNumericAdj = isNonNumericTime
    ? REGULAR_MEETING_NON_NUMERIC_TIME_LETTER_SPACING_EM
    : 0
  const hasLs = Math.abs(itemLs) > 1e-6 || isNonNumericTime
  const isScaled = scaleX !== DEFAULT_REGULAR_MEETING_NAME_SCALE_X
  if (!hasLs && !isScaled) return undefined

  return {
    ...(hasLs
      ? {
          letterSpacing: `${(baseLetterSpacingEm + nonNumericAdj + itemLs).toFixed(3)}em`,
        }
      : {}),
    ...(isScaled
      ? {
          display: 'inline-block',
          whiteSpace: 'nowrap',
          transformOrigin: 'right center',
          transform: `scaleX(${(scaleX / 100).toFixed(4)})`,
        }
      : {}),
  }
}

export const DEFAULT_REGULAR_MEETING_ITEM_TUNING: RegularMeetingItemTuning = {
  nameLetterSpacing: 0,
  nameScaleX: 100,
  dayLetterSpacing: 0,
  dayScaleX: 100,
  dayOffsetX: 0,
  timeLetterSpacing: 0,
  timeScaleX: 100,
}

export function extractRegularMeetingItemTuning(
  rm: Partial<RegularMeeting>,
): RegularMeetingItemTuning {
  return {
    nameLetterSpacing: normalizeRegularMeetingNameLetterSpacing(
      rm.nameLetterSpacing,
    ),
    nameScaleX: normalizeRegularMeetingNameScaleX(rm.nameScaleX),
    dayLetterSpacing: normalizeRegularMeetingNameLetterSpacing(
      rm.dayLetterSpacing,
    ),
    dayScaleX: normalizeRegularMeetingNameScaleX(rm.dayScaleX),
    dayOffsetX: normalizeRegularMeetingDayOffsetX(rm.dayOffsetX),
    timeLetterSpacing: normalizeRegularMeetingNameLetterSpacing(
      rm.timeLetterSpacing,
    ),
    timeScaleX: normalizeRegularMeetingNameScaleX(rm.timeScaleX),
  }
}

export function isRegularMeetingItemModifiedAgainstDefault(
  rm: RegularMeeting,
  baseline: RegularMeetingItemTuning = DEFAULT_REGULAR_MEETING_ITEM_TUNING,
): boolean {
  const cur = extractRegularMeetingItemTuning(rm)
  return (
    Math.abs(cur.nameLetterSpacing - baseline.nameLetterSpacing) > 1e-6 ||
    cur.nameScaleX !== baseline.nameScaleX ||
    Math.abs(cur.dayLetterSpacing - baseline.dayLetterSpacing) > 1e-6 ||
    cur.dayScaleX !== baseline.dayScaleX ||
    Math.abs(cur.dayOffsetX - baseline.dayOffsetX) > 1e-6 ||
    Math.abs(cur.timeLetterSpacing - baseline.timeLetterSpacing) > 1e-6 ||
    cur.timeScaleX !== baseline.timeScaleX
  )
}

export function isRegularMeetingItemModified(rm: RegularMeeting): boolean {
  return isRegularMeetingItemModifiedAgainstDefault(
    rm,
    DEFAULT_REGULAR_MEETING_ITEM_TUNING,
  )
}

export function isNonNumericRegularMeetingTime(formattedTime: string): boolean {
  const trimmed = formattedTime.trim()
  return trimmed.length > 0 && !/[0-9]/.test(trimmed)
}

export function normalizeRegularMeetings(
  raw: unknown,
  fallback: RegularMeeting[],
): RegularMeeting[] {
  const normalizeItem = (
    rec: Partial<RegularMeeting>,
    idx: number,
  ): RegularMeeting => ({
    id: typeof rec.id === 'string' && rec.id ? rec.id : `rm-${idx + 1}`,
    name: typeof rec.name === 'string' ? rec.name : '',
    day: typeof rec.day === 'string' ? rec.day : '',
    time: typeof rec.time === 'string' ? rec.time : '',
    nameLetterSpacing: normalizeRegularMeetingNameLetterSpacing(
      rec.nameLetterSpacing,
    ),
    nameScaleX: normalizeRegularMeetingNameScaleX(rec.nameScaleX),
    dayLetterSpacing: normalizeRegularMeetingNameLetterSpacing(
      rec.dayLetterSpacing,
    ),
    dayScaleX: normalizeRegularMeetingNameScaleX(rec.dayScaleX),
    dayOffsetX: normalizeRegularMeetingDayOffsetX(rec.dayOffsetX),
    timeLetterSpacing: normalizeRegularMeetingNameLetterSpacing(
      rec.timeLetterSpacing,
    ),
    timeScaleX: normalizeRegularMeetingNameScaleX(rec.timeScaleX),
  })

  if (!Array.isArray(raw)) {
    return fallback.map((rm, idx) => normalizeItem(rm, idx))
  }
  return raw.map((item, idx) => {
    const rec =
      item && typeof item === 'object' && !Array.isArray(item)
        ? (item as Partial<RegularMeeting>)
        : {}
    return normalizeItem(rec, idx)
  })
}

export function moveRegularMeetingItem(
  items: RegularMeeting[],
  index: number,
  delta: -1 | 1,
): RegularMeeting[] {
  const target = index + delta
  if (
    index < 0 ||
    index >= items.length ||
    target < 0 ||
    target >= items.length
  ) {
    return items
  }
  const next = [...items]
  const [moved] = next.splice(index, 1)
  next.splice(target, 0, moved)
  return next
}

export function isRegularMeetingsStyleModified(
  style: RegularMeetingsStyle,
  baseline: RegularMeetingsStyle = DEFAULT_REGULAR_MEETINGS_STYLE,
): boolean {
  return (
    Math.abs(style.fontSizeOffsetPt - baseline.fontSizeOffsetPt) > 1e-6 ||
    Math.abs(style.letterSpacingEm - baseline.letterSpacingEm) > 1e-6 ||
    Math.abs(style.lineHeightOffset - baseline.lineHeightOffset) > 1e-6 ||
    Math.abs(style.columnGapMm - baseline.columnGapMm) > 1e-6 ||
    Math.abs(style.dayOffsetX - baseline.dayOffsetX) > 1e-6
  )
}

export function getRegularMeetingsListInlineStyle(
  style: RegularMeetingsStyle,
  columns: RegularMeetingsColumns,
): CSSProperties {
  const next: CSSProperties = {
    gridTemplateColumns:
      columns === 2 ? 'repeat(2, minmax(0, 1fr))' : 'minmax(0, 1fr)',
  }
  if (Math.abs(style.fontSizeOffsetPt) > 1e-6) {
    const sign = style.fontSizeOffsetPt > 0 ? '+' : '-'
    next.fontSize = `calc(1em ${sign} ${Math.abs(style.fontSizeOffsetPt).toFixed(1)}pt)`
  }
  if (Math.abs(style.letterSpacingEm) > 1e-6) {
    next.letterSpacing = `${style.letterSpacingEm.toFixed(3)}em`
  }
  if (Math.abs(style.lineHeightOffset) > 1e-6) {
    const sign = style.lineHeightOffset > 0 ? '+' : '-'
    next.lineHeight = `calc(var(--block-lh-regularMeetings, var(--page-line-height, 1.32)) ${sign} ${Math.abs(style.lineHeightOffset).toFixed(2)})`
  }
  if (columns === 2) {
    next.columnGap = `${style.columnGapMm.toFixed(1)}mm`
  }
  return next
}

export function computeRegularMeetingsColumnTrackWidths(
  items: RegularMeeting[],
  columns: RegularMeetingsColumns,
  letterSpacingEm = 0,
  formatTime: (time: string) => string = (t) => t,
): Array<{ dayMinWidthEm: number; timeMinWidthEm: number }> {
  const groupCount = columns === 2 ? 2 : 1
  const groups = Array.from({ length: groupCount }, () => ({
    dayMinWidthEm: 0,
    timeMinWidthEm: 0,
  }))

  const measure = (raw: string): number => {
    const trimmed = raw.trim()
    if (!trimmed) return 0
    const w =
      estimateTextWidthEm(trimmed) + Array.from(trimmed).length * letterSpacingEm
    return roundTo(Math.max(0.5, w), 2)
  }

  items.forEach((rm, idx) => {
    const g = groups[columns === 2 ? idx % 2 : 0]
    const dayW = measure(rm.day)
    const timeW = measure(formatTime(rm.time))
    if (dayW > g.dayMinWidthEm) g.dayMinWidthEm = dayW
    if (timeW > g.timeMinWidthEm) g.timeMinWidthEm = timeW
  })

  return groups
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

export const DEFAULT_MEETING_LETTER_SPACING_EM = 0

export const MEETING_LETTER_SPACING_BOUNDS = {
  min: -0.12,
  max: 0.05,
  step: 0.01,
} as const

export function normalizeMeetingLetterSpacing(raw: unknown): number | undefined {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return undefined
  }
  const clamped = roundTo(
    clamp(raw, MEETING_LETTER_SPACING_BOUNDS.min, MEETING_LETTER_SPACING_BOUNDS.max),
    2,
  )
  return Math.abs(clamped) < 1e-6 ? undefined : clamped
}

export function getEffectiveMeetingLetterSpacing(raw?: number): number {
  return normalizeMeetingLetterSpacing(raw) ?? DEFAULT_MEETING_LETTER_SPACING_EM
}

export function isMeetingLetterSpacingModified(raw?: number): boolean {
  return normalizeMeetingLetterSpacing(raw) !== undefined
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
 * 献金報告の種別ラベル内の実質文字数（空白・外側括弧を除く）を返す。
 */
export function getOfferingLabelCharCount(label: string): number {
  const clean = label.replace(/[\s\u3000]+/g, '')
  const parenMatch = clean.match(/^[（(]([\s\S]*)[）)]$/)
  const inner = parenMatch ? parenMatch[1] : clean
  return Array.from(inner).length
}

/**
 * 献金報告の種別ラベルが「長め（実質4文字以上）」かを判定する。
 * 2〜3文字（（誕　生）、（受　洗）、（特別）、（感謝祭）等）は false を返す。
 */
export function isLongOfferingLabel(fullLabel: string): boolean {
  return getOfferingLabelCharCount(fullLabel) >= 4
}

export interface ResolvedOfferingLabelStyle {
  widthMode: OfferingLabelWidthMode
  scaleX: number
  letterSpacingEm: number
  fontSizeEm: number
  charCount: number
}

export function getDefaultOfferingLabelStyle(
  label: string,
  sectionLongStyle?: LongLabelStyle,
): ResolvedOfferingLabelStyle {
  const charCount = getOfferingLabelCharCount(label)
  if (charCount <= 3) {
    return {
      widthMode: 'fixed',
      scaleX: 100,
      letterSpacingEm: 0,
      fontSizeEm: 1,
      charCount,
    }
  }
  if (charCount === 4) {
    return {
      widthMode: 'fixed',
      scaleX: DEFAULT_OFFERING_4CHAR_LABEL_SCALE_X,
      letterSpacingEm: DEFAULT_OFFERING_4CHAR_LABEL_LETTER_SPACING_EM,
      fontSizeEm: DEFAULT_OFFERING_4CHAR_LABEL_FONT_SIZE_EM,
      charCount,
    }
  }
  return {
    widthMode: 'fixed',
    scaleX: sectionLongStyle?.scaleX ?? DEFAULT_OFFERING_LONG_LABEL_SCALE_X,
    letterSpacingEm:
      sectionLongStyle?.letterSpacingEm ??
      DEFAULT_OFFERING_LONG_LABEL_LETTER_SPACING_EM,
    fontSizeEm: 1,
    charCount,
  }
}

export function normalizeOfferingLabelStyle(
  raw: unknown,
): OfferingLabelStyle | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return undefined
  }
  const rec = raw as {
    widthMode?: unknown
    scaleX?: unknown
    letterSpacingEm?: unknown
  }
  const hasValidMode = rec.widthMode === 'free' || rec.widthMode === 'fixed'
  const hasScaleX = typeof rec.scaleX === 'number' && Number.isFinite(rec.scaleX)
  const hasLetterSpacing =
    typeof rec.letterSpacingEm === 'number' &&
    Number.isFinite(rec.letterSpacingEm)
  if (!hasValidMode && !hasScaleX && !hasLetterSpacing) {
    return undefined
  }
  const widthMode: OfferingLabelWidthMode =
    rec.widthMode === 'free' ? 'free' : 'fixed'
  const fallbackScaleX =
    widthMode === 'free' ? 100 : DEFAULT_OFFERING_LONG_LABEL_SCALE_X
  const fallbackLetterSpacing =
    widthMode === 'free' ? 0 : DEFAULT_OFFERING_LONG_LABEL_LETTER_SPACING_EM

  const scaleX = roundTo(
    clamp(
      hasScaleX ? (rec.scaleX as number) : fallbackScaleX,
      OFFERING_ITEM_LABEL_BOUNDS.scaleX.min,
      OFFERING_ITEM_LABEL_BOUNDS.scaleX.max,
    ),
    0,
  )
  const letterSpacingEm = roundTo(
    clamp(
      hasLetterSpacing
        ? (rec.letterSpacingEm as number)
        : fallbackLetterSpacing,
      OFFERING_ITEM_LABEL_BOUNDS.letterSpacingEm.min,
      OFFERING_ITEM_LABEL_BOUNDS.letterSpacingEm.max,
    ),
    2,
  )
  return { widthMode, scaleX, letterSpacingEm }
}

export function resolveOfferingLabelStyle(
  label: string,
  override?: OfferingLabelStyle,
  sectionLongStyle?: LongLabelStyle,
): ResolvedOfferingLabelStyle {
  const def = getDefaultOfferingLabelStyle(label, sectionLongStyle)
  if (!override) return def
  if (override.widthMode === 'free') {
    return {
      widthMode: 'free',
      scaleX: 100,
      letterSpacingEm: roundTo(
        clamp(
          Number.isFinite(override.letterSpacingEm)
            ? override.letterSpacingEm
            : 0,
          OFFERING_ITEM_LABEL_BOUNDS.letterSpacingEm.min,
          OFFERING_ITEM_LABEL_BOUNDS.letterSpacingEm.max,
        ),
        2,
      ),
      fontSizeEm: 1,
      charCount: def.charCount,
    }
  }
  return {
    widthMode: 'fixed',
    scaleX: roundTo(
      clamp(
        Number.isFinite(override.scaleX) ? override.scaleX : def.scaleX,
        OFFERING_ITEM_LABEL_BOUNDS.scaleX.min,
        OFFERING_ITEM_LABEL_BOUNDS.scaleX.max,
      ),
      0,
    ),
    letterSpacingEm: roundTo(
      clamp(
        Number.isFinite(override.letterSpacingEm)
          ? override.letterSpacingEm
          : def.letterSpacingEm,
        OFFERING_ITEM_LABEL_BOUNDS.letterSpacingEm.min,
        OFFERING_ITEM_LABEL_BOUNDS.letterSpacingEm.max,
      ),
      2,
    ),
    fontSizeEm: def.fontSizeEm,
    charCount: def.charCount,
  }
}

export function isOfferingLabelStyleModified(
  label: string,
  override?: OfferingLabelStyle,
  sectionLongStyle?: LongLabelStyle,
): boolean {
  if (!override) return false
  const def = getDefaultOfferingLabelStyle(label, sectionLongStyle)
  return (
    override.widthMode !== def.widthMode ||
    override.scaleX !== def.scaleX ||
    Math.abs(override.letterSpacingEm - def.letterSpacingEm) > 1e-6
  )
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
  const usedHeight = Math.max(
    contentFlowEl.offsetHeight,
    contentFlowEl.scrollHeight,
  )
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

export interface AutoFitTargetRange {
  minOptimalOccupancy: number
  expandTriggerOccupancy: number
  expandTargetOccupancy: number
  maxTargetOccupancy: number
}

export const AUTO_FIT_TARGETS: Record<PageKey, AutoFitTargetRange> = {
  page1: {
    minOptimalOccupancy: 0.88,
    expandTriggerOccupancy: 0.88,
    expandTargetOccupancy: 0.92,
    maxTargetOccupancy: 0.95,
  },
  page2: {
    minOptimalOccupancy: 0.88,
    expandTriggerOccupancy: 0.88,
    expandTargetOccupancy: 0.92,
    maxTargetOccupancy: 0.95,
  },
  page3: {
    minOptimalOccupancy: 0.88,
    expandTriggerOccupancy: 0.88,
    expandTargetOccupancy: 0.92,
    maxTargetOccupancy: 0.95,
  },
  page4: {
    minOptimalOccupancy: 0.9,
    expandTriggerOccupancy: 0.92,
    expandTargetOccupancy: 0.94,
    maxTargetOccupancy: 0.95,
  },
}

export interface AutoFitResult {
  next: PageDensitySettings
  status: 'fitted' | 'overflow-at-min' | 'already-optimal' | 'at-max'
  measurement: PageMeasurement
}

function areDensitiesEqual(
  a: PageDensitySettings,
  b: PageDensitySettings,
  specs: PageBlockSpec[],
): boolean {
  if (
    Math.abs(a.fontSizePt - b.fontSizePt) > 1e-6 ||
    Math.abs(a.lineHeight - b.lineHeight) > 1e-6 ||
    Math.abs(a.paragraphSpacingPt - b.paragraphSpacingPt) > 1e-6 ||
    Math.abs(a.sectionSpacingPt - b.sectionSpacingPt) > 1e-6
  ) {
    return false
  }
  for (const spec of specs) {
    const ao = a.blockOverrides?.[spec.key] ?? ZERO_BLOCK_OFFSETS
    const bo = b.blockOverrides?.[spec.key] ?? ZERO_BLOCK_OFFSETS
    if (
      Math.abs(ao.fontSizeOffsetPt - bo.fontSizeOffsetPt) > 1e-6 ||
      Math.abs(ao.lineHeightOffset - bo.lineHeightOffset) > 1e-6 ||
      Math.abs(ao.paragraphSpacingOffsetPt - bo.paragraphSpacingOffsetPt) >
        1e-6 ||
      Math.abs(ao.sectionSpacingOffsetPt - bo.sectionSpacingOffsetPt) > 1e-6
    ) {
      return false
    }
  }
  return true
}

/**
 * Automatically adjusts ONLY vertical spacing parameters (section spacing,
 * paragraph/item spacing, and line height). Font sizes (page-level and
 * block-level), letter-spacing, horizontal scale (scaleX), and horizontal
 * offsets are strictly preserved and never modified.
 */
export function computeAutoFit(
  pageKey: PageKey,
  pageEl: HTMLElement,
  contentBoxEl: HTMLElement,
  contentFlowEl: HTMLElement,
  current: PageDensitySettings,
  customDefaults?: CustomDefaultsStore,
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

  // Strictly preserve current font sizes (page-level and per-block offsets)
  const fixedPageFont = current.fontSizePt
  const fixedBlockFontOffsets: Record<string, number> = {}
  for (const spec of specs) {
    fixedBlockFontOffsets[spec.key] =
      current.blockOverrides?.[spec.key]?.fontSizeOffsetPt ?? 0
  }

  const target = AUTO_FIT_TARGETS[pageKey]
  const factoryPage = DEFAULT_DENSITY_BY_PAGE[pageKey]
  const savedPage = customDefaults?.pages?.[pageKey]
  const pageBase: CustomLayoutDefault = savedPage
    ? { ...savedPage }
    : {
        fontSizePt: factoryPage.fontSizePt,
        lineHeight: factoryPage.lineHeight,
        paragraphSpacingPt: factoryPage.paragraphSpacingPt,
        sectionSpacingPt: factoryPage.sectionSpacingPt,
      }

  const blockBases: Record<string, CustomLayoutDefault> = {}
  for (const spec of specs) {
    const savedBlock = customDefaults?.blocks?.[`${pageKey}.${spec.key}`]
    blockBases[spec.key] = savedBlock ? { ...savedBlock } : { ...pageBase }
  }

  const makeScaledCandidate = (
    secScale: number,
    pScale: number,
    lhScale: number,
  ): PageDensitySettings => {
    const pageLh = roundTo(
      clamp(
        pageBase.lineHeight * lhScale,
        DENSITY_BOUNDS.lineHeight.min,
        pageBase.lineHeight,
      ),
      2,
    )
    const pageP = roundTo(
      clamp(
        pageBase.paragraphSpacingPt * pScale,
        DENSITY_BOUNDS.paragraphSpacingPt.min,
        pageBase.paragraphSpacingPt,
      ),
      2,
    )
    const pageSec = roundTo(
      clamp(
        pageBase.sectionSpacingPt * secScale,
        DENSITY_BOUNDS.sectionSpacingPt.min,
        pageBase.sectionSpacingPt,
      ),
      2,
    )

    const blockOverrides: Record<string, BlockLayoutOffsets> = {}
    for (const spec of specs) {
      const b = blockBases[spec.key]
      const targetLh = roundTo(
        clamp(
          b.lineHeight * lhScale,
          EFFECTIVE_BLOCK_LIMITS.lineHeight.min,
          b.lineHeight,
        ),
        2,
      )
      const targetP = roundTo(
        clamp(
          b.paragraphSpacingPt * pScale,
          EFFECTIVE_BLOCK_LIMITS.paragraphSpacingPt.min,
          b.paragraphSpacingPt,
        ),
        2,
      )
      const targetSec = roundTo(
        clamp(
          b.sectionSpacingPt * secScale,
          EFFECTIVE_BLOCK_LIMITS.sectionSpacingPt.min,
          b.sectionSpacingPt,
        ),
        2,
      )
      blockOverrides[spec.key] = {
        fontSizeOffsetPt: fixedBlockFontOffsets[spec.key],
        lineHeightOffset: roundTo(targetLh - pageLh, 2),
        paragraphSpacingOffsetPt: roundTo(targetP - pageP, 2),
        sectionSpacingOffsetPt: roundTo(targetSec - pageSec, 2),
      }
    }

    return {
      fontSizePt: fixedPageFont,
      lineHeight: pageLh,
      paragraphSpacingPt: pageP,
      sectionSpacingPt: pageSec,
      blockOverrides,
    }
  }

  const baseline = makeScaledCandidate(1, 1, 1)
  const mBase = measureWith(baseline)
  if (mBase.availableHeight <= 0) {
    restoreInlineVars(pageEl, prevInline)
    return {
      next: current,
      status: 'already-optimal',
      measurement: mBase,
    }
  }
  const safetyBufferPx = 2

  const isTooTall = (meas: PageMeasurement) =>
    meas.usedHeight > meas.availableHeight - safetyBufferPx

  if (isTooTall(mBase)) {
    const MAX_SHRINK_ITERATIONS = 30
    const MAX_RELAX_ROUNDS = 30
    const floorTo3 = (val: number) => Math.floor(val * 1000) / 1000
    const minSecScale = floorTo3(
      Math.min(
        0.4,
        DENSITY_BOUNDS.sectionSpacingPt.min /
          Math.max(0.01, pageBase.sectionSpacingPt),
      ),
    )
    const minPScale = floorTo3(
      Math.min(
        0.25,
        DENSITY_BOUNDS.paragraphSpacingPt.min /
          Math.max(0.01, pageBase.paragraphSpacingPt),
      ),
    )
    const minLhScale = floorTo3(
      Math.min(
        0.84,
        DENSITY_BOUNDS.lineHeight.min / Math.max(0.01, pageBase.lineHeight),
      ),
    )

    let secScale = 1.0
    let pScale = 1.0
    let lhScale = 1.0
    let candidate = baseline
    let m = mBase

    // 1. Shrink sectionSpacing proportionally down to allowed minimum
    for (
      let iter = 0;
      iter < MAX_SHRINK_ITERATIONS &&
      isTooTall(m) &&
      secScale > minSecScale + 1e-6;
      iter += 1
    ) {
      const nextScale = roundTo(Math.max(minSecScale, secScale - 0.05), 3)
      if (nextScale >= secScale - 1e-6) break
      const nextCandidate = makeScaledCandidate(nextScale, pScale, lhScale)
      if (areDensitiesEqual(nextCandidate, candidate, specs)) break
      secScale = nextScale
      candidate = nextCandidate
      m = measureWith(candidate)
    }

    // 2. Shrink paragraphSpacing proportionally down to allowed minimum
    for (
      let iter = 0;
      iter < MAX_SHRINK_ITERATIONS &&
      isTooTall(m) &&
      pScale > minPScale + 1e-6;
      iter += 1
    ) {
      const nextScale = roundTo(Math.max(minPScale, pScale - 0.05), 3)
      if (nextScale >= pScale - 1e-6) break
      const nextCandidate = makeScaledCandidate(secScale, nextScale, lhScale)
      if (areDensitiesEqual(nextCandidate, candidate, specs)) break
      pScale = nextScale
      candidate = nextCandidate
      m = measureWith(candidate)
    }

    // 3. Shrink lineHeight proportionally down to 0.89
    for (
      let iter = 0;
      iter < MAX_SHRINK_ITERATIONS && isTooTall(m) && lhScale > 0.89 + 1e-6;
      iter += 1
    ) {
      const nextScale = roundTo(Math.max(0.89, lhScale - 0.015), 3)
      if (nextScale >= lhScale - 1e-6) break
      const nextCandidate = makeScaledCandidate(secScale, pScale, nextScale)
      if (areDensitiesEqual(nextCandidate, candidate, specs)) break
      lhScale = nextScale
      candidate = nextCandidate
      m = measureWith(candidate)
    }

    // 4. Shrink lineHeight further down to allowed minimum (no font-size fallback!)
    for (
      let iter = 0;
      iter < MAX_SHRINK_ITERATIONS &&
      isTooTall(m) &&
      lhScale > minLhScale + 1e-6;
      iter += 1
    ) {
      const nextScale = roundTo(Math.max(minLhScale, lhScale - 0.015), 3)
      if (nextScale >= lhScale - 1e-6) break
      const nextCandidate = makeScaledCandidate(secScale, pScale, nextScale)
      if (areDensitiesEqual(nextCandidate, candidate, specs)) break
      lhScale = nextScale
      candidate = nextCandidate
      m = measureWith(candidate)
    }

    // 5. Gentle relaxation (up to 1.0 ceiling) if shrinkage left excess slack
    const relaxTarget = Math.max(0.91, target.expandTriggerOccupancy)
    if (!isTooTall(m) && m.occupancy < relaxTarget) {
      let relaxed = true
      let rounds = 0
      while (relaxed && m.occupancy < relaxTarget && rounds < MAX_RELAX_ROUNDS) {
        relaxed = false
        rounds += 1
        const steps: Array<{
          canGrow: () => boolean
          trialScales: () => [number, number, number]
          apply: () => void
        }> = [
          {
            canGrow: () => secScale < 1.0 - 1e-6,
            trialScales: () => [
              roundTo(Math.min(1.0, secScale + 0.05), 3),
              pScale,
              lhScale,
            ],
            apply: () => {
              secScale = roundTo(Math.min(1.0, secScale + 0.05), 3)
            },
          },
          {
            canGrow: () => pScale < 1.0 - 1e-6,
            trialScales: () => [
              secScale,
              roundTo(Math.min(1.0, pScale + 0.05), 3),
              lhScale,
            ],
            apply: () => {
              pScale = roundTo(Math.min(1.0, pScale + 0.05), 3)
            },
          },
          {
            canGrow: () => lhScale < 1.0 - 1e-6,
            trialScales: () => [
              secScale,
              pScale,
              roundTo(Math.min(1.0, lhScale + 0.015), 3),
            ],
            apply: () => {
              lhScale = roundTo(Math.min(1.0, lhScale + 0.015), 3)
            },
          },
        ]

        for (const s of steps) {
          if (m.occupancy >= relaxTarget) break
          if (!s.canGrow()) continue
          const [ts, tp, tl] = s.trialScales()
          const trial = makeScaledCandidate(ts, tp, tl)
          if (areDensitiesEqual(trial, candidate, specs)) continue
          const trialMeas = measureWith(trial)
          if (
            !isTooTall(trialMeas) &&
            trialMeas.occupancy <= target.maxTargetOccupancy
          ) {
            s.apply()
            candidate = trial
            m = trialMeas
            relaxed = true
          }
        }
      }
    }

    const finalMeasurement = measureWith(candidate)
    restoreInlineVars(pageEl, prevInline)
    return {
      next: candidate,
      status: isTooTall(finalMeasurement)
        ? 'overflow-at-min'
        : areDensitiesEqual(candidate, current, specs) &&
            finalMeasurement.occupancy >= target.minOptimalOccupancy - 1e-6
          ? 'already-optimal'
          : 'fitted',
      measurement: finalMeasurement,
    }
  }

  let candidate = baseline
  let m = mBase
  const MAX_EXPAND_ROUNDS = 60
  const expandOrder: Array<
    keyof Omit<PageDensitySettings, 'fontSizePt' | 'blockOverrides'>
  > = ['sectionSpacingPt', 'paragraphSpacingPt', 'lineHeight']

  if (m.occupancy < target.expandTriggerOccupancy) {
    let changed = true
    let rounds = 0
    while (
      changed &&
      m.occupancy < target.expandTargetOccupancy &&
      rounds < MAX_EXPAND_ROUNDS
    ) {
      changed = false
      rounds += 1
      for (const key of expandOrder) {
        if (m.occupancy >= target.expandTargetOccupancy) break
        const { max, step } = DENSITY_BOUNDS[key]
        if (candidate[key] >= max - 1e-6) continue

        const nextPageVal = roundTo(Math.min(max, candidate[key] + step), 2)
        if (nextPageVal <= candidate[key] + 1e-6) continue
        const nextOverrides: Record<string, BlockLayoutOffsets> = {
          ...candidate.blockOverrides,
        }
        const trialBase: PageDensitySettings = {
          ...candidate,
          [key]: nextPageVal,
          blockOverrides: nextOverrides,
        }
        // Protect regularMeetings internal lineHeight/paragraphSpacing on page4
        // while allowing its outer sectionSpacingPt margin to grow with the page
        if (pageKey === 'page4' && nextOverrides.regularMeetings) {
          const rb = blockBases.regularMeetings
          nextOverrides.regularMeetings = {
            ...nextOverrides.regularMeetings,
            fontSizeOffsetPt: fixedBlockFontOffsets.regularMeetings,
            lineHeightOffset: roundTo(rb.lineHeight - trialBase.lineHeight, 2),
            paragraphSpacingOffsetPt: roundTo(
              rb.paragraphSpacingPt - trialBase.paragraphSpacingPt,
              2,
            ),
          }
        }

        if (areDensitiesEqual(trialBase, candidate, specs)) continue
        const trialMeas = measureWith(trialBase)
        if (
          !isTooTall(trialMeas) &&
          trialMeas.occupancy <= target.maxTargetOccupancy
        ) {
          candidate = trialBase
          m = trialMeas
          changed = true
        }
      }
    }
  }

  const finalMeasurement = measureWith(candidate)
  restoreInlineVars(pageEl, prevInline)

  const reachedExpandLimit = expandOrder.every(
    (key) => candidate[key] >= DENSITY_BOUNDS[key].max - 1e-6,
  )
  const isBelowOptimal =
    finalMeasurement.occupancy < target.minOptimalOccupancy - 1e-6

  let status: AutoFitResult['status']
  if (
    isBelowOptimal &&
    (reachedExpandLimit || areDensitiesEqual(candidate, current, specs))
  ) {
    status = 'at-max'
  } else if (areDensitiesEqual(candidate, current, specs)) {
    status = 'already-optimal'
  } else {
    status = 'fitted'
  }

  return {
    next: candidate,
    status,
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
