export type PageKey = 'page1' | 'page2' | 'page3' | 'page4'

export type FontFamilyKey = 'ud-kyokasho' | 'biz-mincho' | 'yu-mincho' | 'ms-mincho'

export type LeaderLineStyle = 'none' | 'dotted' | 'solid'

export type NoticeBullet = '●' | '○' | 'none'

export type PreviewMode = 'single' | 'sequential' | 'imposition'

export type EditorSectionId =
  | 'p1-issue'
  | 'p1-church-header'
  | 'p1-order'
  | 'p1-ministers'
  | 'p1-note'
  | 'p2-seasonal-notice'
  | 'p2-this-week'
  | 'p2-next-week'
  | 'p2-personal-news'
  | 'p2-reports'
  | 'p2-notices'
  | 'p2-images'
  | 'p3-notices'
  | 'p3-anniversaries'
  | 'p3-offerings'
  | 'p3-meeting-reports'
  | 'p3-images'
  | 'p4-next-week'
  | 'p4-sermon-memo'
  | 'p4-worship-guide'
  | 'p4-regular-meetings'

export interface BlockLayoutOffsets {
  fontSizeOffsetPt: number
  lineHeightOffset: number
  paragraphSpacingOffsetPt: number
  sectionSpacingOffsetPt: number
}

export interface PageDensitySettings {
  fontSizePt: number
  lineHeight: number
  paragraphSpacingPt: number
  sectionSpacingPt: number
  blockOverrides: Record<string, BlockLayoutOffsets>
}

export interface PageMeasurement {
  usedHeight: number
  availableHeight: number
  occupancy: number
  overflowPx: number
  isOverflowing: boolean
}

export interface HeaderElementLayout {
  /** 文字サイズ倍率（%・基準 100） */
  scale: number
  /** X軸の微調整オフセット（mm・基準 0） */
  offsetX: number
}

export interface HeaderIllustrationLayout {
  /** イラスト拡大・縮小倍率（%・基準 100） */
  scale: number
  /** X軸の微調整オフセット（mm・基準 0） */
  offsetX: number
  /** Y軸の微調整オフセット（mm・基準 0） */
  offsetY: number
}

export interface HeaderInfoBlockLayout {
  /** 情報ブロック文字サイズ倍率（%・基準 100） */
  fontScale: number
  /** 情報ブロック行間（基準 1.19） */
  lineHeight: number
}

export interface ChurchHeaderLayout {
  illustration: HeaderIllustrationLayout
  bulletinTitle: HeaderElementLayout
  denomination: HeaderElementLayout
  churchName: HeaderElementLayout
  infoBlock: HeaderInfoBlockLayout
}

export interface ChurchHeader {
  denomination: string
  churchName: string
  founded: string
  pastors: string
  address: string
  contact: string
  homepage: string
  showIllustration: boolean
  customIllustrationDataUrl?: string
  layout?: ChurchHeaderLayout
}

export interface SpecialToggleEntry {
  enabled: boolean
  content: string
  leader: string
  stand: boolean
}

export interface SpecialOrderToggles {
  anthem: SpecialToggleEntry
  communion: SpecialToggleEntry
  birthdayBlessing: SpecialToggleEntry
  elderBlessing: SpecialToggleEntry
  childBlessing: SpecialToggleEntry
  bereavedIntro: SpecialToggleEntry
}

export type CustomItemPosition =
  | 'beforeSermon'
  | 'afterSermon'
  | 'beforeOffering'
  | 'afterOffering'

export interface CustomWorshipItem {
  id: string
  position: CustomItemPosition
  label: string
  content: string
  leader: string
  stand: boolean
}

/** 聖書本文のページ区分（印刷時は `旧約 p.xxx` / `新約 p.xxx`） */
export type BibleTestament = '旧約' | '新約'

