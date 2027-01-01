import type {
  CustomDefaultsStore,
  CustomLayoutDefault,
  LeaderLineStyle,
  LongLabelStyle,
  NextWeekHymnsPsalmStyle,
  PageDensitySettings,
  PageKey,
  RegularMeeting,
  RegularMeetingItemTuning,
  RegularMeetingsColumns,
  RegularMeetingsDefaultPreset,
  RegularMeetingsStyle,
  ServiceTitleStyle,
  ServiceTitleStyleKey,
} from '../types/bulletin'
import {
  DEFAULT_DENSITY_BY_PAGE,
  DEFAULT_NEXT_WEEK_HYMNS_PSALM_STYLE,
  DEFAULT_OFFERING_LONG_LABEL_LETTER_SPACING_EM,
  DEFAULT_OFFERING_LONG_LABEL_SCALE_X,
  DEFAULT_REGULAR_MEETING_ITEM_TUNING,
  DEFAULT_REGULAR_MEETINGS_COLUMNS,
  DEFAULT_REGULAR_MEETINGS_STYLE,
  DEFAULT_SERVICE_TITLE_STYLE,
  DENSITY_BOUNDS,
  EFFECTIVE_BLOCK_LIMITS,
  extractRegularMeetingItemTuning,
  getDefaultLongLabelStyle,
  getEffectiveBlockLayout,
  LONG_LABEL_BOUNDS,
  NEXT_WEEK_HYMNS_PSALM_STYLE_BOUNDS,
  normalizeRegularMeetings,
  normalizeRegularMeetingsColumns,
  OFFERING_LONG_LABEL_BOUNDS,
  PAGE_BLOCK_SPECS,
  REGULAR_MEETINGS_STYLE_BOUNDS,
  SERVICE_TITLE_STYLE_BOUNDS,
} from './autoFit'
import {
  LEGACY_CUSTOM_DEFAULTS_KEY,
  UI_CUSTOM_DEFAULTS_KEY,
} from './uiStorage'

export const CUSTOM_DEFAULTS_STORAGE_KEY = UI_CUSTOM_DEFAULTS_KEY

function roundTo(val: number, decimals: number): number {
  const factor = 10 ** decimals
  return Math.round(val * factor) / factor
}

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val))
}

function sanitizeLayoutDefault(
  raw: unknown,
  limits: {
    fontSizePt: { min: number; max: number }
    lineHeight: { min: number; max: number }
    paragraphSpacingPt: { min: number; max: number }
    sectionSpacingPt: { min: number; max: number }
  },
): CustomLayoutDefault | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Partial<CustomLayoutDefault>
  if (
    typeof r.fontSizePt !== 'number' ||
    !Number.isFinite(r.fontSizePt) ||
    typeof r.lineHeight !== 'number' ||
    !Number.isFinite(r.lineHeight) ||
    typeof r.paragraphSpacingPt !== 'number' ||
    !Number.isFinite(r.paragraphSpacingPt) ||
    typeof r.sectionSpacingPt !== 'number' ||
    !Number.isFinite(r.sectionSpacingPt)
  ) {
    return null
  }
  return {
    fontSizePt: roundTo(clamp(r.fontSizePt, limits.fontSizePt.min, limits.fontSizePt.max), 1),
    lineHeight: roundTo(clamp(r.lineHeight, limits.lineHeight.min, limits.lineHeight.max), 2),
    paragraphSpacingPt: roundTo(
      clamp(
        r.paragraphSpacingPt,
        limits.paragraphSpacingPt.min,
        limits.paragraphSpacingPt.max,
      ),
      2,
    ),
    sectionSpacingPt: roundTo(
      clamp(
        r.sectionSpacingPt,
        limits.sectionSpacingPt.min,
        limits.sectionSpacingPt.max,
      ),
      2,
    ),
  }
}

