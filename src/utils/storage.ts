import {
  type BlockLayoutOffsets,
  type BulletinDocument,
  type BulletinSchemaVersion,
  CURRENT_BULLETIN_SCHEMA_VERSION,
  type CustomDefaultsStore,
  type LongLabelStyle,
  type MeetingItem,
  type NextWeekPreviewData,
  type OfferingAmountItem,
  type OfferingData,
  type Page1Data,
  type PageKey,
  type SpecialOfferingEntry,
  type SpecialOrderToggles,
  type WorshipOrderItem,
} from '../types/bulletin'
import {
  createFactorySamplePreset,
  createSamplePreset,
} from '../data/samplePreset'
import {
  cloneBlockOverrides,
  createDefaultBlockOverrides,
  DEFAULT_LONG_LABEL_LETTER_SPACING_EM,
  DEFAULT_LONG_LABEL_SCALE_X,
  getDefaultLongLabelStyle,
  LONG_LABEL_BOUNDS,
  normalizeBottomNoteOffsetY,
  normalizeMeetingLetterSpacing,
  normalizeNextWeekHymnsPsalmStyle,
  normalizeOfferingLabelStyle,
  normalizeRegularMeetings,
  normalizeRegularMeetingsColumns,
  normalizeRegularMeetingsStyle,
  ZERO_BLOCK_OFFSETS,
} from './autoFit'
import {
  getEffectiveChurchHeaderLayoutDefault,
  normalizeChurchHeaderLayout,
  normalizeCustomIllustrationDataUrl,
} from './churchHeaderLayout'
import {
  getOrderItemPageKind,
  normalizePageNumberInput,
  normalizeTestament,
  resolveStructuredPage,
} from './scripturePage'
import { normalizeOfferingAmountPosition } from './offeringPositions'
import { normalizePageImages } from './pageImages'
import { parseIssueNumber } from './textSanitize'
import { sanitizeYomiganaDict, type YomiganaDict } from './yomiganaDict'
import {
  buildLegacyOrderItems,
  getLongOrderLabelItems,
  insertOrderItemAt,
  syncPage1FromOrderItems,
} from './worshipOrder'

export { CURRENT_BULLETIN_SCHEMA_VERSION }
export const SESSION_DRAFT_STORAGE_KEY = 'tottori-bulletin-session:draft:v1'

export class UnsupportedSchemaVersionError extends Error {
  readonly foundVersion: number
  readonly supportedVersion: number

  constructor(
    foundVersion: number,
    supportedVersion: number = CURRENT_BULLETIN_SCHEMA_VERSION,
    mode: 'read' | 'write' = 'read',
  ) {
    super(
      mode === 'write'
        ? `保存先のJSONファイルは新しいデータ形式（schemaVersion: ${foundVersion}）のため上書き保存を中止しました（対応バージョン: ${supportedVersion}以下）。アプリを更新してから操作してください。`
        : `このJSONファイルは新しいデータ形式（schemaVersion: ${foundVersion}）のため読み込めません（対応バージョン: ${supportedVersion}以下）。アプリを更新してから開いてください。`,
    )
    this.name = 'UnsupportedSchemaVersionError'
    this.foundVersion = foundVersion
    this.supportedVersion = supportedVersion
  }
}

export function assertSupportedSchemaVersion(
  raw: unknown,
  mode: 'read' | 'write' = 'read',
): BulletinSchemaVersion {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return CURRENT_BULLETIN_SCHEMA_VERSION
  }
  const rec = raw as Record<string, unknown>
  if (!('schemaVersion' in rec) || rec.schemaVersion === undefined) {
    return CURRENT_BULLETIN_SCHEMA_VERSION
  }
  const value = rec.schemaVersion
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error('JSONデータの schemaVersion の形式が正しくありません。')
  }
  if (value > CURRENT_BULLETIN_SCHEMA_VERSION) {
    throw new UnsupportedSchemaVersionError(
      value,
      CURRENT_BULLETIN_SCHEMA_VERSION,
      mode,
    )
  }
  if (!Number.isInteger(value) || value < 1) {
    throw new Error('JSONデータの schemaVersion の形式が正しくありません。')
  }
  return CURRENT_BULLETIN_SCHEMA_VERSION
}

