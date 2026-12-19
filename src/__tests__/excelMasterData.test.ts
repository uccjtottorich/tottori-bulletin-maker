import { describe, expect, it } from 'vitest'
import * as XLSX from 'xlsx'
import { createFactorySamplePreset } from '../data/samplePreset'
import {
  applyMasterDataToBulletin,
  applyNextWeekPreviewFromSchedule,
  detectAndParseExcelFile,
  extractWeeklyAnniversaries,
  type MasterDataCache,
} from '../utils/excelMasterData'

function buildAnniversaryWorkbookBuffer(): ArrayBuffer {
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.aoa_to_sheet([
      ['月', '日', '氏名1', '氏名2'],
      [12, 27, '架空 太郎'],
      [1, 1, '架空 花子', '架空 次郎'],
      [1, 5, '期間外 対象外'],
    ]),
    '誕生',
  )
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.aoa_to_sheet([
      ['月', '日', '氏名'],
      [12, 30, '架空 受洗者'],
    ]),
    '受洗',
  )
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.aoa_to_sheet([
      ['月', '日', '氏名'],
      [1, 2, '架空 故人'],
    ]),
    '就眠',
  )
  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer
}

function buildScheduleWorkbookBuffer(): ArrayBuffer {
  const wb = XLSX.utils.book_new()

  // 12月 - 2026年（2026-12-27週と、月跨ぎ重複の2027-01-03を含む）
  const decRows: unknown[][] = [
    ['凡例: 【ミリアム会】'],
    ['日', '', '', '月', '火', '水', '木', '金', '土'],
    ['12月27日', '', '', '', '', '', '', '', ''],
    ['【CS礼拝】', 'お話：架空 CS担当', '誕生者祝福\n聖餐式\n架空 配餐A・架空 配餐B', '', '', '祈祷会 19:30', '', '', ''],
    ['【主日礼拝】', '説教：架空 牧師', ''],
    ['', '司式：架空 司式者　奏楽：架空 奏楽者', ''],
    ['【受付】', '架空 受付一　架空 受付二', ''],
    ['【献金祈祷】', '架空 受付二', ''],
    // 12月シート末尾に載る翌月1月3日（1月シートが優先されるべき）
    ['1月3日', '', '', '', '', '', '', '', ''],
    ['【CS礼拝】', 'お話：旧月シート', '', '', '', '', '', '', ''],
    ['【主日礼拝】', '説教：旧月シート牧師', ''],
  ]
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(decRows), '12月 - 2026年')

  // 1月 - 2027年（2027-01-03の本番データ）
  const janRows: unknown[][] = [
    ['凡例: 【ミリアム会】'],
    ['日', '', '', '月', '火', '水', '木', '金', '土'],
    ['1月3日', '', '', '', '', '', '', '', ''],
    ['【CS礼拝】', 'お話：架空 新年CS', '新年礼拝', '', '（ミ）例会\n13:30', '', '', '', ''],
    ['【主日礼拝】', '説教：架空 新年牧師\n司式：架空 新年司式　奏楽：架空 新年奏楽', ''],
    ['【受付】', '架空 新年受付', ''],
    ['【献金祈祷】', '架空 新年受付', ''],
  ]
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(janRows), '1月 - 2027年')

  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer
}