function sanitizeServiceTitleStyle(raw: unknown): ServiceTitleStyle | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Partial<ServiceTitleStyle>
  if (
    typeof r.scaleX !== 'number' ||
    !Number.isFinite(r.scaleX) ||
    typeof r.letterSpacingEm !== 'number' ||
    !Number.isFinite(r.letterSpacingEm) ||
    typeof r.fontSizeOffsetPt !== 'number' ||
    !Number.isFinite(r.fontSizeOffsetPt)
  ) {
    return null
  }
  return {
    scaleX: roundTo(
      clamp(
        r.scaleX,
        SERVICE_TITLE_STYLE_BOUNDS.scaleX.min,
        SERVICE_TITLE_STYLE_BOUNDS.scaleX.max,
      ),
      0,
    ),
    letterSpacingEm: roundTo(
      clamp(
        r.letterSpacingEm,
        SERVICE_TITLE_STYLE_BOUNDS.letterSpacingEm.min,
        SERVICE_TITLE_STYLE_BOUNDS.letterSpacingEm.max,
      ),
      2,
    ),
    fontSizeOffsetPt: roundTo(
      clamp(
        r.fontSizeOffsetPt,
        SERVICE_TITLE_STYLE_BOUNDS.fontSizeOffsetPt.min,
        SERVICE_TITLE_STYLE_BOUNDS.fontSizeOffsetPt.max,
      ),
      1,
    ),
  }
}

function sanitizeNextWeekHymnsPsalmStyle(
  raw: unknown,
): NextWeekHymnsPsalmStyle | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const r = raw as Partial<NextWeekHymnsPsalmStyle>
  if (
    typeof r.scaleX !== 'number' ||
    !Number.isFinite(r.scaleX) ||
    typeof r.letterSpacingEm !== 'number' ||
    !Number.isFinite(r.letterSpacingEm) ||
    typeof r.itemGapEm !== 'number' ||
    !Number.isFinite(r.itemGapEm)
  ) {
    return null
  }
  return {
    scaleX: roundTo(
      clamp(
        r.scaleX,
        NEXT_WEEK_HYMNS_PSALM_STYLE_BOUNDS.scaleX.min,
        NEXT_WEEK_HYMNS_PSALM_STYLE_BOUNDS.scaleX.max,
      ),
      0,
    ),
    letterSpacingEm: roundTo(
      clamp(
        r.letterSpacingEm,
        NEXT_WEEK_HYMNS_PSALM_STYLE_BOUNDS.letterSpacingEm.min,
        NEXT_WEEK_HYMNS_PSALM_STYLE_BOUNDS.letterSpacingEm.max,
      ),
      2,
    ),
    itemGapEm: roundTo(
      clamp(
        r.itemGapEm,
        NEXT_WEEK_HYMNS_PSALM_STYLE_BOUNDS.itemGapEm.min,
        NEXT_WEEK_HYMNS_PSALM_STYLE_BOUNDS.itemGapEm.max,
      ),
      1,
    ),
  }
}

function sanitizeRegularMeetingsStyle(
  raw: unknown,
): RegularMeetingsStyle | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const r = raw as Partial<RegularMeetingsStyle>
  if (
    typeof r.fontSizeOffsetPt !== 'number' ||
    !Number.isFinite(r.fontSizeOffsetPt) ||
    typeof r.letterSpacingEm !== 'number' ||
    !Number.isFinite(r.letterSpacingEm) ||
    typeof r.lineHeightOffset !== 'number' ||
    !Number.isFinite(r.lineHeightOffset) ||
    typeof r.columnGapMm !== 'number' ||
    !Number.isFinite(r.columnGapMm)
  ) {
    return null
  }
  return {
    fontSizeOffsetPt: roundTo(
      clamp(
        r.fontSizeOffsetPt,
        REGULAR_MEETINGS_STYLE_BOUNDS.fontSizeOffsetPt.min,
        REGULAR_MEETINGS_STYLE_BOUNDS.fontSizeOffsetPt.max,
      ),
      1,
    ),
    letterSpacingEm: roundTo(
      clamp(
        r.letterSpacingEm,
        REGULAR_MEETINGS_STYLE_BOUNDS.letterSpacingEm.min,
        REGULAR_MEETINGS_STYLE_BOUNDS.letterSpacingEm.max,
      ),
      2,
    ),
    lineHeightOffset: roundTo(
      clamp(
        r.lineHeightOffset,
        REGULAR_MEETINGS_STYLE_BOUNDS.lineHeightOffset.min,
        REGULAR_MEETINGS_STYLE_BOUNDS.lineHeightOffset.max,
      ),
      2,
    ),
    columnGapMm: roundTo(
      clamp(
        r.columnGapMm,
        REGULAR_MEETINGS_STYLE_BOUNDS.columnGapMm.min,
        REGULAR_MEETINGS_STYLE_BOUNDS.columnGapMm.max,
      ),
      1,
    ),
    dayOffsetX:
      typeof r.dayOffsetX === 'number' && Number.isFinite(r.dayOffsetX)
        ? (() => {
            const clamped = roundTo(
              clamp(
                r.dayOffsetX,
                REGULAR_MEETINGS_STYLE_BOUNDS.dayOffsetX.min,
                REGULAR_MEETINGS_STYLE_BOUNDS.dayOffsetX.max,
              ),
              1,
            )
            return Math.abs(clamped) < 1e-6 ? 0 : clamped
          })()
        : 0,
  }
}