export function assertSupportedJsonTextForOverwrite(existingText: string): void {
  if (!existingText.trim()) return
  let parsed: unknown
  try {
    parsed = JSON.parse(existingText)
  } catch {
    return
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return
  }
  assertSupportedSchemaVersion(parsed, 'write')
  const rec = parsed as Record<string, unknown>
  if (
    !('page1' in rec) &&
    'bulletin' in rec &&
    rec.bulletin &&
    typeof rec.bulletin === 'object' &&
    !Array.isArray(rec.bulletin)
  ) {
    assertSupportedSchemaVersion(rec.bulletin, 'write')
  }
}

export function ensureBulletinSchemaVersion(
  doc: BulletinDocument,
): BulletinDocument {
  assertSupportedSchemaVersion(doc)
  const rest = { ...doc } as Record<string, unknown>
  delete rest.schemaVersion
  return {
    schemaVersion: CURRENT_BULLETIN_SCHEMA_VERSION,
    ...(rest as Omit<BulletinDocument, 'schemaVersion'>),
  }
}

export function serializeBulletinJson(
  doc: BulletinDocument,
  pretty = false,
): string {
  const normalized = ensureBulletinSchemaVersion(doc)
  return pretty
    ? JSON.stringify(normalized, null, 2)
    : JSON.stringify(normalized)
}

function normalizeMeetingItems(
  raw: unknown,
  fallback: MeetingItem[],
  idPrefix: string,
): MeetingItem[] {
  if (!Array.isArray(raw)) return fallback
  return raw.map((entry, idx) => {
    const rec = (entry ?? {}) as Partial<MeetingItem>
    const letterSpacing = normalizeMeetingLetterSpacing(rec.letterSpacing)
    return {
      id:
        typeof rec.id === 'string' && rec.id ? rec.id : `${idPrefix}-${idx}`,
      dateText: typeof rec.dateText === 'string' ? rec.dateText : '',
      sameAsAbove: Boolean(rec.sameAsAbove),
      title: typeof rec.title === 'string' ? rec.title : '',
      time: typeof rec.time === 'string' ? rec.time : '',
      ...(letterSpacing !== undefined ? { letterSpacing } : {}),
    }
  })
}