export interface WorshipOrderItem {
  id: string
  label: string
  content: string
  leader: string
  stand: boolean
  subLine?: string
  /** 交読詩編・聖書のページ番号（半角数字とハイフンのみ。接頭辞は保存しない） */
  page?: string
  /** 聖書本文の旧約/新約区分（聖書項目のみ使用） */
  testament?: BibleTestament
}

export interface ServiceTitleStyle {
  scaleX: number
  letterSpacingEm: number
  fontSizeOffsetPt: number
}

export interface NextWeekHymnsPsalmStyle {
  scaleX: number
  letterSpacingEm: number
  itemGapEm: number
}

export interface LongLabelStyle {
  scaleX: number
  letterSpacingEm: number
}

export interface Page1Data {
  startTime: string
  serviceTitle: string
  serviceTitleStyle: ServiceTitleStyle
  scriptureStyle: ServiceTitleStyle
  leaderLineStyle: LeaderLineStyle
  /** @deprecated Legacy global setting kept optional for JSON backward compatibility */
  longLabelScaleX?: number
  /** @deprecated Legacy global setting kept optional for JSON backward compatibility */
  longLabelLetterSpacingEm?: number
  longLabelOverrides: Record<string, LongLabelStyle>
  preludeLeader: string
  callToWorship: string
  callToWorshipLeader: string
  openingHymn: string
  openingHymnLeader: string
  openingHymnStand: boolean
  lordsPrayer: string
  lordsPrayerLeader: string
  lordsPrayerStand: boolean
  responsivePsalm: string
  /** 交読詩編ページ（数字・ハイフンのみ。出力時 `讃美歌後部 p.{page}`） */
  responsivePsalmPage: string
  responsivePsalmLeader: string
  apostlesCreed: string
  apostlesCreedLeader: string
  scripture: string
  /** 聖書本文ページ（数字・ハイフンのみ。出力時 `{testament} p.{page}`） */
  scripturePage: string
  scriptureTestament: BibleTestament
  scriptureLeader: string
  pastoralPrayerLeader: string
  sermonHymn: string
  sermonHymnLeader: string
  sermonHymnStand: boolean
  sermonTitle: string
  sermonLeader: string
  prayerLeader: string
  responseHymn: string
  responseHymnLeader: string
  responseHymnStand: boolean
  offeringContent: string
  offeringLeader: string
  thanksgivingPrayerLeader: string
  sendingHymn: string
  sendingHymnLeader: string
  sendingHymnStand: boolean
  benedictionLeader: string
  benedictionStand: boolean
  postludeLeader: string
  specialToggles: SpecialOrderToggles
  customItems: CustomWorshipItem[]
  orderItems?: WorshipOrderItem[]
  preacher: string
  presider: string
  organist: string
  communionServers: string
  communionDuty: string
  duties: string
  bottomNote: string
  /** 下部注記（起立案内）のY軸位置オフセット（mm、既定値 0） */
  bottomNoteOffsetY?: number
}

export interface MeetingItem {
  id: string
  dateText: string
  sameAsAbove: boolean
  title: string
  time: string
  /** 集会名の字間調整（単位: em、既定値 0 / 範囲 -0.12〜+0.05） */
  letterSpacing?: number
}

export interface NoticeItem {
  id: string
  title: string
  tag: string
  body: string
  bullet: NoticeBullet
  page: 2 | 3
  continueNextWeek: boolean
}

export interface PersonalNewsItem {
  id: string
  text: string
}

export interface PersonalNewsSection {
  enabled: boolean
  items: PersonalNewsItem[]
}

export interface SeasonalNoticeItem {
  id: string
  text: string
}

export interface SeasonalNoticeSection {
  enabled: boolean
  title: string
  keepNextWeek: boolean
  items: SeasonalNoticeItem[]
}

export interface PageImageItem {
  id: string
  dataUrl: string
  name?: string
  /** Page-relative left position (%, 0–100) */
  x: number
  /** Page-relative top position (%, 0–100) */
  y: number
  /** Page-relative width (%, 10–100; height auto-preserves aspect ratio) */
  width: number
  /** Opacity (%, 10–100) */
  opacity: number
  /** Place behind text when true (default false = front overlay) */
  behindText: boolean
}

