import {
  type BulletinDocument,
  type CustomDefaultsStore,
  DEFAULT_NEXT_WEEK_HYMNS,
  type MeetingItem,
  type MeetingReportItem,
  type Page1Data,
  type PageKey,
  type SeasonalNoticeSection,
  type WorshipOrderItem,
} from '../types/bulletin'
import {
  cloneBlockOverrides,
  extractRegularMeetingItemTuning,
  normalizeBottomNoteOffsetY,
  normalizeNextWeekHymnsPsalmStyle,
  normalizeRegularMeetings,
  normalizeRegularMeetingsColumns,
  normalizeRegularMeetingsStyle,
  PAGE_BLOCK_SPECS,
} from './autoFit'
import {
  buildBaselineDensityForPage,
  findSavedRegularMeetingDefaultItem,
  getEffectiveLeaderLineDefault,
  getEffectiveNextWeekHymnsPsalmDefault,
  getEffectiveOfferingLongLabelDefault,
  getEffectiveRegularMeetingsLayoutDefault,
  getEffectiveRegularMeetingsStyleDefault,
  getEffectiveServiceTitleDefault,
  hasCustomBlockDefault,
  hasCustomPageDefault,
  hasCustomRegularMeetingsDefault,
  loadCustomDefaults,
} from './customDefaults'
import {
  hasPageNumber,
  normalizePageNumberInput,
  normalizeTestament,
} from './scripturePage'
import {
  getEffectiveChurchHeaderLayoutDefault,
  normalizeChurchHeaderLayout,
  normalizeCustomIllustrationDataUrl,
} from './churchHeaderLayout'
import type { ScheduleMasterData } from './excelMasterData'
import { ensureBulletinSchemaVersion } from './storage'
import {
  formatJapaneseDate,
  formatWorshipNumerals,
  parseIssueNumber,
} from './textSanitize'
import {
  BASE_WORSHIP_ORDER_IDS,
  buildBaseOrderItems,
  isCommunionOrderItem,
  syncPage1FromOrderItems,
} from './worshipOrder'

const BASE_WORSHIP_ORDER_ID_SET = new Set<string>(BASE_WORSHIP_ORDER_IDS)

function isStandardHymnLabel(label: string): boolean {
  const clean = label.replace(/[\s\u3000]+/g, '')
  return clean.includes('讃美歌') || clean.includes('賛美歌')
}

function isStandardSendingLabel(label: string): boolean {
  const clean = label.replace(/[\s\u3000]+/g, '')
  return clean.includes('派遣')
}

function isRepurposedHymnSlot(item: WorshipOrderItem): boolean {
  if (
    item.id === 'open-hymn' ||
    item.id === 'sermon-hymn' ||
    item.id === 'response-hymn'
  ) {
    return !isStandardHymnLabel(item.label)
  }
  if (item.id === 'sending') {
    return !isStandardSendingLabel(item.label)
  }
  return false
}