export function mergeWithPreset(partial: unknown): BulletinDocument {
  assertSupportedSchemaVersion(partial)
  const base = createFactorySamplePreset()
  if (!partial || typeof partial !== 'object') return base

  const raw = partial as Partial<BulletinDocument>
  const mergeDensity = (pk: PageKey) => {
    const rawDensity = raw.density?.[pk] as
      | (Partial<BulletinDocument['density'][PageKey]> & {
          blockFontOffsets?: Record<string, number>
        })
      | undefined
    const overrides: Record<string, BlockLayoutOffsets> = cloneBlockOverrides(
      rawDensity?.blockOverrides,
      pk,
    )
    // Seamless migration from earlier blockFontOffsets-only JSON
    if (rawDensity?.blockFontOffsets && !rawDensity?.blockOverrides) {
      const defaults = createDefaultBlockOverrides(pk)
      for (const [k, offset] of Object.entries(rawDensity.blockFontOffsets)) {
        if (k in defaults && typeof offset === 'number') {
          overrides[k] = {
            ...ZERO_BLOCK_OFFSETS,
            fontSizeOffsetPt: offset,
          }
        }
      }
    }
    return {
      ...base.density[pk],
      ...(rawDensity ?? {}),
      blockOverrides: overrides,
    }
  }

  const mergeServiceTitleStyle = (
    rawStyle:
      | { scaleX?: unknown; letterSpacingEm?: unknown; fontSizeOffsetPt?: unknown }
      | undefined,
    fallback: typeof base.page1.serviceTitleStyle,
  ) => ({
    scaleX:
      typeof rawStyle?.scaleX === 'number' ? rawStyle.scaleX : fallback.scaleX,
    letterSpacingEm:
      typeof rawStyle?.letterSpacingEm === 'number'
        ? rawStyle.letterSpacingEm
        : fallback.letterSpacingEm,
    fontSizeOffsetPt:
      typeof rawStyle?.fontSizeOffsetPt === 'number'
        ? rawStyle.fontSizeOffsetPt
        : fallback.fontSizeOffsetPt,
  })

  const clampLongLabelStyle = (
    scaleX: number,
    letterSpacingEm: number,
  ): LongLabelStyle => ({
    scaleX: Math.min(
      LONG_LABEL_BOUNDS.scaleX.max,
      Math.max(LONG_LABEL_BOUNDS.scaleX.min, scaleX),
    ),
    letterSpacingEm: Math.min(
      LONG_LABEL_BOUNDS.letterSpacingEm.max,
      Math.max(LONG_LABEL_BOUNDS.letterSpacingEm.min, letterSpacingEm),
    ),
  })

  const {
    longLabelScaleX: rawLegacyScaleX,
    longLabelLetterSpacingEm: rawLegacyLsEm,
    longLabelOverrides: rawLongLabelOverrides,
    specialOrders: rawLegacySpecialOrders,
    orderItems: rawOrderItems,
    ...restRawPage1
  } = (raw.page1 ?? {}) as Partial<Page1Data> & {
    specialOrders?: unknown
  }

  const mergedSpecialToggles: SpecialOrderToggles = {
    ...base.page1.specialToggles,
    ...(raw.page1?.specialToggles ?? {}),
  }

  const legacySpecialOrderArrayItems: WorshipOrderItem[] = []
  if (rawLegacySpecialOrders && !raw.page1?.specialToggles) {
    if (Array.isArray(rawLegacySpecialOrders)) {
      rawLegacySpecialOrders.forEach((entry, idx) => {
        if (!entry || typeof entry !== 'object') return
        const rec = entry as {
          id?: unknown
          label?: unknown
          content?: unknown
          leader?: unknown
          stand?: unknown
          enabled?: unknown
        }
        if (rec.enabled === false) return
        const label = typeof rec.label === 'string' ? rec.label : ''
        if (!label.trim()) return
        legacySpecialOrderArrayItems.push({
          id:
            typeof rec.id === 'string' && rec.id
              ? rec.id
              : `special-legacy-${idx}`,
          label,
          content: typeof rec.content === 'string' ? rec.content : '',
          leader: typeof rec.leader === 'string' ? rec.leader : '',
          stand: Boolean(rec.stand),
        })
      })
    } else if (typeof rawLegacySpecialOrders === 'object') {
      const rec = rawLegacySpecialOrders as Record<string, unknown>
      for (const key of Object.keys(
        mergedSpecialToggles,
      ) as Array<keyof SpecialOrderToggles>) {
        const val = rec[key]
        if (typeof val === 'boolean') {
          mergedSpecialToggles[key] = {
            ...mergedSpecialToggles[key],
            enabled: val,
          }
        } else if (val && typeof val === 'object') {
          const obj = val as {
            enabled?: unknown
            content?: unknown
            leader?: unknown
            stand?: unknown
          }
          mergedSpecialToggles[key] = {
            enabled: Boolean(obj.enabled),
            content:
              typeof obj.content === 'string'
                ? obj.content
                : mergedSpecialToggles[key].content,
            leader:
              typeof obj.leader === 'string'
                ? obj.leader
                : mergedSpecialToggles[key].leader,
            stand:
              typeof obj.stand === 'boolean'
                ? obj.stand
                : mergedSpecialToggles[key].stand,
          }
        }
      }
    }
  }

  // 交読詩編・聖書のページ番号: 旧形式（本文内の「（旧約p.1152）」等）から構造化フィールドへ移行
  const rawPage1Rec = (raw.page1 ?? {}) as Record<string, unknown>
  const psalmResolved = resolveStructuredPage({
    rawContent: rawPage1Rec.responsivePsalm,
    rawPage: rawPage1Rec.responsivePsalmPage,
  })
  const scriptureResolved = resolveStructuredPage({
    rawContent: rawPage1Rec.scripture,
    rawPage: rawPage1Rec.scripturePage,
    rawTestament: rawPage1Rec.scriptureTestament,
  })

  const baseDraftPage1: Page1Data = {
    ...base.page1,
    ...restRawPage1,
    responsivePsalm: psalmResolved?.content ?? base.page1.responsivePsalm,
    responsivePsalmPage: psalmResolved
      ? psalmResolved.page
      : base.page1.responsivePsalmPage,
    scripture: scriptureResolved?.content ?? base.page1.scripture,
    scripturePage: scriptureResolved
      ? scriptureResolved.page
      : base.page1.scripturePage,
    scriptureTestament: scriptureResolved
      ? scriptureResolved.testament
      : base.page1.scriptureTestament,
    serviceTitleStyle: mergeServiceTitleStyle(
      raw.page1?.serviceTitleStyle,
      base.page1.serviceTitleStyle,
    ),
    scriptureStyle: mergeServiceTitleStyle(
      raw.page1?.scriptureStyle,
      base.page1.scriptureStyle,
    ),
    leaderLineStyle:
      raw.page1?.leaderLineStyle === 'dotted' ||
      raw.page1?.leaderLineStyle === 'solid' ||
      raw.page1?.leaderLineStyle === 'none'
        ? raw.page1.leaderLineStyle
        : 'none',
    longLabelOverrides: {},
    specialToggles: mergedSpecialToggles,
    customItems: Array.isArray(raw.page1?.customItems)
      ? raw.page1.customItems
      : base.page1.customItems,
    communionDuty:
      typeof raw.page1?.communionDuty === 'string'
        ? raw.page1.communionDuty
        : '',
    bottomNoteOffsetY: normalizeBottomNoteOffsetY(raw.page1?.bottomNoteOffsetY),
  }

  let draftPage1: Page1Data
  if (Array.isArray(rawOrderItems)) {
    const sanitizedOrderItems: WorshipOrderItem[] = rawOrderItems.map(
      (item, idx) => {
        const rec = (item ?? {}) as Partial<WorshipOrderItem>
        const id =
          typeof rec.id === 'string' && rec.id ? rec.id : `order-restored-${idx}`
        const label = typeof rec.label === 'string' ? rec.label : ''
        const pageKind = getOrderItemPageKind({ id, label })
        let content = typeof rec.content === 'string' ? rec.content : ''
        let pageFields: Pick<WorshipOrderItem, 'page' | 'testament'> = {
          ...(typeof rec.page === 'string'
            ? { page: normalizePageNumberInput(rec.page) }
            : {}),
          ...(typeof rec.testament === 'string'
            ? { testament: normalizeTestament(rec.testament) }
            : {}),
        }
        if (pageKind) {
          const resolved = resolveStructuredPage({
            rawContent: rec.content,
            rawPage: rec.page,
            rawTestament: pageKind === 'scripture' ? rec.testament : undefined,
          })
          content = resolved?.content ?? ''
          pageFields =
            pageKind === 'scripture'
              ? {
                  page: resolved?.page ?? '',
                  testament: resolved?.testament ?? '旧約',
                }
              : { page: resolved?.page ?? '' }
        }
        return {
          id,
          label,
          content,
          leader: typeof rec.leader === 'string' ? rec.leader : '',
          stand: Boolean(rec.stand),
          ...(typeof rec.subLine === 'string' ? { subLine: rec.subLine } : {}),
          ...pageFields,
        }
      },
    )
    draftPage1 = syncPage1FromOrderItems(baseDraftPage1, sanitizedOrderItems)
  } else {
    let legacyItems = buildLegacyOrderItems(baseDraftPage1)
    if (legacySpecialOrderArrayItems.length > 0) {
      for (const item of legacySpecialOrderArrayItems) {
        const offeringIdx = legacyItems.findIndex((it) => it.id === 'offering')
        const insertAt = offeringIdx !== -1 ? offeringIdx : legacyItems.length
        legacyItems = insertOrderItemAt(legacyItems, insertAt, item)
      }
      draftPage1 = syncPage1FromOrderItems(baseDraftPage1, legacyItems)
    } else {
      draftPage1 = {
        ...baseDraftPage1,
        orderItems: legacyItems,
      }
    }
  }

  const resolvedLongLabelOverrides: Record<string, LongLabelStyle> = {}
  if (
    rawLongLabelOverrides &&
    typeof rawLongLabelOverrides === 'object' &&
    !Array.isArray(rawLongLabelOverrides)
  ) {
    for (const [key, val] of Object.entries(rawLongLabelOverrides)) {
      if (!val || typeof val !== 'object') continue
      const rec = val as { scaleX?: unknown; letterSpacingEm?: unknown }
      if (
        typeof rec.scaleX === 'number' &&
        Number.isFinite(rec.scaleX) &&
        typeof rec.letterSpacingEm === 'number' &&
        Number.isFinite(rec.letterSpacingEm)
      ) {
        resolvedLongLabelOverrides[key] = clampLongLabelStyle(
          rec.scaleX,
          rec.letterSpacingEm,
        )
      }
    }
  } else {
    const hasCustomLegacyScaleX =
      typeof rawLegacyScaleX === 'number' &&
      Number.isFinite(rawLegacyScaleX) &&
      rawLegacyScaleX !== DEFAULT_LONG_LABEL_SCALE_X
    const hasCustomLegacyLsEm =
      typeof rawLegacyLsEm === 'number' &&
      Number.isFinite(rawLegacyLsEm) &&
      Math.abs(rawLegacyLsEm - DEFAULT_LONG_LABEL_LETTER_SPACING_EM) > 1e-6

    if (hasCustomLegacyScaleX || hasCustomLegacyLsEm) {
      const legacyStyle = clampLongLabelStyle(
        typeof rawLegacyScaleX === 'number' && Number.isFinite(rawLegacyScaleX)
          ? rawLegacyScaleX
          : DEFAULT_LONG_LABEL_SCALE_X,
        typeof rawLegacyLsEm === 'number' && Number.isFinite(rawLegacyLsEm)
          ? rawLegacyLsEm
          : DEFAULT_LONG_LABEL_LETTER_SPACING_EM,
      )
      for (const item of getLongOrderLabelItems(draftPage1)) {
        const def = getDefaultLongLabelStyle(item.charCount)
        if (
          def.scaleX !== legacyStyle.scaleX ||
          Math.abs(def.letterSpacingEm - legacyStyle.letterSpacingEm) > 1e-6
        ) {
          resolvedLongLabelOverrides[item.key] = { ...legacyStyle }
        }
      }
    }
  }

  const mergedPage1: Page1Data = {
    ...draftPage1,
    longLabelOverrides: resolvedLongLabelOverrides,
  }

  const rawRest = { ...raw } as Record<string, unknown>
  delete rawRest.schemaVersion
  delete rawRest.yomiganaDict

  return {
    ...base,
    ...rawRest,
    schemaVersion: CURRENT_BULLETIN_SCHEMA_VERSION,
    version: 1,
    issueNumber: parseIssueNumber(raw.issueNumber, base.issueNumber),
    churchHeader: {
      ...base.churchHeader,
      ...(raw.churchHeader ?? {}),
      customIllustrationDataUrl: normalizeCustomIllustrationDataUrl(
        raw.churchHeader?.customIllustrationDataUrl,
      ),
      layout: normalizeChurchHeaderLayout(
        raw.churchHeader?.layout,
        getEffectiveChurchHeaderLayoutDefault(),
      ),
    },
    density: {
      page1: mergeDensity('page1'),
      page2: mergeDensity('page2'),
      page3: mergeDensity('page3'),
      page4: mergeDensity('page4'),
    },
    page1: mergedPage1,
    page2: {
      ...base.page2,
      ...(raw.page2 ?? {}),
      thisWeekMeetings: normalizeMeetingItems(
        raw.page2?.thisWeekMeetings,
        base.page2.thisWeekMeetings,
        'tw',
      ),
      nextWeekMeetings: normalizeMeetingItems(
        raw.page2?.nextWeekMeetings,
        base.page2.nextWeekMeetings,
        'nw',
      ),
      personalNews: (() => {
        const rawPn = raw.page2?.personalNews as unknown
        if (typeof rawPn === 'string') {
          return rawPn.trim().length > 0
            ? { enabled: true, items: [{ id: 'pn-legacy-0', text: rawPn }] }
            : { enabled: false, items: [] }
        }
        if (rawPn && typeof rawPn === 'object') {
          const obj = rawPn as { enabled?: unknown; items?: unknown }
          return {
            enabled: Boolean(obj.enabled),
            items: Array.isArray(obj.items)
              ? obj.items.map((item, idx) => {
                  const rec = (item ?? {}) as { id?: unknown; text?: unknown }
                  return {
                    id:
                      typeof rec.id === 'string' && rec.id
                        ? rec.id
                        : `pn-${idx}`,
                    text: typeof rec.text === 'string' ? rec.text : '',
                  }
                })
              : [],
          }
        }
        return { enabled: false, items: [] }
      })(),
      seasonalNotice: (() => {
        const rawSn = raw.page2?.seasonalNotice as unknown
        if (rawSn && typeof rawSn === 'object') {
          const obj = rawSn as {
            enabled?: unknown
            title?: unknown
            keepNextWeek?: unknown
            items?: unknown
          }
          return {
            enabled: Boolean(obj.enabled),
            title: typeof obj.title === 'string' ? obj.title : '',
            keepNextWeek: Boolean(obj.keepNextWeek),
            items: Array.isArray(obj.items)
              ? obj.items.map((item, idx) => {
                  const rec = (item ?? {}) as { id?: unknown; text?: unknown }
                  return {
                    id:
                      typeof rec.id === 'string' && rec.id
                        ? rec.id
                        : `sn-${idx}`,
                    text: typeof rec.text === 'string' ? rec.text : '',
                  }
                })
              : [],
          }
        }
        return {
          enabled: false,
          title: '',
          keepNextWeek: false,
          items: [],
        }
      })(),
      pageImages: normalizePageImages(raw.page2?.pageImages),
    },
    notices: Array.isArray(raw.notices)
      ? raw.notices.map((n) => ({
          ...n,
          bullet: n.bullet ?? '●',
        }))
      : base.notices,
    page3: {
      ...base.page3,
      ...(raw.page3 ?? {}),
      anniversariesPage: raw.page3?.anniversariesPage === 2 ? 2 : 3,
      offeringsPage: raw.page3?.offeringsPage === 2 ? 2 : 3,
      meetingReportsPage: raw.page3?.meetingReportsPage === 4 ? 4 : 3,
      offeringLongLabelScaleX:
        typeof raw.page3?.offeringLongLabelScaleX === 'number'
          ? raw.page3.offeringLongLabelScaleX
          : base.page3.offeringLongLabelScaleX,
      offeringLongLabelLetterSpacingEm:
        typeof raw.page3?.offeringLongLabelLetterSpacingEm === 'number'
          ? raw.page3.offeringLongLabelLetterSpacingEm
          : base.page3.offeringLongLabelLetterSpacingEm,
      anniversaries: {
        ...base.page3.anniversaries,
        ...(raw.page3?.anniversaries ?? {}),
      },
      offerings: ((): OfferingData => {
        const baseOff = base.page3.offerings
        const cloneBaseSpecials = (): SpecialOfferingEntry[] =>
          baseOff.specialOfferings.map((item) => ({ ...item }))

        const rawOff = raw.page3?.offerings as
          | (Partial<OfferingData> & {
              specialLabel?: unknown
              specialNames?: unknown
              specialCumulative?: unknown
            })
          | undefined

        if (!rawOff || typeof rawOff !== 'object') {
          return {
            ...baseOff,
            extraAmounts: [],
            specialOfferings: cloneBaseSpecials(),
          }
        }

        const extraAmounts: OfferingAmountItem[] = Array.isArray(
          rawOff.extraAmounts,
        )
          ? rawOff.extraAmounts.map((item, idx) => {
              const rec = (item ?? {}) as Partial<OfferingAmountItem>
              const position = normalizeOfferingAmountPosition(rec.position)
              return {
                id:
                  typeof rec.id === 'string' && rec.id
                    ? rec.id
                    : `amt-${idx}`,
                label: typeof rec.label === 'string' ? rec.label : '',
                amount: typeof rec.amount === 'string' ? rec.amount : '',
                ...(position ? { position } : {}),
              }
            })
          : []

        let specialOfferings: SpecialOfferingEntry[]
        if (Array.isArray(rawOff.specialOfferings)) {
          specialOfferings = rawOff.specialOfferings.map((item, idx) => {
            const rec = (item ?? {}) as Partial<SpecialOfferingEntry>
            const labelStyle = normalizeOfferingLabelStyle(rec.labelStyle)
            return {
              id:
                typeof rec.id === 'string' && rec.id
                  ? rec.id
                  : `sp-${idx}`,
              label: typeof rec.label === 'string' ? rec.label : '',
              names: typeof rec.names === 'string' ? rec.names : '',
              cumulative:
                typeof rec.cumulative === 'string' ? rec.cumulative : '',
              ...(labelStyle ? { labelStyle } : {}),
            }
          })
        } else if (
          'specialLabel' in rawOff ||
          'specialNames' in rawOff ||
          'specialCumulative' in rawOff
        ) {
          const label =
            typeof rawOff.specialLabel === 'string' ? rawOff.specialLabel : ''
          const names =
            typeof rawOff.specialNames === 'string' ? rawOff.specialNames : ''
          const cumulative =
            typeof rawOff.specialCumulative === 'string'
              ? rawOff.specialCumulative
              : ''
          specialOfferings =
            label.trim() || names.trim() || cumulative.trim()
              ? [{ id: 'sp-legacy-0', label, names, cumulative }]
              : []
        } else {
          specialOfferings = cloneBaseSpecials()
        }

        return {
          worshipAmount:
            typeof rawOff.worshipAmount === 'string'
              ? rawOff.worshipAmount
              : baseOff.worshipAmount,
          monthlyAmount:
            typeof rawOff.monthlyAmount === 'string'
              ? rawOff.monthlyAmount
              : baseOff.monthlyAmount,
          extraAmounts,
          birth:
            typeof rawOff.birth === 'string' ? rawOff.birth : baseOff.birth,
          baptism:
            typeof rawOff.baptism === 'string'
              ? rawOff.baptism
              : baseOff.baptism,
          marriage:
            typeof rawOff.marriage === 'string'
              ? rawOff.marriage
              : baseOff.marriage,
          memorial:
            typeof rawOff.memorial === 'string'
              ? rawOff.memorial
              : baseOff.memorial,
          thanksgiving:
            typeof rawOff.thanksgiving === 'string'
              ? rawOff.thanksgiving
              : baseOff.thanksgiving,
          designated:
            typeof rawOff.designated === 'string'
              ? rawOff.designated
              : baseOff.designated,
          specialOfferings,
        }
      })(),
      meetingReports: Array.isArray(raw.page3?.meetingReports)
        ? raw.page3.meetingReports
        : base.page3.meetingReports,
      pageImages: normalizePageImages(raw.page3?.pageImages),
    },
    page4: {
      ...base.page4,
      ...(raw.page4 ?? {}),
      showSermonMemo:
        typeof raw.page4?.showSermonMemo === 'boolean'
          ? raw.page4.showSermonMemo
          : true,
      serviceTitleStyle: mergeServiceTitleStyle(
        raw.page4?.serviceTitleStyle,
        base.page4.serviceTitleStyle,
      ),
      nextWeekHymnsPsalmStyle: normalizeNextWeekHymnsPsalmStyle(
        raw.page4?.nextWeekHymnsPsalmStyle,
        base.page4.nextWeekHymnsPsalmStyle,
      ),
      nextWeek: ((): NextWeekPreviewData => {
        const rawNextWeek = (raw.page4?.nextWeek ?? {}) as Record<
          string,
          unknown
        >
        const merged: NextWeekPreviewData = {
          ...base.page4.nextWeek,
          ...(rawNextWeek as Partial<NextWeekPreviewData>),
        }
        merged.hymns =
          typeof rawNextWeek.hymns === 'string'
            ? rawNextWeek.hymns
            : base.page4.nextWeek.hymns
        const nwScripture = resolveStructuredPage({
          rawContent: rawNextWeek.scripture,
          rawPage: rawNextWeek.scripturePage,
          rawTestament: rawNextWeek.scriptureTestament,
        })
        if (nwScripture) {
          merged.scripture = nwScripture.content ?? base.page4.nextWeek.scripture
          merged.scripturePage = nwScripture.page
          merged.scriptureTestament = nwScripture.testament
        }
        const nwPsalm = resolveStructuredPage({
          rawContent: rawNextWeek.responsivePsalm,
          rawPage: rawNextWeek.responsivePsalmPage,
        })
        if (nwPsalm) {
          merged.responsivePsalm =
            nwPsalm.content ?? base.page4.nextWeek.responsivePsalm
          merged.responsivePsalmPage = nwPsalm.page
        }
        return merged
      })(),
      forWorship: Array.isArray(raw.page4?.forWorship)
        ? raw.page4.forWorship
        : base.page4.forWorship,
      regularMeetings: normalizeRegularMeetings(
        raw.page4?.regularMeetings,
        base.page4.regularMeetings,
      ),
      regularMeetingsPosition:
        raw.page4?.regularMeetingsPosition === 'top' ? 'top' : 'bottom',
      regularMeetingsLabelStyle:
        raw.page4?.regularMeetingsLabelStyle === 'vertical'
          ? 'vertical'
          : 'stacked',
      regularMeetingsColumns: normalizeRegularMeetingsColumns(
        raw.page4?.regularMeetingsColumns,
        base.page4.regularMeetingsColumns,
      ),
      regularMeetingsStyle: normalizeRegularMeetingsStyle(
        raw.page4?.regularMeetingsStyle,
        base.page4.regularMeetingsStyle,
      ),
    },
  }
}

