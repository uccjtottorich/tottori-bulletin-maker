import type {
  CustomItemPosition,
  Page1Data,
  SpecialOrderToggles,
  WorshipOrderItem,
} from '../types/bulletin'
import { cleanWorshipLabel } from './autoFit'
import { formatOrderItemPageLabel } from './scripturePage'
import { formatCommunionDutyLine } from './textSanitize'

export interface OrderOfWorshipRow {
  key: string
  stand: boolean
  label: string
  content: string
  leader: string
  subLine?: string
  /** 交読詩編・聖書のページ表記（例: `讃美歌後部 p.21` / `旧約 p.1152`）。空なら非表示 */
  pageLabel: string
}

export interface LongOrderLabelItem {
  key: string
  label: string
  cleanLabel: string
  charCount: number
}

export interface SpecialOrderPreset {
  key: keyof SpecialOrderToggles
  id: string
  label: string
  defaultContent: string
  defaultLeader: string
  defaultStand: boolean
}

export const SPECIAL_ORDER_PRESETS: SpecialOrderPreset[] = [
  {
    key: 'communion',
    id: 'special-communion',
    label: '聖餐式',
    defaultContent: '讃81「主の食卓を囲み」',
    defaultLeader: '一　同',
    defaultStand: false,
  },
  {
    key: 'anthem',
    id: 'special-anthem',
    label: '讃美奉唱',
    defaultContent: '聖歌隊',
    defaultLeader: '聖歌隊',
    defaultStand: false,
  },
  {
    key: 'birthdayBlessing',
    id: 'special-birthday',
    label: '誕生者祝福',
    defaultContent: '讃547「生まれるまえから」',
    defaultLeader: '牧　師',
    defaultStand: false,
  },
  {
    key: 'childBlessing',
    id: 'special-child',
    label: '子ども祝福',
    defaultContent: '',
    defaultLeader: '牧　師',
    defaultStand: false,
  },
  {
    key: 'elderBlessing',
    id: 'special-elder',
    label: '敬老祝福祈祷',
    defaultContent: '',
    defaultLeader: '牧　師',
    defaultStand: false,
  },
  {
    key: 'bereavedIntro',
    id: 'special-bereaved',
    label: '遺族紹介',
    defaultContent: '',
    defaultLeader: '司式者',
    defaultStand: false,
  },
]

export function isCommunionOrderItem(
  item: Pick<WorshipOrderItem, 'label'>,
): boolean {
  return item.label.includes('聖餐')
}

export function hasCommunionOrderItem(page1: Page1Data): boolean {
  return getEffectiveOrderItems(page1).some(isCommunionOrderItem)
}

export const BASE_WORSHIP_ORDER_IDS = [
  'prelude',
  'call',
  'open-hymn',
  'lords-prayer',
  'psalm',
  'creed',
  'scripture',
  'pastoral-prayer',
  'sermon-hymn',
  'sermon',
  'prayer',
  'response-hymn',
  'offering',
  'thanksgiving-prayer',
  'sending',
  'benediction',
  'postlude',
] as const

