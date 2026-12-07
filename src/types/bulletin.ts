export type PageKey = 'page1' | 'page2' | 'page3' | 'page4'

export type FontFamilyKey = 'ud-kyokasho' | 'biz-mincho' | 'yu-mincho' | 'ms-mincho'

export type LeaderLineStyle = 'none' | 'dotted' | 'solid'

export type NoticeBullet = '●' | '○' | 'none'

export type PreviewMode = 'sequential' | 'imposition'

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

export interface ServiceTitleStyle {
  scaleX: number
  letterSpacingEm: number
  fontSizeOffsetPt: number
}

export interface Page1Data {
  startTime: string
  serviceTitle: string
  serviceTitleStyle: ServiceTitleStyle
  scriptureStyle: ServiceTitleStyle
  leaderLineStyle: LeaderLineStyle
  longLabelScaleX: number
  longLabelLetterSpacingEm: number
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
  preacher: string
  presider: string
  organist: string
  communionServers: string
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

export interface Page2Data {
  thisWeekMeetings: MeetingItem[]
  nextWeekMeetings: MeetingItem[]
  personalNews: PersonalNewsSection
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

export interface BulletinDocument {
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