export interface Page2Data {
  thisWeekMeetings: MeetingItem[]
  nextWeekMeetings: MeetingItem[]
  personalNews: PersonalNewsSection
  seasonalNotice?: SeasonalNoticeSection
  reports: string
  pageImages: PageImageItem[]
}

export interface AnniversaryEntry {
  id: string
  day: string
  names: string
}

export type OfferingAmountPosition =
  | 'afterHeader'
  | 'afterStandard'
  | 'bottom'
  | `afterSpecial:${string}`

export interface OfferingAmountItem {
  id: string
  label: string
  amount: string
  position?: OfferingAmountPosition
}

export type OfferingLabelWidthMode = 'fixed' | 'free'

export interface OfferingLabelStyle {
  widthMode: OfferingLabelWidthMode
  scaleX: number
  letterSpacingEm: number
}

export interface SpecialOfferingEntry {
  id: string
  label: string
  names: string
  cumulative: string
  labelStyle?: OfferingLabelStyle
}

export interface OfferingData {
  worshipAmount: string
  monthlyAmount: string
  extraAmounts?: OfferingAmountItem[]
  birth: string
  baptism: string
  marriage: string
  memorial: string
  thanksgiving: string
  designated: string
  specialOfferings: SpecialOfferingEntry[]
}

export interface MeetingReportItem {
  id: string
  dateText: string
  sameAsAbove: boolean
  title: string
  count: string
}

export interface Page3Data {
  anniversariesPage: 2 | 3
  offeringsPage: 2 | 3
  meetingReportsPage: 3 | 4
  offeringLongLabelScaleX: number
  offeringLongLabelLetterSpacingEm: number
  anniversaries: {
    birth: AnniversaryEntry[]
    baptism: AnniversaryEntry[]
    memorial: AnniversaryEntry[]
  }
  offerings: OfferingData
  meetingReports: MeetingReportItem[]
  pageImages: PageImageItem[]
}

export const DEFAULT_NEXT_WEEK_HYMNS = '83-  -  -91'

export interface NextWeekPreviewData {
  dateLabel: string
  serviceTitle: string
  startTime: string
  sermonTitle: string
  scripture: string
  scripturePage: string
  scriptureTestament: BibleTestament
  callToWorship: string
  hymns: string
  responsivePsalm: string
  responsivePsalmPage: string
  preacher: string
  presider: string
  organist: string
  duties: string
}

export interface RegularMeeting {
  id: string
  name: string
  day: string
  time: string
  /** 集会名の個別字間補正（単位: em、既定値 0 / 範囲 -0.15〜+0.30） */
  nameLetterSpacing?: number
  /** 集会名の個別横幅倍率（単位: %、既定値 100 / 範囲 65〜110） */
  nameScaleX?: number
  /** 曜日・頻度の個別字間補正（単位: em、既定値 0 / 範囲 -0.15〜+0.30） */
  dayLetterSpacing?: number
  /** 曜日・頻度の個別横幅倍率（単位: %、既定値 100 / 範囲 65〜110） */
  dayScaleX?: number
  /** 曜日・頻度の個別X位置補正（単位: mm、既定値 0 / 範囲 -3.0〜+3.0） */
  dayOffsetX?: number
  /** 時刻の個別字間補正（単位: em、既定値 0 / 範囲 -0.15〜+0.30） */
  timeLetterSpacing?: number
  /** 時刻の個別横幅倍率（単位: %、既定値 100 / 範囲 65〜110） */
  timeScaleX?: number
}

export type RegularMeetingsColumns = 1 | 2