export function buildBaseOrderItems(page1: Page1Data): WorshipOrderItem[] {
  return [
    {
      id: 'prelude',
      stand: false,
      label: '前奏',
      content: '',
      leader: page1.preludeLeader,
    },
    {
      id: 'call',
      stand: false,
      label: '招詞',
      content: page1.callToWorship,
      leader: page1.callToWorshipLeader,
    },
    {
      id: 'open-hymn',
      stand: page1.openingHymnStand,
      label: '讃美歌',
      content: page1.openingHymn,
      leader: page1.openingHymnLeader,
    },
    {
      id: 'lords-prayer',
      stand: page1.lordsPrayerStand,
      label: '主の祈り',
      content: page1.lordsPrayer,
      leader: page1.lordsPrayerLeader,
    },
    {
      id: 'psalm',
      stand: false,
      label: '交読詩編',
      content: page1.responsivePsalm,
      leader: page1.responsivePsalmLeader,
      page: page1.responsivePsalmPage ?? '',
    },
    {
      id: 'creed',
      stand: false,
      label: '使徒信条',
      content: page1.apostlesCreed,
      leader: page1.apostlesCreedLeader,
    },
    {
      id: 'scripture',
      stand: false,
      label: '聖書',
      content: page1.scripture,
      leader: page1.scriptureLeader,
      page: page1.scripturePage ?? '',
      testament: page1.scriptureTestament ?? '旧約',
    },
    {
      id: 'pastoral-prayer',
      stand: false,
      label: '牧会祈祷',
      content: '',
      leader: page1.pastoralPrayerLeader,
    },
    {
      id: 'sermon-hymn',
      stand: page1.sermonHymnStand,
      label: '讃美歌',
      content: page1.sermonHymn,
      leader: page1.sermonHymnLeader,
    },
    {
      id: 'sermon',
      stand: false,
      label: '説教',
      content: page1.sermonTitle,
      leader: page1.sermonLeader,
    },
    {
      id: 'prayer',
      stand: false,
      label: '祈祷',
      content: '',
      leader: page1.prayerLeader,
    },
    {
      id: 'response-hymn',
      stand: page1.responseHymnStand,
      label: '讃美歌',
      content: page1.responseHymn,
      leader: page1.responseHymnLeader,
    },
    {
      id: 'offering',
      stand: false,
      label: '献金',
      content: page1.offeringContent,
      leader: page1.offeringLeader,
    },
    {
      id: 'thanksgiving-prayer',
      stand: false,
      label: '感謝祈祷',
      content: '',
      leader: page1.thanksgivingPrayerLeader,
    },
    {
      id: 'sending',
      stand: page1.sendingHymnStand,
      label: '派遣',
      content: page1.sendingHymn,
      leader: page1.sendingHymnLeader,
    },
    {
      id: 'benediction',
      stand: page1.benedictionStand,
      label: '祝祷',
      content: '',
      leader: page1.benedictionLeader,
    },
    {
      id: 'postlude',
      stand: false,
      label: '後奏',
      content: '',
      leader: page1.postludeLeader,
    },
  ]
}