function sanitizeRegularMeetingsPreset(
  raw: unknown,
): RegularMeetingsDefaultPreset | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const r = raw as Partial<RegularMeetingsDefaultPreset>
  const style = sanitizeRegularMeetingsStyle(r.style)
  if (!style) return null
  return {
    style,
    columns: normalizeRegularMeetingsColumns(
      r.columns,
      DEFAULT_REGULAR_MEETINGS_COLUMNS,
    ),
    position: r.position === 'top' ? 'top' : 'bottom',
    labelStyle: r.labelStyle === 'vertical' ? 'vertical' : 'stacked',
    items: Array.isArray(r.items) ? normalizeRegularMeetings(r.items, []) : [],
  }
}

function sanitizeLongLabelStyle(
  raw: unknown,
  bounds: {
    scaleX: { min: number; max: number }
    letterSpacingEm: { min: number; max: number }
  },
): LongLabelStyle | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Partial<LongLabelStyle>
  if (
    typeof r.scaleX !== 'number' ||
    !Number.isFinite(r.scaleX) ||
    typeof r.letterSpacingEm !== 'number' ||
    !Number.isFinite(r.letterSpacingEm)
  ) {
    return null
  }
  return {
    scaleX: roundTo(clamp(r.scaleX, bounds.scaleX.min, bounds.scaleX.max), 0),
    letterSpacingEm: roundTo(
      clamp(
        r.letterSpacingEm,
        bounds.letterSpacingEm.min,
        bounds.letterSpacingEm.max,
      ),
      2,
    ),
  }
}

export function createEmptyCustomDefaults(): CustomDefaultsStore {
  return { version: 1 }
}

export function getBlockDefaultId(pageKey: PageKey, blockKey: string): string {
  return `${pageKey}.${blockKey}`
}

