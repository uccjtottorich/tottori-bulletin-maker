import type { CustomItemPosition, Page1Data } from '../types/bulletin'
import { cleanWorshipLabel } from './autoFit'
import { formatCommunionDutyLine } from './textSanitize'

export interface OrderOfWorshipRow {
  key: string
  stand: boolean
  label: string
  content: string
  leader: string
  subLine?: string
}

export interface LongOrderLabelItem {
  key: string
  label: string
  cleanLabel: string
  charCount: number
}

export function buildOrderOfWorshipRows(page1: Page1Data): OrderOfWorshipRow[] {
  const { specialToggles, customItems } = page1

  const customAt = (pos: CustomItemPosition): OrderOfWorshipRow[] =>
    customItems
      .filter((c) => c.position === pos)
      .map((c) => ({
        key: `custom-${c.id}`,
        stand: c.stand,
        label: c.label,
        content: c.content,
        leader: c.leader,
      }))

  return [
    {
      key: 'prelude',
      stand: false,
      label: '前奏',
      content: '',
      leader: page1.preludeLeader,
    },
    {
      key: 'call',
      stand: false,
      label: '招詞',
      content: page1.callToWorship,
      leader: page1.callToWorshipLeader,
    },
    {
      key: 'open-hymn',
      stand: page1.openingHymnStand,
      label: '讃美歌',
      content: page1.openingHymn,
      leader: page1.openingHymnLeader,
    },
    {
      key: 'lords-prayer',
      stand: page1.lordsPrayerStand,
      label: '主の祈り',
      content: page1.lordsPrayer,
      leader: page1.lordsPrayerLeader,
    },
    {
      key: 'psalm',
      stand: false,
      label: '交読詩編',
      content: page1.responsivePsalm,
      leader: page1.responsivePsalmLeader,
    },
    {
      key: 'creed',
      stand: false,
      label: '使徒信条',
      content: page1.apostlesCreed,
      leader: page1.apostlesCreedLeader,
    },
    {
      key: 'scripture',
      stand: false,
      label: '聖書',
      content: page1.scripture,
      leader: page1.scriptureLeader,
    },
    {
      key: 'pastoral-prayer',
      stand: false,
      label: '牧会祈祷',
      content: '',
      leader: page1.pastoralPrayerLeader,
    },
    {
      key: 'sermon-hymn',
      stand: page1.sermonHymnStand,
      label: '讃美歌',
      content: page1.sermonHymn,
      leader: page1.sermonHymnLeader,
    },
    ...(specialToggles.anthem.enabled
      ? [
          {
            key: 'special-anthem',
            stand: specialToggles.anthem.stand,
            label: '讃美奉唱',
            content: specialToggles.anthem.content,
            leader: specialToggles.anthem.leader,
          },
        ]
      : []),
    ...customAt('beforeSermon'),
    {
      key: 'sermon',
      stand: false,
      label: '説教',
      content: page1.sermonTitle,
      leader: page1.sermonLeader,
    },
    {
      key: 'prayer',
      stand: false,
      label: '祈祷',
      content: '',
      leader: page1.prayerLeader,
    },
    ...customAt('afterSermon'),
    {
      key: 'response-hymn',
      stand: page1.responseHymnStand,
      label: '讃美歌',
      content: page1.responseHymn,
      leader: page1.responseHymnLeader,
    },
    ...(specialToggles.communion.enabled
      ? [
          {
            key: 'special-communion',
            stand: specialToggles.communion.stand,
            label: '聖餐式',
            content: specialToggles.communion.content,
            leader: specialToggles.communion.leader,
            subLine: formatCommunionDutyLine(page1.communionDuty ?? ''),
          },
        ]
      : []),
    ...(specialToggles.birthdayBlessing.enabled
      ? [
          {
            key: 'special-birthday',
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
            key: 'special-elder',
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
            key: 'special-child',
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
            key: 'special-bereaved',
            stand: specialToggles.bereavedIntro.stand,
            label: '遺族紹介',
            content: specialToggles.bereavedIntro.content,
            leader: specialToggles.bereavedIntro.leader,
          },
        ]
      : []),
    ...customAt('beforeOffering'),
    {
      key: 'offering',
      stand: false,
      label: '献金',
      content: page1.offeringContent,
      leader: page1.offeringLeader,
    },
    {
      key: 'thanksgiving-prayer',
      stand: false,
      label: '感謝祈祷',
      content: '',
      leader: page1.thanksgivingPrayerLeader,
    },
    ...customAt('afterOffering'),
    {
      key: 'sending',
      stand: page1.sendingHymnStand,
      label: '派遣',
      content: page1.sendingHymn,
      leader: page1.sendingHymnLeader,
    },
    {
      key: 'benediction',
      stand: page1.benedictionStand,
      label: '祝祷',
      content: '',
      leader: page1.benedictionLeader,
    },
    {
      key: 'postlude',
      stand: false,
      label: '後奏',
      content: '',
      leader: page1.postludeLeader,
    },
  ]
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