export function buildLegacyOrderItems(page1: Page1Data): WorshipOrderItem[] {
  const { specialToggles, customItems } = page1

  const customAt = (pos: CustomItemPosition): WorshipOrderItem[] =>
    customItems
      .filter((c) => c.position === pos)
      .map((c) => ({
        id: `custom-${c.id}`,
        stand: c.stand,
        label: c.label,
        content: c.content,
        leader: c.leader,
      }))

  return [
    {
      id: 'prelude',
      stand: false,
      label: '前奏',
      content: '',
      leader: page1.preludeLeader,
    },
    {
      id: 'call',
      stand: false,
      label: '招詞',
      content: page1.callToWorship,
      leader: page1.callToWorshipLeader,
    },
    {
      id: 'open-hymn',
      stand: page1.openingHymnStand,
      label: '讃美歌',
      content: page1.openingHymn,
      leader: page1.openingHymnLeader,
    },
    {
      id: 'lords-prayer',
      stand: page1.lordsPrayerStand,
      label: '主の祈り',
      content: page1.lordsPrayer,
      leader: page1.lordsPrayerLeader,
    },
    {
      id: 'psalm',
      stand: false,
      label: '交読詩編',
      content: page1.responsivePsalm,
      leader: page1.responsivePsalmLeader,
      page: page1.responsivePsalmPage ?? '',
    },
    {
      id: 'creed',
      stand: false,
      label: '使徒信条',
      content: page1.apostlesCreed,
      leader: page1.apostlesCreedLeader,
    },
    {
      id: 'scripture',
      stand: false,
      label: '聖書',
      content: page1.scripture,
      leader: page1.scriptureLeader,
      page: page1.scripturePage ?? '',
      testament: page1.scriptureTestament ?? '旧約',
    },
    {
      id: 'pastoral-prayer',
      stand: false,
      label: '牧会祈祷',
      content: '',
      leader: page1.pastoralPrayerLeader,
    },
    {
      id: 'sermon-hymn',
      stand: page1.sermonHymnStand,
      label: '讃美歌',
      content: page1.sermonHymn,
      leader: page1.sermonHymnLeader,
    },
    ...(specialToggles.anthem.enabled
      ? [
          {
            id: 'special-anthem',
            stand: specialToggles.anthem.stand,
            label: '讃美奉唱',
            content: specialToggles.anthem.content,
            leader: specialToggles.anthem.leader,
          },
        ]
      : []),
    ...customAt('beforeSermon'),
    {
      id: 'sermon',
      stand: false,
      label: '説教',
      content: page1.sermonTitle,
      leader: page1.sermonLeader,
    },
    {
      id: 'prayer',
      stand: false,
      label: '祈祷',
      content: '',
      leader: page1.prayerLeader,
    },
    ...customAt('afterSermon'),
    {
      id: 'response-hymn',
      stand: page1.responseHymnStand,
      label: '讃美歌',
      content: page1.responseHymn,
      leader: page1.responseHymnLeader,
    },
    ...(specialToggles.communion.enabled
      ? [
          {
            id: 'special-communion',
            stand: specialToggles.communion.stand,
            label: '聖餐式',
            content: specialToggles.communion.content,
            leader: specialToggles.communion.leader,
            subLine: page1.communionDuty || undefined,
          },
        ]
      : []),
    ...(specialToggles.birthdayBlessing.enabled
      ? [
          {
            id: 'special-birthday',
            stand: specialToggles.birthdayBlessing.stand,
            label: '誕生者祝福',
            content: specialToggles.birthdayBlessing.content,
            leader: specialToggles.birthdayBlessing.leader,
          },
        ]
      : []),
    ...(specialToggles.elderBlessing.enabled
      ? [
          {
            id: 'special-elder',
            stand: specialToggles.elderBlessing.stand,
            label: '敬老祝福祈祷',
            content: specialToggles.elderBlessing.content,
            leader: specialToggles.elderBlessing.leader,
          },
        ]
      : []),
    ...(specialToggles.childBlessing.enabled
      ? [
          {
            id: 'special-child',
            stand: specialToggles.childBlessing.stand,
            label: '子ども祝福',
            content: specialToggles.childBlessing.content,
            leader: specialToggles.childBlessing.leader,
          },
        ]
      : []),
    ...(specialToggles.bereavedIntro.enabled
      ? [
          {
            id: 'special-bereaved',
            stand: specialToggles.bereavedIntro.stand,
            label: '遺族紹介',
            content: specialToggles.bereavedIntro.content,
            leader: specialToggles.bereavedIntro.leader,
          },
        ]
      : []),
    ...customAt('beforeOffering'),
    {
      id: 'offering',
      stand: false,
      label: '献金',
      content: page1.offeringContent,
      leader: page1.offeringLeader,
    },
    {
      id: 'thanksgiving-prayer',
      stand: false,
      label: '感謝祈祷',
      content: '',
      leader: page1.thanksgivingPrayerLeader,
    },
    ...customAt('afterOffering'),
    {
      id: 'sending',
      stand: page1.sendingHymnStand,
      label: '派遣',
      content: page1.sendingHymn,
      leader: page1.sendingHymnLeader,
    },
    {
      id: 'benediction',
      stand: page1.benedictionStand,
      label: '祝祷',
      content: '',
      leader: page1.benedictionLeader,
    },
    {
      id: 'postlude',
      stand: false,
      label: '後奏',
      content: '',
      leader: page1.postludeLeader,
    },
  ]
}

