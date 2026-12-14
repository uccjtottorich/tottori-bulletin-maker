import { describe, expect, it } from 'vitest'
import { createFactorySamplePreset } from '../data/samplePreset'
import type { BulletinDocument } from '../types/bulletin'
import { getEffectiveOrderItems } from '../utils/worshipOrder'
import {
  addDaysIso,
  carryOverToNextWeek,
  getCarryOverSummary,
} from '../utils/carryOver'
import {
  getJapaneseFiscalYearLabel,
  getWorkspaceJsonRelativePath,
} from '../utils/workspaceFolder'

describe('次週へ繰越および会計年度切替ロジック', () => {
  it('addDaysIso が月跨ぎ・うるう年・年跨ぎを正確に計算する', () => {
    expect(addDaysIso('2027-03-28', 7)).toBe('2027-04-04')
    expect(addDaysIso('2028-02-27', 7)).toBe('2028-03-05') // 2028年はうるう年
    expect(addDaysIso('2026-12-27', 7)).toBe('2027-01-03')
  })

  it('3月末から4月への繰越で号数+1・日付+7日・年度フォルダ(2026年度→2027年度)が切り替わる', () => {
    const base = createFactorySamplePreset()
    const marchEndDoc: BulletinDocument = {
      ...base,
      issueNumber: 51,
      date: '2027-03-28',
      page1: {
        ...base.page1,
        specialToggles: {
          ...base.page1.specialToggles,
          communion: {
            enabled: true,
            content: '讃81',
            leader: '牧師',
            stand: true,
          },
        },
        communionServers: '架空 配餐者',
      },
      page2: {
        ...base.page2,
        thisWeekMeetings: [
          {
            id: 'tw-1',
            dateText: '3月28日(日)',
            sameAsAbove: false,
            title: 'CS礼拝',
            time: '9：00',
          },
        ],
        nextWeekMeetings: [
          {
            id: 'nw-1',
            dateText: '4月04日(日)',
            sameAsAbove: false,
            title: 'イースターCS礼拝',
            time: '9：00',
          },
        ],
        personalNews: {
          enabled: true,
          items: [{ id: 'pn-1', text: '先週の消息（繰越で消える）' }],
        },
      },
      notices: [
        {
          id: 'n-keep',
          tag: '【伝道委員会】',
          title: '継続お知らせ',
          body: '来週も掲載',
          page: 2,
          continueNextWeek: true,
          bullet: '●',
        },
        {
          id: 'n-drop',
          tag: '【財務委員会】',
          title: '今週のみお知らせ',
          body: '来週は消去',
          page: 2,
          continueNextWeek: false,
          bullet: '●',
        },
      ],
      page3: {
        ...base.page3,
        anniversaries: {
          birth: [{ id: 'b-1', day: '28日', names: '架空 太郎' }],
          baptism: [],
          memorial: [],
        },
        offerings: {
          ...base.page3.offerings,
          worshipAmount: '30,000円',
        },
      },
      page4: {
        ...base.page4,
        nextWeek: {
          dateLabel: '4月4日',
          serviceTitle: '復活節主日礼拝予告',
          startTime: '10:30',
          sermonTitle: '「よみがえりの主」',
          scripture: 'ヨハネ20：1〜18',
          scripturePage: '210',
          scriptureTestament: '新約',
          callToWorship: '93-1-1',
          hymns: '83-146-432-91',
          responsivePsalm: '118：1〜14',
          responsivePsalmPage: '125',
          preacher: '架空 牧師',
          presider: '架空 司式者',
          organist: '架空 奏楽者',
          duties: '架空 受付',
        },
        sermonMemoBody: '先週の説教メモ（繰越で消去）',
      },
    }

    // 繰越前: 2026年度フォルダ
    expect(getJapaneseFiscalYearLabel(marchEndDoc.date)).toBe('2026年度')
    expect(getWorkspaceJsonRelativePath(marchEndDoc)).toBe(
      'json/2026年度/主日週報_2027-03-28.json',
    )

    const summary = getCarryOverSummary(marchEndDoc)
    expect(summary.nextIssue).toBe(52)
    expect(summary.promotedServiceTitle).toBe('復活節主日礼拝')
    expect(summary.continuedNoticesCount).toBe(1)
    expect(summary.removedNoticesCount).toBe(1)

    // 繰越実行
    const aprilDoc = carryOverToNextWeek(marchEndDoc)

    expect(aprilDoc.issueNumber).toBe(52)
    expect(aprilDoc.date).toBe('2027-04-04')
    expect(getJapaneseFiscalYearLabel(aprilDoc.date)).toBe('2027年度')
    expect(getWorkspaceJsonRelativePath(aprilDoc)).toBe(
      'json/2027年度/主日週報_2027-04-04.json',
    )

    // 4面次週予告 -> 1面昇格
    expect(aprilDoc.page1.serviceTitle).toBe('復活節主日礼拝')
    expect(aprilDoc.page1.sermonTitle).toBe('「よみがえりの主」')
    expect(aprilDoc.page1.preacher).toBe('架空 牧師')
    expect(aprilDoc.page1.sermonHymn).toBe('讃146')
    expect(aprilDoc.page1.specialToggles.communion.enabled).toBe(false)
    expect(aprilDoc.page1.communionServers).toBe('')
    // 聖書・交読詩編のページ（旧新約区分含む）もセットで昇格
    expect(aprilDoc.page1.scripturePage).toBe('210')
    expect(aprilDoc.page1.scriptureTestament).toBe('新約')
    expect(aprilDoc.page1.responsivePsalmPage).toBe('125')
    const promotedItems = getEffectiveOrderItems(aprilDoc.page1)
    const promotedScriptureItem = promotedItems.find(
      (it) => it.id === 'scripture',
    )
    expect(promotedScriptureItem?.page).toBe('210')
    expect(promotedScriptureItem?.testament).toBe('新約')
    expect(promotedItems.find((it) => it.id === 'psalm')?.page).toBe('125')

    // 集会予定昇格・集会報告テンプレート生成・継続お知らせ選別
    expect(aprilDoc.page2.thisWeekMeetings[0]?.title).toBe(
      'イースターCS礼拝',
    )
    expect(aprilDoc.page2.nextWeekMeetings).toEqual([])
    expect(aprilDoc.page2.personalNews).toEqual({ enabled: false, items: [] })
    expect(aprilDoc.notices).toHaveLength(1)
    expect(aprilDoc.notices[0]?.title).toBe('継続お知らせ')
    expect(
      aprilDoc.page3.meetingReports.some((r) => r.title === '主日礼拝'),
    ).toBe(true)

    // 記念日・献金・説教メモのリセット
    expect(aprilDoc.page3.anniversaries.birth).toEqual([])
    expect(aprilDoc.page3.offerings.worshipAmount).toBe('')
    expect(aprilDoc.page4.sermonMemoBody).toBe('')
    expect(aprilDoc.page4.nextWeek.dateLabel).toBe('4月11日')
    expect(aprilDoc.page4.nextWeek.scripturePage).toBe('')
    expect(aprilDoc.page4.nextWeek.responsivePsalmPage).toBe('')
  })

  it('日本の会計年度境界（3月31日・4月1日・1月3日）を正確に判定する', () => {
    expect(getJapaneseFiscalYearLabel('2027-03-31')).toBe('2026年度')
    expect(getJapaneseFiscalYearLabel('2027-04-01')).toBe('2027年度')
    expect(getJapaneseFiscalYearLabel('2027-01-03')).toBe('2026年度')
  })
})