export interface SessionDraftLoadResult {
  doc: BulletinDocument
  unsupportedSchemaError: UnsupportedSchemaVersionError | null
}

export function loadDraftFromSessionStorageWithStatus(
  customDefaults?: CustomDefaultsStore,
): SessionDraftLoadResult {
  if (typeof sessionStorage === 'undefined') {
    return {
      doc: createSamplePreset(customDefaults),
      unsupportedSchemaError: null,
    }
  }
  try {
    const raw = sessionStorage.getItem(SESSION_DRAFT_STORAGE_KEY)
    if (!raw) {
      return {
        doc: createSamplePreset(customDefaults),
        unsupportedSchemaError: null,
      }
    }
    return {
      doc: parseBulletinJson(raw),
      unsupportedSchemaError: null,
    }
  } catch (err) {
    if (err instanceof UnsupportedSchemaVersionError) {
      return {
        doc: createSamplePreset(customDefaults),
        unsupportedSchemaError: err,
      }
    }
    return {
      doc: createSamplePreset(customDefaults),
      unsupportedSchemaError: null,
    }
  }
}

export function loadDraftFromSessionStorage(
  customDefaults?: CustomDefaultsStore,
): BulletinDocument {
  return loadDraftFromSessionStorageWithStatus(customDefaults).doc
}