export function getEffectiveOrderItems(page1: Page1Data): WorshipOrderItem[] {
  if (Array.isArray(page1.orderItems)) {
    return page1.orderItems
  }
  return buildLegacyOrderItems(page1)
}

export function insertOrderItemAt(
  items: WorshipOrderItem[],
  index: number,
  item: WorshipOrderItem,
): WorshipOrderItem[] {
  const clamped = Math.max(0, Math.min(items.length, index))
  const next = items.slice()
  next.splice(clamped, 0, item)
  return next
}

export function moveOrderItem(
  items: WorshipOrderItem[],
  index: number,
  direction: -1 | 1,
): WorshipOrderItem[] {
  const target = index + direction
  if (index < 0 || index >= items.length || target < 0 || target >= items.length) {
    return items
  }
  const next = items.slice()
  const [moved] = next.splice(index, 1)
  next.splice(target, 0, moved)
  return next
}

export function removeOrderItem(
  items: WorshipOrderItem[],
  id: string,
): WorshipOrderItem[] {
  return items.filter((item) => item.id !== id)
}

export function getOrderInsertOptionLabel(
  item: WorshipOrderItem,
  index: number,
  allItems: WorshipOrderItem[],
): string {
  const trimmed = item.label.trim()
  if (trimmed === '讃美歌') {
    if (item.id === 'open-hymn') return '讃美歌（開会）'
    if (item.id === 'sermon-hymn') return '讃美歌（説教前）'
    if (item.id === 'response-hymn') return '讃美歌（応答）'
  }
  const base = trimmed || '無題'
  const duplicateCount = allItems.filter(
    (other) => (other.label.trim() || '無題') === base,
  ).length
  return duplicateCount > 1 ? `${base}（${index + 1}）` : base
}

export function syncPage1FromOrderItems(
  page1: Page1Data,
  nextItems: WorshipOrderItem[],
): Page1Data {
  const byId = new Map(nextItems.map((it) => [it.id, it]))
  const next: Page1Data = {
    ...page1,
    orderItems: nextItems,
    specialToggles: {
      ...page1.specialToggles,
      communion: {
        ...page1.specialToggles.communion,
        enabled: nextItems.some(isCommunionOrderItem),
      },
    },
  }

  const prelude = byId.get('prelude')
  if (prelude) next.preludeLeader = prelude.leader

  const call = byId.get('call')
  if (call) {
    next.callToWorship = call.content
    next.callToWorshipLeader = call.leader
  }

  const openHymn = byId.get('open-hymn')
  if (openHymn) {
    next.openingHymn = openHymn.content
    next.openingHymnLeader = openHymn.leader
    next.openingHymnStand = openHymn.stand
  }

  const lordsPrayer = byId.get('lords-prayer')
  if (lordsPrayer) {
    next.lordsPrayer = lordsPrayer.content
    next.lordsPrayerLeader = lordsPrayer.leader
    next.lordsPrayerStand = lordsPrayer.stand
  }

  const psalm = byId.get('psalm')
  if (psalm) {
    next.responsivePsalm = psalm.content
    next.responsivePsalmLeader = psalm.leader
    next.responsivePsalmPage = psalm.page ?? ''
  }

  const creed = byId.get('creed')
  if (creed) {
    next.apostlesCreed = creed.content
    next.apostlesCreedLeader = creed.leader
  }

  const scripture = byId.get('scripture')
  if (scripture) {
    next.scripture = scripture.content
    next.scriptureLeader = scripture.leader
    next.scripturePage = scripture.page ?? ''
    next.scriptureTestament = scripture.testament ?? '旧約'
  }

  const pastoral = byId.get('pastoral-prayer')
  if (pastoral) next.pastoralPrayerLeader = pastoral.leader

  const sermonHymn = byId.get('sermon-hymn')
  if (sermonHymn) {
    next.sermonHymn = sermonHymn.content
    next.sermonHymnLeader = sermonHymn.leader
    next.sermonHymnStand = sermonHymn.stand
  }

  const sermon = byId.get('sermon')
  if (sermon) {
    next.sermonTitle = sermon.content
    next.sermonLeader = sermon.leader
  }

  const prayer = byId.get('prayer')
  if (prayer) next.prayerLeader = prayer.leader

  const responseHymn = byId.get('response-hymn')
  if (responseHymn) {
    next.responseHymn = responseHymn.content
    next.responseHymnLeader = responseHymn.leader
    next.responseHymnStand = responseHymn.stand
  }

  const offering = byId.get('offering')
  if (offering) {
    next.offeringContent = offering.content
    next.offeringLeader = offering.leader
  }

  const thanksgiving = byId.get('thanksgiving-prayer')
  if (thanksgiving) next.thanksgivingPrayerLeader = thanksgiving.leader

  const sending = byId.get('sending')
  if (sending) {
    next.sendingHymn = sending.content
    next.sendingHymnLeader = sending.leader
    next.sendingHymnStand = sending.stand
  }

  const benediction = byId.get('benediction')
  if (benediction) {
    next.benedictionLeader = benediction.leader
    next.benedictionStand = benediction.stand
  }

  const postlude = byId.get('postlude')
  if (postlude) next.postludeLeader = postlude.leader

  return next
}