export function loadCustomDefaults(): CustomDefaultsStore {
  if (typeof localStorage === 'undefined') {
    return createEmptyCustomDefaults()
  }
  try {
    let rawText = localStorage.getItem(CUSTOM_DEFAULTS_STORAGE_KEY)
    let migratedFromLegacy = false
    if (!rawText) {
      const legacyText = localStorage.getItem(LEGACY_CUSTOM_DEFAULTS_KEY)
      if (!legacyText) return createEmptyCustomDefaults()
      rawText = legacyText
      migratedFromLegacy = true
    }
    const raw = JSON.parse(rawText) as Record<string, unknown> | null
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      if (migratedFromLegacy) {
        try {
          localStorage.removeItem(LEGACY_CUSTOM_DEFAULTS_KEY)
        } catch {
          // Ignore cleanup errors
        }
      }
      return createEmptyCustomDefaults()
    }

    const store: CustomDefaultsStore = { version: 1 }

    if (raw.pages && typeof raw.pages === 'object' && !Array.isArray(raw.pages)) {
      const pages: Partial<Record<PageKey, CustomLayoutDefault>> = {}
      for (const pk of ['page1', 'page2', 'page3', 'page4'] as PageKey[]) {
        const sanitized = sanitizeLayoutDefault(
          (raw.pages as Record<string, unknown>)[pk],
          DENSITY_BOUNDS,
        )
        if (sanitized) pages[pk] = sanitized
      }
      if (Object.keys(pages).length > 0) store.pages = pages
    }

    if (raw.blocks && typeof raw.blocks === 'object' && !Array.isArray(raw.blocks)) {
      const blocks: Record<string, CustomLayoutDefault> = {}
      for (const [k, v] of Object.entries(raw.blocks as Record<string, unknown>)) {
        const sanitized = sanitizeLayoutDefault(v, EFFECTIVE_BLOCK_LIMITS)
        if (sanitized) blocks[k] = sanitized
      }
      if (Object.keys(blocks).length > 0) store.blocks = blocks
    }

    if (
      raw.serviceTitleStyles &&
      typeof raw.serviceTitleStyles === 'object' &&
      !Array.isArray(raw.serviceTitleStyles)
    ) {
      const sts: Partial<Record<ServiceTitleStyleKey, ServiceTitleStyle>> = {}
      for (const key of [
        'page1.serviceTitleStyle',
        'page1.scriptureStyle',
        'page4.serviceTitleStyle',
      ] as ServiceTitleStyleKey[]) {
        const sanitized = sanitizeServiceTitleStyle(
          (raw.serviceTitleStyles as Record<string, unknown>)[key],
        )
        if (sanitized) sts[key] = sanitized
      }
      if (Object.keys(sts).length > 0) store.serviceTitleStyles = sts
    }

    const sanitizedNextWeekHymnsPsalm = sanitizeNextWeekHymnsPsalmStyle(
      raw.nextWeekHymnsPsalmStyle,
    )
    if (sanitizedNextWeekHymnsPsalm) {
      store.nextWeekHymnsPsalmStyle = sanitizedNextWeekHymnsPsalm
    }

    const sanitizedRegularMeetingsStyle = sanitizeRegularMeetingsStyle(
      raw.regularMeetingsStyle,
    )
    if (sanitizedRegularMeetingsStyle) {
      store.regularMeetingsStyle = sanitizedRegularMeetingsStyle
    }

    const sanitizedRegularMeetingsPreset = sanitizeRegularMeetingsPreset(
      raw.regularMeetingsPreset,
    )
    if (sanitizedRegularMeetingsPreset) {
      store.regularMeetingsPreset = sanitizedRegularMeetingsPreset
      if (!store.regularMeetingsStyle) {
        store.regularMeetingsStyle = { ...sanitizedRegularMeetingsPreset.style }
      }
    }

    if (
      raw.leaderLineStyle === 'none' ||
      raw.leaderLineStyle === 'dotted' ||
      raw.leaderLineStyle === 'solid'
    ) {
      store.leaderLineStyle = raw.leaderLineStyle
    }

    if (
      raw.longLabelOverrides &&
      typeof raw.longLabelOverrides === 'object' &&
      !Array.isArray(raw.longLabelOverrides)
    ) {
      const ll: Record<string, LongLabelStyle> = {}
      for (const [k, v] of Object.entries(
        raw.longLabelOverrides as Record<string, unknown>,
      )) {
        const sanitized = sanitizeLongLabelStyle(v, LONG_LABEL_BOUNDS)
        if (sanitized) ll[k] = sanitized
      }
      if (Object.keys(ll).length > 0) store.longLabelOverrides = ll
    }

    const sanitizedOffering = sanitizeLongLabelStyle(
      raw.offeringLongLabel,
      OFFERING_LONG_LABEL_BOUNDS,
    )
    if (sanitizedOffering) {
      store.offeringLongLabel = sanitizedOffering
    }

    if (migratedFromLegacy) {
      try {
        localStorage.setItem(CUSTOM_DEFAULTS_STORAGE_KEY, JSON.stringify(store))
        localStorage.removeItem(LEGACY_CUSTOM_DEFAULTS_KEY)
      } catch {
        // Ignore migration write/cleanup errors
      }
    }

    return store
  } catch {
    return createEmptyCustomDefaults()
  }
}

export function saveCustomDefaults(store: CustomDefaultsStore): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(CUSTOM_DEFAULTS_STORAGE_KEY, JSON.stringify(store))
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function clearCustomDefaults(): CustomDefaultsStore {
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.removeItem(CUSTOM_DEFAULTS_STORAGE_KEY)
      localStorage.removeItem(LEGACY_CUSTOM_DEFAULTS_KEY)
    } catch {
      // Ignore storage removal errors cleanly
    }
  }
  return createEmptyCustomDefaults()
}

export function hasAnyCustomDefaults(store?: CustomDefaultsStore): boolean {
  if (!store) return false
  return Boolean(
    (store.pages && Object.keys(store.pages).length > 0) ||
      (store.blocks && Object.keys(store.blocks).length > 0) ||
      (store.serviceTitleStyles &&
        Object.keys(store.serviceTitleStyles).length > 0) ||
      store.nextWeekHymnsPsalmStyle !== undefined ||
      store.regularMeetingsStyle !== undefined ||
      store.regularMeetingsPreset !== undefined ||
      store.leaderLineStyle !== undefined ||
      (store.longLabelOverrides &&
        Object.keys(store.longLabelOverrides).length > 0) ||
      store.offeringLongLabel !== undefined,
  )
}

export function hasCustomPageDefault(
  store: CustomDefaultsStore | undefined,
  pageKey: PageKey,
): boolean {
  return Boolean(store?.pages?.[pageKey])
}