export function saveDraftToSessionStorage(doc: BulletinDocument): void {
  if (typeof sessionStorage === 'undefined') return
  try {
    sessionStorage.setItem(
      SESSION_DRAFT_STORAGE_KEY,
      serializeBulletinJson(doc),
    )
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function clearDraftFromSessionStorage(): void {
  if (typeof sessionStorage === 'undefined') return
  try {
    sessionStorage.removeItem(SESSION_DRAFT_STORAGE_KEY)
  } catch {
    // Ignore storage removal errors cleanly
  }
}

export const BULLETIN_FILENAME_BASE = '主日週報'
export const BULLETIN_JSON_FILENAME_PREFIX = `${BULLETIN_FILENAME_BASE}_`

export function normalizeBulletinDateForFilename(rawDate: unknown): string | null {
  if (typeof rawDate !== 'string') return null
  const trimmed = rawDate.trim()
  if (!trimmed) return null

  const match = trimmed.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/)
  if (!match) return null

  const year = match[1]
  const monthNum = Number(match[2])
  const dayNum = Number(match[3])
  if (monthNum < 1 || monthNum > 12 || dayNum < 1 || dayNum > 31) {
    return null
  }

  const month = String(monthNum).padStart(2, '0')
  const day = String(dayNum).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function getBulletinPrintTitle(
  doc: Pick<BulletinDocument, 'date'>,
): string {
  const dateStr = normalizeBulletinDateForFilename(doc.date)
  return dateStr ? `${BULLETIN_JSON_FILENAME_PREFIX}${dateStr}` : BULLETIN_FILENAME_BASE
}

export function getBulletinJsonFilename(
  doc: Pick<BulletinDocument, 'date'>,
): string {
  const dateStr = normalizeBulletinDateForFilename(doc.date)
  return dateStr
    ? `${BULLETIN_JSON_FILENAME_PREFIX}${dateStr}.json`
    : `${BULLETIN_JSON_FILENAME_PREFIX}無題.json`
}

export function exportBulletinJson(
  doc: BulletinDocument,
  yomiganaDict?: YomiganaDict,
): string {
  const filename = getBulletinJsonFilename(doc)
  const normalized = ensureBulletinSchemaVersion(doc)
  const sanitizedDict = yomiganaDict ? sanitizeYomiganaDict(yomiganaDict) : {}
  const payload =
    Object.keys(sanitizedDict).length > 0
      ? { ...normalized, yomiganaDict: sanitizedDict }
      : normalized
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
  return filename
}

export function extractYomiganaDictFromJson(text: string): YomiganaDict | null {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return null
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return null
  }
  const rec = parsed as Record<string, unknown>
  const candidate =
    rec.yomiganaDict ??
    (rec.bulletin &&
    typeof rec.bulletin === 'object' &&
    !Array.isArray(rec.bulletin)
      ? (rec.bulletin as Record<string, unknown>).yomiganaDict
      : undefined)
  if (
    !candidate ||
    typeof candidate !== 'object' ||
    Array.isArray(candidate)
  ) {
    return null
  }
  return sanitizeYomiganaDict(candidate)
}

export function parseBulletinJson(text: string): BulletinDocument {
  const parsed = JSON.parse(text) as Record<string, unknown> | null
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('JSONデータの形式が正しくありません。')
  }
  assertSupportedSchemaVersion(parsed)
  if (
    !('page1' in parsed) &&
    'bulletin' in parsed &&
    parsed.bulletin &&
    typeof parsed.bulletin === 'object' &&
    !Array.isArray(parsed.bulletin)
  ) {
    return mergeWithPreset(parsed.bulletin)
  }
  return mergeWithPreset(parsed)
}
