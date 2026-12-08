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
  | 'p3-notices'
  | 'p3-anniversaries'
  | 'p3-offerings'
  | 'p3-meeting-reports'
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

export interface ChurchHeader {
  denomination: string
  churchName: string
  founded: string
  pastors: string
  address: string
  contact: string
  homepage: string
  showIllustration: boolean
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

export interface WorshipOrderItem {
  id: string
  label: string
  content: string
  leader: string
  stand: boolean
  subLine?: string
}

export interface ServiceTitleStyle {
  scaleX: number
  letterSpacingEm: number
  fontSizeOffsetPt: number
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
  responsivePsalmLeader: string
  apostlesCreed: string
  apostlesCreedLeader: string
  scripture: string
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
}

export interface MeetingItem {
  id: string
  dateText: string
  sameAsAbove: boolean
  title: string
  time: string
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

export interface Page2Data {
  thisWeekMeetings: MeetingItem[]
  nextWeekMeetings: MeetingItem[]
  personalNews: PersonalNewsSection
  seasonalNotice?: SeasonalNoticeSection
  reports: string
}

export interface AnniversaryEntry {
  id: string
  day: string
  names: string
}

export interface SpecialOfferingEntry {
  id: string
  label: string
  names: string
  cumulative: string
}

export interface OfferingData {
  worshipAmount: string
  monthlyAmount: string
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
  offeringLongLabelScaleX: number
  offeringLongLabelLetterSpacingEm: number
  anniversaries: {
    birth: AnniversaryEntry[]
    baptism: AnniversaryEntry[]
    memorial: AnniversaryEntry[]
  }
  offerings: OfferingData
  meetingReports: MeetingReportItem[]
}

export interface NextWeekPreviewData {
  dateLabel: string
  serviceTitle: string
  startTime: string
  sermonTitle: string
  scripture: string
  callToWorship: string
  hymns: string
  responsivePsalm: string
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
}

export interface Page4Data {
  nextWeek: NextWeekPreviewData
  serviceTitleStyle: ServiceTitleStyle
  sermonMemoHeading: string
  sermonMemoBody: string
  forWorship: string[]
  forFaithLife: string
  regularMeetings: RegularMeeting[]
  regularMeetingsPosition: 'bottom' | 'top'
  regularMeetingsLabelStyle: 'stacked' | 'vertical'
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
  leaderLineStyle?: LeaderLineStyle
  longLabelOverrides?: Record<string, LongLabelStyle>
  offeringLongLabel?: LongLabelStyle
}

export const CURRENT_BULLETIN_SCHEMA_VERSION = 1 as const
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