export function applySpecialFlagsToOrderItems(
  page1: Page1Data,
  flags: Record<keyof SpecialOrderToggles, boolean>,
): WorshipOrderItem[] {
  let items = getEffectiveOrderItems(page1).slice()

  for (const preset of SPECIAL_ORDER_PRESETS) {
    const enabled = Boolean(flags[preset.key])
    const matchFn = (it: WorshipOrderItem) =>
      it.id === preset.id ||
      (preset.key === 'communion' && isCommunionOrderItem(it)) ||
      it.label.trim() === preset.label
    const existingIdx = items.findIndex(matchFn)

    if (enabled && existingIdx === -1) {
      const legacyToggle = page1.specialToggles[preset.key]
      const newItem: WorshipOrderItem = {
        id: preset.id,
        label: preset.label,
        content: legacyToggle?.content ?? preset.defaultContent,
        leader: legacyToggle?.leader ?? preset.defaultLeader,
        stand: legacyToggle?.stand ?? preset.defaultStand,
        ...(preset.key === 'communion' && page1.communionDuty
          ? { subLine: page1.communionDuty }
          : {}),
      }
      const anchorId = preset.key === 'anthem' ? 'sermon' : 'offering'
      const anchorIdx = items.findIndex((it) => it.id === anchorId)
      const insertAt = anchorIdx !== -1 ? anchorIdx : items.length
      items = insertOrderItemAt(items, insertAt, newItem)
    } else if (!enabled && existingIdx !== -1) {
      items = items.filter((it) => !matchFn(it))
    }
  }

  return items
}

export function buildOrderOfWorshipRows(page1: Page1Data): OrderOfWorshipRow[] {
  return getEffectiveOrderItems(page1).map((item) => ({
    key: item.id,
    stand: item.stand,
    label: item.label,
    content: item.content,
    leader: item.leader,
    subLine: isCommunionOrderItem(item)
      ? formatCommunionDutyLine(item.subLine ?? page1.communionDuty ?? '')
      : item.subLine,
    pageLabel: formatOrderItemPageLabel(item),
  }))
}

export function getLongOrderLabelItems(
  page1: Page1Data,
): LongOrderLabelItem[] {
  return buildOrderOfWorshipRows(page1).flatMap((row) => {
    const cleanLabel = cleanWorshipLabel(row.label)
    const charCount = Array.from(cleanLabel).length
    if (charCount < 5) return []
    return [
      {
        key: row.key,
        label: row.label.trim() || cleanLabel,
        cleanLabel,
        charCount,
      },
    ]
  })
}