export function hasCustomBlockDefault(
  store: CustomDefaultsStore | undefined,
  pageKey: PageKey,
  blockKey: string,
): boolean {
  return Boolean(store?.blocks?.[getBlockDefaultId(pageKey, blockKey)])
}

export function getEffectivePageDefault(
  pageKey: PageKey,
  store?: CustomDefaultsStore,
): CustomLayoutDefault {
  const saved = store?.pages?.[pageKey]
  if (saved) return { ...saved }
  const def = DEFAULT_DENSITY_BY_PAGE[pageKey]
  return {
    fontSizePt: def.fontSizePt,
    lineHeight: def.lineHeight,
    paragraphSpacingPt: def.paragraphSpacingPt,
    sectionSpacingPt: def.sectionSpacingPt,
  }
}

export function getEffectiveBlockDefault(
  pageKey: PageKey,
  blockKey: string,
  store?: CustomDefaultsStore,
): CustomLayoutDefault {
  const saved = store?.blocks?.[getBlockDefaultId(pageKey, blockKey)]
  if (saved) return { ...saved }
  return getEffectivePageDefault(pageKey, store)
}

export function getBlockEditorBaseline(
  pageKey: PageKey,
  blockKey: string,
  density: PageDensitySettings,
  store?: CustomDefaultsStore,
): CustomLayoutDefault {
  const saved = store?.blocks?.[getBlockDefaultId(pageKey, blockKey)]
  if (saved) return { ...saved }
  return {
    fontSizePt: density.fontSizePt,
    lineHeight: density.lineHeight,
    paragraphSpacingPt: density.paragraphSpacingPt,
    sectionSpacingPt: density.sectionSpacingPt,
  }
}

export function buildBaselineDensityForPage(
  pageKey: PageKey,
  store?: CustomDefaultsStore,
): PageDensitySettings {
  const pageBase = getEffectivePageDefault(pageKey, store)
  const blockOverrides: PageDensitySettings['blockOverrides'] = {}
  for (const spec of PAGE_BLOCK_SPECS[pageKey]) {
    const b = getEffectiveBlockDefault(pageKey, spec.key, store)
    blockOverrides[spec.key] = {
      fontSizeOffsetPt: roundTo(b.fontSizePt - pageBase.fontSizePt, 1),
      lineHeightOffset: roundTo(b.lineHeight - pageBase.lineHeight, 2),
      paragraphSpacingOffsetPt: roundTo(
        b.paragraphSpacingPt - pageBase.paragraphSpacingPt,
        2,
      ),
      sectionSpacingOffsetPt: roundTo(
        b.sectionSpacingPt - pageBase.sectionSpacingPt,
        2,
      ),
    }
  }
  return {
    ...pageBase,
    blockOverrides,
  }
}

export function isBlockLayoutModified(
  pageKey: PageKey,
  blockKey: string,
  density: PageDensitySettings,
  store?: CustomDefaultsStore,
): boolean {
  const effective = getEffectiveBlockLayout(density, blockKey)
  const baseline = getBlockEditorBaseline(pageKey, blockKey, density, store)
  return (
    Math.abs(effective.fontSizePt - baseline.fontSizePt) > 1e-6 ||
    Math.abs(effective.lineHeight - baseline.lineHeight) > 1e-6 ||
    Math.abs(effective.paragraphSpacingPt - baseline.paragraphSpacingPt) >
      1e-6 ||
    Math.abs(effective.sectionSpacingPt - baseline.sectionSpacingPt) > 1e-6
  )
}

export function getEffectiveServiceTitleDefault(
  key: ServiceTitleStyleKey,
  store?: CustomDefaultsStore,
): ServiceTitleStyle {
  const saved = store?.serviceTitleStyles?.[key]
  return saved ? { ...saved } : { ...DEFAULT_SERVICE_TITLE_STYLE }
}

export function isServiceTitleModifiedAgainstDefault(
  style: ServiceTitleStyle,
  def: ServiceTitleStyle,
): boolean {
  return (
    style.scaleX !== def.scaleX ||
    Math.abs(style.letterSpacingEm - def.letterSpacingEm) > 1e-6 ||
    Math.abs(style.fontSizeOffsetPt - def.fontSizeOffsetPt) > 1e-6
  )
}

export function getEffectiveNextWeekHymnsPsalmDefault(
  store?: CustomDefaultsStore,
): NextWeekHymnsPsalmStyle {
  return store?.nextWeekHymnsPsalmStyle
    ? { ...store.nextWeekHymnsPsalmStyle }
    : { ...DEFAULT_NEXT_WEEK_HYMNS_PSALM_STYLE }
}