export interface RegularMeetingsStyle {
  /** フォントサイズ補正（基準からの差分 pt・既定値 0 / 範囲 -3.5〜+2.0） */
  fontSizeOffsetPt: number
  /** 字間（em・既定値 0 / 範囲 -0.10〜+0.10） */
  letterSpacingEm: number
  /** 行間補正（倍率差・既定値 0 / 範囲 -0.30〜+0.50） */
  lineHeightOffset: number
  /** 2列時の左右列間隔（mm・既定値 4.0 / 範囲 1.0〜12.0） */
  columnGapMm: number
  /** 曜日・頻度列の一括X位置補正（mm・既定値 0 / 範囲 -3.0〜+3.0） */
  dayOffsetX: number
}

export interface RegularMeetingItemTuning {
  nameLetterSpacing: number
  nameScaleX: number
  dayLetterSpacing: number
  dayScaleX: number
  dayOffsetX: number
  timeLetterSpacing: number
  timeScaleX: number
}

export interface RegularMeetingsDefaultPreset {
  style: RegularMeetingsStyle
  columns: RegularMeetingsColumns
  position: 'bottom' | 'top'
  labelStyle: 'stacked' | 'vertical'
  /** 保存時点の定例集会リスト構成（名称・曜日・時刻・順序・個別調整値を含む） */
  items: RegularMeeting[]
}

export interface Page4Data {
  nextWeek: NextWeekPreviewData
  serviceTitleStyle: ServiceTitleStyle
  nextWeekHymnsPsalmStyle: NextWeekHymnsPsalmStyle
  showSermonMemo: boolean
  sermonMemoHeading: string
  sermonMemoBody: string
  forWorship: string[]
  forFaithLife: string
  regularMeetings: RegularMeeting[]
  regularMeetingsPosition: 'bottom' | 'top'
  regularMeetingsLabelStyle: 'stacked' | 'vertical'
  regularMeetingsColumns: RegularMeetingsColumns
  regularMeetingsStyle: RegularMeetingsStyle
}

export interface CustomLayoutDefault {
  fontSizePt: number
  lineHeight: number
  paragraphSpacingPt: number
  sectionSpacingPt: number
}

export type ServiceTitleStyleKey =
  | 'page1.serviceTitleStyle'
  | 'page1.scriptureStyle'
  | 'page4.serviceTitleStyle'

export interface CustomDefaultsStore {
  version: 1
  pages?: Partial<Record<PageKey, CustomLayoutDefault>>
  blocks?: Record<string, CustomLayoutDefault>
  serviceTitleStyles?: Partial<Record<ServiceTitleStyleKey, ServiceTitleStyle>>
  nextWeekHymnsPsalmStyle?: NextWeekHymnsPsalmStyle
  regularMeetingsStyle?: RegularMeetingsStyle
  regularMeetingsPreset?: RegularMeetingsDefaultPreset
  leaderLineStyle?: LeaderLineStyle
  longLabelOverrides?: Record<string, LongLabelStyle>
  offeringLongLabel?: LongLabelStyle
}

/**
 * 週報JSONのスキーマ世代。
 * - 1: 初期構造（交読詩編・聖書のページは本文文字列内に `（旧約p.1152）` 等で混在）
 * - 2: 交読詩編・聖書のページを `responsivePsalmPage` / `scripturePage` / `scriptureTestament`
 *      （式順項目は `page` / `testament`）へ分離
 * - 3: 3面セクションの出力ページ指定（`anniversariesPage` / `offeringsPage` / `meetingReportsPage`）
 *      および 4面「説教メモ」表示切替（`showSermonMemo`）を追加
 */
export const CURRENT_BULLETIN_SCHEMA_VERSION = 3 as const
export type BulletinSchemaVersion = typeof CURRENT_BULLETIN_SCHEMA_VERSION

export interface BulletinDocument {
  schemaVersion: BulletinSchemaVersion
  version: 1
  issueNumber: number
  date: string
  fontFamily: FontFamilyKey
  churchHeader: ChurchHeader
  density: Record<PageKey, PageDensitySettings>
  page1: Page1Data
  page2: Page2Data
  notices: NoticeItem[]
  page3: Page3Data
  page4: Page4Data
}