export function addDaysIso(isoDate: string, days: number): string {
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) return isoDate
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const utc = Date.UTC(year, month - 1, day + days)
  const d = new Date(utc)
  const y = d.getUTCFullYear()
  const m = String(d.getUTCMonth() + 1).padStart(2, '0')
  const dd = String(d.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${dd}`
}

export function formatMonthDay(isoDate: string): string {
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) return isoDate
  const month = Number(match[2])
  const day = Number(match[3])
  return `${month}月${day}日`
}

export function formatMonthDayWithWeekday(isoDate: string): string {
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) return isoDate
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const weekdays = ['日', '月', '火', '水', '木', '金', '土']
  const w = weekdays[new Date(Date.UTC(year, month - 1, day)).getUTCDay()]
  return `${month}月${day}日(${w})`
}

function formatHymnFromNumber(
  rawToken: string,
  fallbackText: string,
  role: 'opening' | 'sermon' | 'response' | 'sending',
): string {
  const clean = rawToken.trim()
  if (!clean) return fallbackText
  if (role === 'opening' && clean === '83') {
    return '讃83(1)「聖なるかな」'
  }
  if (role === 'sending' && clean === '91') {
    return '讃91「神の恵みゆたかに受け」'
  }
  if (/^讃/.test(clean)) return clean
  return `讃${clean}`
}

function parseHymnList(
  hymnsRaw: string,
  current: {
    openingHymn: string
    sermonHymn: string
    responseHymn: string
    sendingHymn: string
  },
): {
  openingHymn: string
  sermonHymn: string
  responseHymn: string
  sendingHymn: string
} {
  // Normalize fullwidth digits/hyphens before splitting
  const normalized = hymnsRaw
    .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[ー−―‐－–—]/g, '-')
    .trim()

  const hyphenSlots = normalized.split('-').map((p) => p.trim())
  if (
    hyphenSlots.length === 4 &&
    hyphenSlots.some((p) => p.length === 0)
  ) {
    return {
      openingHymn: formatHymnFromNumber(
        hyphenSlots[0],
        current.openingHymn,
        'opening',
      ),
      sermonHymn: formatHymnFromNumber(
        hyphenSlots[1],
        current.sermonHymn,
        'sermon',
      ),
      responseHymn: formatHymnFromNumber(
        hyphenSlots[2],
        current.responseHymn,
        'response',
      ),
      sendingHymn: formatHymnFromNumber(
        hyphenSlots[3],
        current.sendingHymn,
        'sending',
      ),
    }
  }

  const parts = normalized
    .split(/[-、,・\s　]+/)
    .map((p) => p.trim())
    .filter(Boolean)

  if (parts.length === 4) {
    return {
      openingHymn: formatHymnFromNumber(
        parts[0],
        current.openingHymn,
        'opening',
      ),
      sermonHymn: formatHymnFromNumber(parts[1], current.sermonHymn, 'sermon'),
      responseHymn: formatHymnFromNumber(
        parts[2],
        current.responseHymn,
        'response',
      ),
      sendingHymn: formatHymnFromNumber(
        parts[3],
        current.sendingHymn,
        'sending',
      ),
    }
  }
  if (parts.length === 3) {
    return {
      openingHymn: formatHymnFromNumber(
        parts[0],
        current.openingHymn,
        'opening',
      ),
      sermonHymn: formatHymnFromNumber(parts[1], current.sermonHymn, 'sermon'),
      responseHymn: formatHymnFromNumber(
        parts[2],
        current.responseHymn,
        'response',
      ),
      sendingHymn: current.sendingHymn,
    }
  }
  if (parts.length === 2) {
    return {
      openingHymn: current.openingHymn,
      sermonHymn: formatHymnFromNumber(parts[0], current.sermonHymn, 'sermon'),
      responseHymn: formatHymnFromNumber(
        parts[1],
        current.responseHymn,
        'response',
      ),
      sendingHymn: current.sendingHymn,
    }
  }

  return current
}

function buildMeetingReportTemplates(
  prevMeetings: MeetingItem[],
  prevSundayIso: string,
): MeetingReportItem[] {
  const ts = Date.now()
  const sundayLabel = formatMonthDayWithWeekday(prevSundayIso)

  const mapped: MeetingReportItem[] = prevMeetings.map((m, idx) => ({
    id: `mr-co-${ts}-${idx}`,
    dateText: m.dateText,
    sameAsAbove: m.sameAsAbove,
    title: m.title,
    count: '',
  }))

  const hasWorship = mapped.some((m) => m.title.includes('主日礼拝'))
  if (!hasWorship) {
    const stripLeadingZero = (s: string) =>
      s.replace(/(?<!\d)0([1-9])(?=[月日])/g, '$1')
    const firstMatchesSunday =
      mapped.length > 0 &&
      stripLeadingZero(mapped[0].dateText) === stripLeadingZero(sundayLabel)
    const firstNonSameIdx = mapped.findIndex((m) => !m.sameAsAbove)
    const worshipRow: MeetingReportItem = {
      id: `mr-co-${ts}-worship`,
      dateText: sundayLabel,
      sameAsAbove: firstNonSameIdx !== -1 && firstMatchesSunday,
      title: '主日礼拝',
      count: '',
    }
    if (firstMatchesSunday) {
      mapped.splice(1, 0, { ...worshipRow, sameAsAbove: true })
    } else {
      mapped.unshift({ ...worshipRow, sameAsAbove: false })
    }
  }

  return mapped
}

export interface CarryOverSummary {
  currentIssue: number
  nextIssue: number
  currentDateLabel: string
  nextDateLabel: string
  promotedServiceTitle: string
  promotedSermonTitle: string
  promotedPreacher: string
  movedMeetingsCount: number
  generatedReportTemplatesCount: number
  continuedNoticesCount: number
  removedNoticesCount: number
  seasonalNoticeStatus: 'none' | 'keep' | 'disable'
  seasonalNoticeTitle: string
  clearedPageImagesCount: number
}

export function getCarryOverSummary(doc: BulletinDocument): CarryOverSummary {
  const nextDate = addDaysIso(doc.date, 7)
  const continued = doc.notices.filter((n) => n.continueNextWeek).length
  const seasonal = doc.page2.seasonalNotice
  const seasonalNoticeStatus: CarryOverSummary['seasonalNoticeStatus'] =
    seasonal?.enabled
      ? seasonal.keepNextWeek
        ? 'keep'
        : 'disable'
      : 'none'
  const seasonalNoticeTitle = (seasonal?.title ?? '')
    .replace(/^[\s\u3000]+|[\s\u3000]+$/g, '')
    .replace(/^【+|】+$/g, '')
    .trim()

  return {
    currentIssue: doc.issueNumber,
    nextIssue: doc.issueNumber + 1,
    currentDateLabel: formatJapaneseDate(doc.date),
    nextDateLabel: formatJapaneseDate(nextDate),
    promotedServiceTitle:
      doc.page4.nextWeek.serviceTitle
        .replace(/^[\s\u3000]+|[\s\u3000]+$/g, '')
        .replace(/予告$/, '')
        .replace(/^[\s\u3000]+|[\s\u3000]+$/g, '') || doc.page1.serviceTitle,
    promotedSermonTitle: doc.page4.nextWeek.sermonTitle,
    promotedPreacher: doc.page4.nextWeek.preacher,
    movedMeetingsCount: doc.page2.nextWeekMeetings.length,
    generatedReportTemplatesCount: doc.page2.thisWeekMeetings.length + 1,
    continuedNoticesCount: continued,
    removedNoticesCount: doc.notices.length - continued,
    seasonalNoticeStatus,
    seasonalNoticeTitle,
    clearedPageImagesCount:
      (doc.page2.pageImages?.length ?? 0) + (doc.page3.pageImages?.length ?? 0),
  }
}

function buildCarryOverOrderItems(
  sourceOrderItems: WorshipOrderItem[] | undefined,
  baseTemplateItems: WorshipOrderItem[],
  promoted: {
    callToWorship: string
    parsedHymns: {
      openingHymn: string
      sermonHymn: string
      responseHymn: string
      sendingHymn: string
    }
    promotePsalm: boolean
    responsivePsalm: string
    nwPsalmPage: string
    promoteScripture: boolean
    scripture: string
    nwScripturePage: string
    nwScriptureTestament: Page1Data['scriptureTestament']
    sermonTitle: string
  },
): WorshipOrderItem[] {
  if (!Array.isArray(sourceOrderItems)) {
    return baseTemplateItems
  }

  const seenIds = new Set<string>()
  const updatedItems: WorshipOrderItem[] = []

  for (const item of sourceOrderItems) {
    if (!BASE_WORSHIP_ORDER_ID_SET.has(item.id)) continue
    if (seenIds.has(item.id)) continue
    if (isCommunionOrderItem(item) || isRepurposedHymnSlot(item)) continue
    seenIds.add(item.id)

    switch (item.id) {
      case 'call':
        updatedItems.push({
          ...item,
          content: promoted.callToWorship || item.content,
        })
        break
      case 'open-hymn':
        updatedItems.push({ ...item, content: promoted.parsedHymns.openingHymn })
        break
      case 'psalm':
        updatedItems.push(
          promoted.promotePsalm
            ? {
                ...item,
                content: promoted.responsivePsalm,
                page: promoted.nwPsalmPage,
              }
            : { ...item },
        )
        break
      case 'scripture':
        updatedItems.push(
          promoted.promoteScripture
            ? {
                ...item,
                content: promoted.scripture,
                page: promoted.nwScripturePage,
                testament: promoted.nwScriptureTestament,
              }
            : { ...item },
        )
        break
      case 'sermon-hymn':
        updatedItems.push({ ...item, content: promoted.parsedHymns.sermonHymn })
        break
      case 'sermon':
        updatedItems.push({ ...item, content: promoted.sermonTitle })
        break
      case 'response-hymn':
        updatedItems.push({ ...item, content: promoted.parsedHymns.responseHymn })
        break
      case 'sending':
        updatedItems.push({ ...item, content: promoted.parsedHymns.sendingHymn })
        break
      default:
        updatedItems.push({ ...item })
        break
    }
  }

  for (let i = 0; i < baseTemplateItems.length; i++) {
    const template = baseTemplateItems[i]
    if (updatedItems.some((it) => it.id === template.id)) continue

    let restoredItem: WorshipOrderItem
    if (
      template.id === 'open-hymn' ||
      template.id === 'sermon-hymn' ||
      template.id === 'response-hymn'
    ) {
      restoredItem = {
        ...template,
        stand: true,
        label: '讃美歌',
        leader: '一　同',
      }
    } else if (template.id === 'sending') {
      restoredItem = {
        ...template,
        stand: true,
        label: '派遣',
        leader: '一　同',
      }
    } else {
      restoredItem = { ...template }
    }

    let insertAt = -1
    for (let j = i - 1; j >= 0; j--) {
      const prevIdx = updatedItems.findIndex(
        (it) => it.id === baseTemplateItems[j].id,
      )
      if (prevIdx !== -1) {
        insertAt = prevIdx + 1
        break
      }
    }
    if (insertAt === -1) {
      for (let k = i + 1; k < baseTemplateItems.length; k++) {
        const nextIdx = updatedItems.findIndex(
          (it) => it.id === baseTemplateItems[k].id,
        )
        if (nextIdx !== -1) {
          insertAt = nextIdx
          break
        }
      }
    }

    if (insertAt === -1) {
      updatedItems.push(restoredItem)
    } else {
      updatedItems.splice(insertAt, 0, restoredItem)
    }
  }

  return updatedItems
}

export function carryOverToNextWeek(
  doc: BulletinDocument,
  customDefaults?: CustomDefaultsStore,
  schedule?: ScheduleMasterData | null,
): BulletinDocument {
  const store = customDefaults ?? loadCustomDefaults()
  const nextDate = addDaysIso(doc.date, 7)
  const followingDate = addDaysIso(nextDate, 7)
  const followingSchedule = schedule?.weeks[followingDate]
  const ts = Date.now()
  const { nextWeek } = doc.page4

  const nextDensity = (['page1', 'page2', 'page3', 'page4'] as PageKey[]).reduce(
    (acc, pk) => {
      const hasCustom =
        hasCustomPageDefault(store, pk) ||
        PAGE_BLOCK_SPECS[pk].some((spec) =>
          hasCustomBlockDefault(store, pk, spec.key),
        )
      acc[pk] = hasCustom
        ? buildBaselineDensityForPage(pk, store)
        : {
            ...doc.density[pk],
            blockOverrides: cloneBlockOverrides(
              doc.density[pk].blockOverrides,
              pk,
            ),
          }
      return acc
    },
    {} as BulletinDocument['density'],
  )

  const promotedServiceTitle =
    nextWeek.serviceTitle
      .replace(/^[\s\u3000]+|[\s\u3000]+$/g, '')
      .replace(/予告$/, '')
      .replace(/^[\s\u3000]+|[\s\u3000]+$/g, '') || doc.page1.serviceTitle

  const sourceOrderById = new Map<string, WorshipOrderItem>()
  if (Array.isArray(doc.page1.orderItems)) {
    for (const item of doc.page1.orderItems) {
      if (!sourceOrderById.has(item.id)) {
        sourceOrderById.set(item.id, item)
      }
    }
  }

  const getHymnFallback = (
    slotId: 'open-hymn' | 'sermon-hymn' | 'response-hymn' | 'sending',
    scalarFallback: string,
  ): string => {
    const existing = sourceOrderById.get(slotId)
    if (!existing) return scalarFallback
    if (isCommunionOrderItem(existing) || isRepurposedHymnSlot(existing)) {
      return ''
    }
    return existing.content
  }

  const parsedHymns = parseHymnList(nextWeek.hymns, {
    openingHymn: getHymnFallback('open-hymn', doc.page1.openingHymn),
    sermonHymn: getHymnFallback('sermon-hymn', doc.page1.sermonHymn),
    responseHymn: getHymnFallback('response-hymn', doc.page1.responseHymn),
    sendingHymn: getHymnFallback('sending', doc.page1.sendingHymn),
  })

  const promotedThisWeekMeetings: MeetingItem[] =
    doc.page2.nextWeekMeetings.length > 0
      ? doc.page2.nextWeekMeetings.map((m, idx) => ({
          ...m,
          id: `tw-co-${ts}-${idx}`,
        }))
      : doc.page2.thisWeekMeetings.map((m, idx) => ({
          ...m,
          id: `tw-co-${ts}-${idx}`,
        }))

  const generatedReports = buildMeetingReportTemplates(
    doc.page2.thisWeekMeetings,
    doc.date,
  )

  const continuedNotices = doc.notices
    .filter((n) => n.continueNextWeek)
    .map((n, idx) => ({
      ...n,
      id: `notice-co-${ts}-${idx}`,
    }))

  // 次週予告の聖書・交読詩編（本文＋ページ）は、どちらかに入力があればセットで昇格する
  const nwPsalmPage = normalizePageNumberInput(nextWeek.responsivePsalmPage)
  const promotePsalm =
    nextWeek.responsivePsalm.trim().length > 0 || hasPageNumber(nwPsalmPage)
  const nwScripturePage = normalizePageNumberInput(nextWeek.scripturePage)
  const promoteScripture =
    nextWeek.scripture.trim().length > 0 || hasPageNumber(nwScripturePage)
  const nwScriptureTestament = normalizeTestament(nextWeek.scriptureTestament)

  const preservedLongLabelOverrides: BulletinDocument['page1']['longLabelOverrides'] =
    {}
  for (const [k, v] of Object.entries(doc.page1.longLabelOverrides ?? {})) {
    if (!k.startsWith('custom-') && v) {
      preservedLongLabelOverrides[k] = { ...v }
    }
  }
  if (store.longLabelOverrides) {
    for (const [k, v] of Object.entries(store.longLabelOverrides)) {
      if (!k.startsWith('custom-') && v) {
        preservedLongLabelOverrides[k] = { ...v }
      }
    }
  }

  const nextP1ServiceTitleStyle = store.serviceTitleStyles?.[
    'page1.serviceTitleStyle'
  ]
    ? getEffectiveServiceTitleDefault('page1.serviceTitleStyle', store)
    : { ...doc.page1.serviceTitleStyle }
  const nextP1ScriptureStyle = store.serviceTitleStyles?.['page1.scriptureStyle']
    ? getEffectiveServiceTitleDefault('page1.scriptureStyle', store)
    : { ...doc.page1.scriptureStyle }
  const nextLeaderLineStyle =
    store.leaderLineStyle !== undefined
      ? getEffectiveLeaderLineDefault(store)
      : doc.page1.leaderLineStyle
  const nextOfferingDefault = store.offeringLongLabel
    ? getEffectiveOfferingLongLabelDefault(store)
    : {
        scaleX: doc.page3.offeringLongLabelScaleX,
        letterSpacingEm: doc.page3.offeringLongLabelLetterSpacingEm,
      }
  const nextP4ServiceTitleStyle = store.serviceTitleStyles?.[
    'page4.serviceTitleStyle'
  ]
    ? getEffectiveServiceTitleDefault('page4.serviceTitleStyle', store)
    : { ...doc.page4.serviceTitleStyle }
  const nextP4HymnsPsalmStyle = store.nextWeekHymnsPsalmStyle
    ? getEffectiveNextWeekHymnsPsalmDefault(store)
    : normalizeNextWeekHymnsPsalmStyle(doc.page4.nextWeekHymnsPsalmStyle)
  const hasRegularPreset = Boolean(store.regularMeetingsPreset)
  const regularLayoutDefault = getEffectiveRegularMeetingsLayoutDefault(store)
  const nextP4RegularMeetingsStyle = hasCustomRegularMeetingsDefault(store)
    ? getEffectiveRegularMeetingsStyleDefault(store)
    : normalizeRegularMeetingsStyle(doc.page4.regularMeetingsStyle)
  const nextP4RegularMeetings = normalizeRegularMeetings(
    doc.page4.regularMeetings,
    [],
  ).map((rm) => {
    if (!hasRegularPreset) return rm
    const savedItem = findSavedRegularMeetingDefaultItem(rm, store)
    if (!savedItem) return rm
    return {
      ...rm,
      ...extractRegularMeetingItemTuning(savedItem),
    }
  })

  const nextPage1Base: Page1Data = {
    ...doc.page1,
    serviceTitleStyle: nextP1ServiceTitleStyle,
    scriptureStyle: nextP1ScriptureStyle,
    leaderLineStyle: nextLeaderLineStyle,
    longLabelOverrides: preservedLongLabelOverrides,
    startTime: nextWeek.startTime.trim() || doc.page1.startTime,
    serviceTitle: formatWorshipNumerals(promotedServiceTitle),
    callToWorship: nextWeek.callToWorship.trim() || doc.page1.callToWorship,
    openingHymn: parsedHymns.openingHymn,
    responsivePsalm: promotePsalm
      ? nextWeek.responsivePsalm.trim()
      : doc.page1.responsivePsalm,
    responsivePsalmPage: promotePsalm
      ? nwPsalmPage
      : doc.page1.responsivePsalmPage,
    scripture: promoteScripture ? nextWeek.scripture.trim() : doc.page1.scripture,
    scripturePage: promoteScripture ? nwScripturePage : doc.page1.scripturePage,
    scriptureTestament: promoteScripture
      ? nwScriptureTestament
      : doc.page1.scriptureTestament,
    sermonHymn: parsedHymns.sermonHymn,
    sermonTitle: nextWeek.sermonTitle,
    responseHymn: parsedHymns.responseHymn,
    sendingHymn: parsedHymns.sendingHymn,
    specialToggles: {
      anthem: { ...doc.page1.specialToggles.anthem, enabled: false },
      communion: { ...doc.page1.specialToggles.communion, enabled: false },
      birthdayBlessing: {
        ...doc.page1.specialToggles.birthdayBlessing,
        enabled: false,
      },
      elderBlessing: {
        ...doc.page1.specialToggles.elderBlessing,
        enabled: false,
      },
      childBlessing: {
        ...doc.page1.specialToggles.childBlessing,
        enabled: false,
      },
      bereavedIntro: {
        ...doc.page1.specialToggles.bereavedIntro,
        enabled: false,
      },
    },
    customItems: [],
    preacher: nextWeek.preacher,
    presider: nextWeek.presider,
    organist: nextWeek.organist,
    communionServers: '',
    communionDuty: '',
    duties: nextWeek.duties,
    bottomNoteOffsetY: normalizeBottomNoteOffsetY(doc.page1.bottomNoteOffsetY),
  }

  const baseTemplateItems = buildBaseOrderItems(nextPage1Base)
  const nextOrderItems = buildCarryOverOrderItems(
    doc.page1.orderItems,
    baseTemplateItems,
    {
      callToWorship: nextWeek.callToWorship.trim(),
      parsedHymns,
      promotePsalm,
      responsivePsalm: nextWeek.responsivePsalm.trim(),
      nwPsalmPage,
      promoteScripture,
      scripture: nextWeek.scripture.trim(),
      nwScripturePage,
      nwScriptureTestament,
      sermonTitle: nextWeek.sermonTitle,
    },
  )

  return ensureBulletinSchemaVersion({
    ...doc,
    issueNumber: parseIssueNumber(doc.issueNumber, 1) + 1,
    date: nextDate,
    churchHeader: {
      ...doc.churchHeader,
      customIllustrationDataUrl: normalizeCustomIllustrationDataUrl(
        doc.churchHeader.customIllustrationDataUrl,
      ),
      layout: normalizeChurchHeaderLayout(
        doc.churchHeader.layout,
        getEffectiveChurchHeaderLayoutDefault(),
      ),
    },
    density: nextDensity,
    page1: syncPage1FromOrderItems(nextPage1Base, nextOrderItems),
    page2: {
      thisWeekMeetings: promotedThisWeekMeetings,
      nextWeekMeetings: [],
      personalNews: { enabled: false, items: [] },
      seasonalNotice: ((): SeasonalNoticeSection => {
        const prevSeasonal = doc.page2.seasonalNotice
        if (prevSeasonal?.enabled && prevSeasonal.keepNextWeek) {
          return {
            enabled: true,
            title: prevSeasonal.title,
            keepNextWeek: true,
            items: (prevSeasonal.items ?? []).map((item, idx) => ({
              id: `sn-co-${ts}-${idx}`,
              text: item.text,
            })),
          }
        }
        return {
          enabled: false,
          title: '',
          keepNextWeek: false,
          items: [],
        }
      })(),
      reports: '',
      pageImages: [],
    },
    notices: continuedNotices,
    page3: {
      anniversariesPage: 3,
      offeringsPage: 3,
      meetingReportsPage: 3,
      offeringLongLabelScaleX: nextOfferingDefault.scaleX,
      offeringLongLabelLetterSpacingEm: nextOfferingDefault.letterSpacingEm,
      anniversaries: {
        birth: [],
        baptism: [],
        memorial: [],
      },
      offerings: {
        worshipAmount: '',
        monthlyAmount: '',
        extraAmounts: [],
        birth: '',
        baptism: '',
        marriage: '',
        memorial: '',
        thanksgiving: '',
        designated: '',
        specialOfferings: (doc.page3.offerings.specialOfferings ?? [])
          .filter((s) => s.label.trim().length > 0)
          .map((s, idx) => ({
            id: `sp-co-${ts}-${idx}`,
            label: s.label,
            names: '',
            cumulative: '',
            ...(s.labelStyle ? { labelStyle: { ...s.labelStyle } } : {}),
          })),
      },
      meetingReports: generatedReports,
      pageImages: [],
    },
    page4: {
      ...doc.page4,
      serviceTitleStyle: nextP4ServiceTitleStyle,
      nextWeekHymnsPsalmStyle: nextP4HymnsPsalmStyle,
      regularMeetings: nextP4RegularMeetings,
      regularMeetingsPosition: hasRegularPreset
        ? regularLayoutDefault.position
        : doc.page4.regularMeetingsPosition === 'top'
          ? 'top'
          : 'bottom',
      regularMeetingsLabelStyle: hasRegularPreset
        ? regularLayoutDefault.labelStyle
        : doc.page4.regularMeetingsLabelStyle === 'vertical'
          ? 'vertical'
          : 'stacked',
      regularMeetingsColumns: hasRegularPreset
        ? regularLayoutDefault.columns
        : normalizeRegularMeetingsColumns(doc.page4.regularMeetingsColumns),
      regularMeetingsStyle: nextP4RegularMeetingsStyle,
      nextWeek: {
        dateLabel: formatMonthDay(followingDate),
        serviceTitle: '',
        startTime: '10:30',
        sermonTitle: '',
        scripture: '',
        scripturePage: '',
        scriptureTestament: '旧約',
        callToWorship: '',
        hymns: DEFAULT_NEXT_WEEK_HYMNS,
        responsivePsalm: '',
        responsivePsalmPage: '',
        preacher: followingSchedule?.preacher ?? '',
        presider: followingSchedule?.presider ?? '',
        organist: followingSchedule?.organist ?? '',
        duties: followingSchedule?.duties ?? '',
      },
      showSermonMemo: true,
      sermonMemoHeading: '≪説教メモ≫',
      sermonMemoBody: '',
    },
  })
}