export function isNextWeekHymnsPsalmStyleModifiedAgainstDefault(
  style: NextWeekHymnsPsalmStyle,
  def: NextWeekHymnsPsalmStyle,
): boolean {
  return (
    style.scaleX !== def.scaleX ||
    Math.abs(style.letterSpacingEm - def.letterSpacingEm) > 1e-6 ||
    Math.abs(style.itemGapEm - def.itemGapEm) > 1e-6
  )
}

export function hasCustomRegularMeetingsDefault(
  store?: CustomDefaultsStore,
): boolean {
  return Boolean(store?.regularMeetingsPreset || store?.regularMeetingsStyle)
}

export function getEffectiveRegularMeetingsStyleDefault(
  store?: CustomDefaultsStore,
): RegularMeetingsStyle {
  if (store?.regularMeetingsPreset?.style) {
    return { ...store.regularMeetingsPreset.style }
  }
  return store?.regularMeetingsStyle
    ? { ...store.regularMeetingsStyle }
    : { ...DEFAULT_REGULAR_MEETINGS_STYLE }
}

export function getEffectiveRegularMeetingsLayoutDefault(
  store?: CustomDefaultsStore,
): {
  columns: RegularMeetingsColumns
  position: 'bottom' | 'top'
  labelStyle: 'stacked' | 'vertical'
} {
  if (store?.regularMeetingsPreset) {
    return {
      columns: store.regularMeetingsPreset.columns,
      position: store.regularMeetingsPreset.position,
      labelStyle: store.regularMeetingsPreset.labelStyle,
    }
  }
  return {
    columns: DEFAULT_REGULAR_MEETINGS_COLUMNS,
    position: 'bottom',
    labelStyle: 'stacked',
  }
}

export function findSavedRegularMeetingDefaultItem(
  rm: Pick<RegularMeeting, 'id' | 'name'>,
  store?: CustomDefaultsStore,
): RegularMeeting | undefined {
  const items = store?.regularMeetingsPreset?.items
  if (!items || items.length === 0) return undefined
  const byId = items.find((item) => item.id === rm.id)
  if (byId) return byId
  const trimmedName = rm.name.trim()
  if (trimmedName) {
    return items.find((item) => item.name.trim() === trimmedName)
  }
  return undefined
}

export function getEffectiveRegularMeetingItemTuningDefault(
  rm: Pick<RegularMeeting, 'id' | 'name'>,
  store?: CustomDefaultsStore,
): RegularMeetingItemTuning {
  const matched = findSavedRegularMeetingDefaultItem(rm, store)
  return matched
    ? extractRegularMeetingItemTuning(matched)
    : { ...DEFAULT_REGULAR_MEETING_ITEM_TUNING }
}

export function isRegularMeetingsStyleModifiedAgainstDefault(
  style: RegularMeetingsStyle,
  def: RegularMeetingsStyle,
): boolean {
  return (
    Math.abs(style.fontSizeOffsetPt - def.fontSizeOffsetPt) > 1e-6 ||
    Math.abs(style.letterSpacingEm - def.letterSpacingEm) > 1e-6 ||
    Math.abs(style.lineHeightOffset - def.lineHeightOffset) > 1e-6 ||
    Math.abs(style.columnGapMm - def.columnGapMm) > 1e-6 ||
    Math.abs(style.dayOffsetX - def.dayOffsetX) > 1e-6
  )
}

export function getEffectiveOfferingLongLabelDefault(
  store?: CustomDefaultsStore,
): LongLabelStyle {
  if (store?.offeringLongLabel) {
    return { ...store.offeringLongLabel }
  }
  return {
    scaleX: DEFAULT_OFFERING_LONG_LABEL_SCALE_X,
    letterSpacingEm: DEFAULT_OFFERING_LONG_LABEL_LETTER_SPACING_EM,
  }
}

export function getEffectiveLongLabelDefault(
  rowKey: string,
  charCount: number,
  store?: CustomDefaultsStore,
): LongLabelStyle {
  const saved = store?.longLabelOverrides?.[rowKey]
  if (saved) return { ...saved }
  return getDefaultLongLabelStyle(charCount)
}

export function getEffectiveLeaderLineDefault(
  store?: CustomDefaultsStore,
): LeaderLineStyle {
  return store?.leaderLineStyle ?? 'none'
}