describe('Excelマスターデータ解析と週報反映', () => {
  it('記念日Excelを解析し、年跨ぎ（12/27〜1/2）を含む対象週の記念日のみ抽出する', () => {
    const parsed = detectAndParseExcelFile(
      buildAnniversaryWorkbookBuffer(),
      '教会員記念日_架空.xlsx',
    )
    expect(parsed.kind).toBe('anniversaries')
    if (parsed.kind !== 'anniversaries') return

    const weekly = extractWeeklyAnniversaries(parsed.data, '2026-12-27')
    expect(weekly.birth).toHaveLength(2)
    expect(weekly.birth[0]).toMatchObject({
      day: '27日',
      names: '架空 太郎',
    })
    expect(weekly.birth[1]).toMatchObject({
      day: '1日',
      names: '架空 花子　架空 次郎',
    })
    // 1月5日は対象週外なので除外される
    expect(
      weekly.birth.some((entry) => entry.names.includes('期間外')),
    ).toBe(false)

    expect(weekly.baptism[0]).toMatchObject({
      day: '30日',
      names: '架空 受洗者',
    })
    expect(weekly.memorial[0]).toMatchObject({
      day: '2日',
      names: '架空 故人',
    })
  })

  it('月予定表Excelを解析し、奉仕者・◇付与・特別式順・凡例展開・月跨ぎ優先を正確に処理する', () => {
    const parsed = detectAndParseExcelFile(
      buildScheduleWorkbookBuffer(),
      '2026年度月予定表_架空.xlsx',
    )
    expect(parsed.kind).toBe('schedule')
    if (parsed.kind !== 'schedule') return

    const decWeek = parsed.data.weeks['2026-12-27']
    expect(decWeek).toBeDefined()
    expect(decWeek.preacher).toBe('架空 牧師')
    expect(decWeek.presider).toBe('架空 司式者')
    expect(decWeek.organist).toBe('架空 奏楽者')
    expect(decWeek.duties).toBe('架空 受付一　◇架空 受付二')
    expect(decWeek.specials.birthdayBlessing).toBe(true)
    expect(decWeek.specials.communion).toBe(true)
    expect(decWeek.specials.communionServers).toBe('架空 配餐A・架空 配餐B')
    expect(
      decWeek.meetings.some((m) => m.title === '祈祷会' && m.time === '19：30'),
    ).toBe(true)

    // 月跨ぎ重複（2027-01-03）は1月シート側が優先され、凡例略称 （ミ） が展開される
    const janWeek = parsed.data.weeks['2027-01-03']
    expect(janWeek).toBeDefined()
    expect(janWeek.preacher).toBe('架空 新年牧師')
    expect(
      janWeek.meetings.some(
        (m) => m.title.includes('（ミリアム会）例会') && m.time === '13：30',
      ),
    ).toBe(true)

    // schedule-next-only は今週予定を保持し次週予定のみ反映する
    const doc = {
      ...createFactorySamplePreset(),
      date: '2026-12-27',
    }
    const master: MasterDataCache = {
      anniversaries: null,
      schedule: parsed.data,
    }
    const nextOnly = applyMasterDataToBulletin(doc, master, 'schedule-next-only')
    expect(nextOnly.nextDoc.page2.thisWeekMeetings).toEqual(
      doc.page2.thisWeekMeetings,
    )
    expect(
      nextOnly.nextDoc.page2.nextWeekMeetings.some((m) =>
        m.title.includes('（ミリアム会）例会'),
      ),
    ).toBe(true)

    // all スコープは今週の奉仕者・特別式順も反映する
    const allApplied = applyMasterDataToBulletin(doc, master, 'all')
    expect(allApplied.nextDoc.page1.preacher).toBe('架空 牧師')
    expect(allApplied.nextDoc.page1.duties).toBe('架空 受付一　◇架空 受付二')
    expect(allApplied.nextDoc.page1.specialToggles.communion.enabled).toBe(true)
    expect(allApplied.nextDoc.page1.communionServers).toBe(
      '架空 配餐A・架空 配餐B',
    )
  })

  it('非対応フォーマットのExcelファイルを読み込んだ場合はエラーを送出する', () => {
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet([['無関係なシート']]),
      'Sheet1',
    )
    const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer

    expect(() => detectAndParseExcelFile(buf, 'unknown.xlsx')).toThrow()
  })

  it('年跨ぎ（2026-12-27→2027-01-03）・空白入り見出し・YYYY年M月シート名・月初末尾の日のみ表記を正確に解決し、schedule-next-onlyで4面予告奉仕者も反映する', () => {
    const wb = XLSX.utils.book_new()

    // 12月 - 2026年（2026-12-27までしかなく、1月3日の行が存在しないケース）
    const decRows: unknown[][] = [
      ['凡例: 【ミリアム会】'],
      ['日', '', '', '月', '火', '水', '木', '金', '土'],
      ['27', '', '', '', '', '', '', '', ''],
      ['【ＣＳ礼拝】', 'お話：架空 年末CS', '', '', '', '', '', '', ''],
      ['【 主日礼拝 】', '説教：架空 年末牧師', ''],
      ['', '司式：架空 年末司式　奏楽：架空 年末奏楽', ''],
      ['【 受 付 】', '架空 年末一　架空 年末二', ''],
      ['【 献金祈祷 】', '架空 年末一', ''],
    ]
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(decRows), '12月 - 2026年')

    // 1月 - 2027年（先頭行が 12月27日、2週目が日のみの "3"）
    const janRows: unknown[][] = [
      ['凡例: 【ミリアム会】'],
      ['日', '', '', '月', '火', '水', '木', '金', '土'],
      ['12月27日', '', '', '', '', '', '', '', ''],
      ['【CS礼拝】', 'お話：架空 重複CS', '', '', '', '', '', '', ''],
      ['【主日礼拝】', '説教：架空 重複牧師', ''],
      ['3', '', '', '', '', '', '', '', ''],
      ['【CS礼拝】', '冬休み', '', '', '新年会\n13:30', 'シオン会例会\n10:00', '', '', ''],
      ['【 主日礼拝 】', '説教：架空 新年第一牧師', ''],
      ['', '司式：架空 新年第一司式　奏楽：架空 新年第一奏楽', ''],
      ['【 受 付 】', '架空 受付甲　架空 受付乙　架空 受付丙　架空 受付丁', ''],
      ['【 献金祈祷 】', '架空 受付甲', ''],
    ]
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(janRows), '1月 - 2027年')

    // 月跨ぎの日のみ表記（6月シート先頭 "31" -> 2026-05-31、10月シート先頭 "27" -> 2026-09-27）
    const juneRows: unknown[][] = [
      ['日', '', '', '月', '火', '水', '木', '金', '土'],
      ['31', '', '', '', '', '', '', '', ''],
      ['【主日礼拝】', '説教：架空 五月末牧師', ''],
    ]
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(juneRows), '2026年6月')

    const octRows: unknown[][] = [
      ['日', '', '', '月', '火', '水', '木', '金', '土'],
      ['27', '', '', '', '', '', '', '', ''],
      ['【主日礼拝】', '説教：架空 九月末牧師', ''],
    ]
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(octRows), '10月 - 2026年')

    const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer
    const parsed = detectAndParseExcelFile(buf, '2026年度月予定表_架空.xlsx')
    expect(parsed.kind).toBe('schedule')
    if (parsed.kind !== 'schedule') return

    expect(parsed.data.weeks['2026-05-31']?.preacher).toBe('架空 五月末牧師')
    expect(parsed.data.weeks['2026-09-27']?.preacher).toBe('架空 九月末牧師')
    expect(parsed.data.weeks['2026-12-27']?.preacher).toBe('架空 年末牧師')
    expect(parsed.data.weeks['2027-01-03']).toMatchObject({
      preacher: '架空 新年第一牧師',
      presider: '架空 新年第一司式',
      organist: '架空 新年第一奏楽',
      duties: '◇架空 受付甲　架空 受付乙　架空 受付丙　架空 受付丁',
    })
    const jan3Meetings = parsed.data.weeks['2027-01-03'].meetings
    expect(jan3Meetings[0]?.dateText).toBe('1月3日(日)')
    expect(
      jan3Meetings.find((m) => m.title === '新年会')?.dateText,
    ).toBe('1月5日(火)')
    expect(
      jan3Meetings.find((m) => m.title === 'シオン会例会')?.dateText,
    ).toBe('1月6日(水)')

    // 2026-12-27 (No.39) で schedule-next-only を実行 -> 今週予定・1面を保持し4面予告も反映
    const base = createFactorySamplePreset()
    const doc = {
      ...base,
      issueNumber: 39,
      date: '2026-12-27',
      page4: {
        ...base.page4,
        nextWeek: {
          ...base.page4.nextWeek,
          dateLabel: '1月3日',
          preacher: '',
          presider: '',
          organist: '',
          duties: '',
        },
      },
    }
    const master: MasterDataCache = { anniversaries: null, schedule: parsed.data }
    const nextOnly = applyMasterDataToBulletin(doc, master, 'schedule-next-only')
    expect(nextOnly.nextDoc.page1).toEqual(doc.page1)
    expect(nextOnly.nextDoc.page2.thisWeekMeetings).toEqual(
      doc.page2.thisWeekMeetings,
    )
    expect(nextOnly.nextDoc.page2.nextWeekMeetings.length).toBeGreaterThan(0)
    expect(nextOnly.nextDoc.page2.nextWeekMeetings[0]?.dateText).toBe('1月3日(日)')
    expect(
      nextOnly.nextDoc.page2.nextWeekMeetings.find((m) => m.title === '新年会')
        ?.dateText,
    ).toBe('1月5日(火)')
    expect(
      nextOnly.nextDoc.page2.nextWeekMeetings.find(
        (m) => m.title === 'シオン会例会',
      )?.dateText,
    ).toBe('1月6日(水)')
    expect(nextOnly.nextDoc.page4.nextWeek).toMatchObject({
      dateLabel: '1月3日',
      preacher: '架空 新年第一牧師',
      presider: '架空 新年第一司式',
      organist: '架空 新年第一奏楽',
      duties: '◇架空 受付甲　架空 受付乙　架空 受付丙　架空 受付丁',
    })

    // onlyFillEmpty: true は手動入力済みの値を上書きせず空欄のみ補完する
    const partialDoc = {
      ...doc,
      page4: {
        ...doc.page4,
        nextWeek: {
          ...doc.page4.nextWeek,
          dateLabel: '１月３日',
          preacher: '架空 手動入力牧師',
          presider: '',
          organist: '',
          duties: '',
        },
      },
    }
    const filled = applyNextWeekPreviewFromSchedule(partialDoc, parsed.data, {
      onlyFillEmpty: true,
    })
    expect(filled.applied).toBe(true)
    expect(filled.nextDoc.page4.nextWeek).toMatchObject({
      dateLabel: '１月３日',
      preacher: '架空 手動入力牧師',
      presider: '架空 新年第一司式',
      organist: '架空 新年第一奏楽',
      duties: '◇架空 受付甲　架空 受付乙　架空 受付丙　架空 受付丁',
    })

    // 2027-01-03 当週の applyMasterDataToBulletin('schedule-both') でも thisWeekMeetings に先頭ゼロが付かない
    const janDoc = { ...base, issueNumber: 40, date: '2027-01-03' }
    const bothApplied = applyMasterDataToBulletin(
      janDoc,
      master,
      'schedule-both',
    )
    expect(bothApplied.nextDoc.page2.thisWeekMeetings[0]?.dateText).toBe(
      '1月3日(日)',
    )
    expect(
      bothApplied.nextDoc.page2.thisWeekMeetings.find((m) => m.title === '新年会')
        ?.dateText,
    ).toBe('1月5日(火)')
    expect(
      bothApplied.nextDoc.page2.thisWeekMeetings.find(
        (m) => m.title === 'シオン会例会',
      )?.dateText,
    ).toBe('1月6日(水)')
  })
})
