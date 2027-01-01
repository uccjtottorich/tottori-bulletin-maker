import React, { useState } from 'react'
import { cleanup, fireEvent, render, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { Page4Editor } from '../components/editor/Page4Editor'
import { Page4Preview } from '../components/preview/Page4Preview'
import {
  createFactorySamplePreset,
  createSamplePreset,
} from '../data/samplePreset'
import {
  type BulletinDocument,
  DEFAULT_NEXT_WEEK_HYMNS,
} from '../types/bulletin'
import {
  BASE_WORSHIP_ORDER_IDS,
  buildBaseOrderItems,
  getEffectiveOrderItems,
} from '../utils/worshipOrder'
import {
  addDaysIso,
  carryOverToNextWeek,
  formatMonthDayWithWeekday,
  getCarryOverSummary,
} from '../utils/carryOver'
import type { ScheduleMasterData } from '../utils/excelMasterData'
import {
  parseBulletinJson,
  serializeBulletinJson,
  SESSION_DRAFT_STORAGE_KEY,
} from '../utils/storage'
import {
  getJapaneseFiscalYearLabel,
  getWorkspaceJsonRelativePath,
} from '../utils/workspaceFolder'

describe('次週へ繰越および会計年度切替ロジック', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    localStorage.clear()
    sessionStorage.clear()
  })
  it('addDaysIso が月跨ぎ・うるう年・年跨ぎを正確に計算する', () => {
    expect(addDaysIso('2027-03-28', 7)).toBe('2027-04-04')
    expect(addDaysIso('2028-02-27', 7)).toBe('2028-03-05') // 2028年はうるう年
    expect(addDaysIso('2026-12-27', 7)).toBe('2027-01-03')
  })

  it('formatMonthDayWithWeekday が月・日の先頭ゼロを付けずに整形する', () => {
    expect(formatMonthDayWithWeekday('2027-01-03')).toBe('1月3日(日)')
    expect(formatMonthDayWithWeekday('2027-01-05')).toBe('1月5日(火)')
    expect(formatMonthDayWithWeekday('2026-12-27')).toBe('12月27日(日)')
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
    expect(aprilDoc.page4.nextWeek.hymns).toBe(DEFAULT_NEXT_WEEK_HYMNS)
    expect(aprilDoc.page4.nextWeek.scripturePage).toBe('')
    expect(aprilDoc.page4.nextWeek.responsivePsalmPage).toBe('')
  })

  it('日本の会計年度境界（3月31日・4月1日・1月3日）を正確に判定する', () => {
    expect(getJapaneseFiscalYearLabel('2027-03-31')).toBe('2026年度')
    expect(getJapaneseFiscalYearLabel('2027-04-01')).toBe('2027年度')
    expect(getJapaneseFiscalYearLabel('2027-01-03')).toBe('2026年度')
  })

  it('次週礼拝予告の「讃美歌」は初回起動・新規作成時にデフォルト値 "83-  -  -91" となり、自由に編集・追記できる', () => {
    expect(DEFAULT_NEXT_WEEK_HYMNS).toBe('83-  -  -91')
    expect(createSamplePreset().page4.nextWeek.hymns).toBe('83-  -  -91')

    // 初回起動時の App 入力欄に value としてセットされ、readOnly ではなく自由編集可能であること
    const appView = render(React.createElement(App))
    const hymnInput = appView.getByLabelText(
      '次週 讃美歌',
    ) as HTMLInputElement
    expect(hymnInput.value).toBe('83-  -  -91')
    expect(hymnInput.readOnly).toBe(false)

    // 間の2曲を書き足す・5曲以上に書き換える編集がそのまま反映されること
    fireEvent.change(hymnInput, { target: { value: '83-229-580-91' } })
    expect(hymnInput.value).toBe('83-229-580-91')

    fireEvent.change(hymnInput, { target: { value: '83-229-580-123-91' } })
    expect(hymnInput.value).toBe('83-229-580-123-91')

    // 「初期サンプルデータを復元（新規作成）」でもデフォルト値 "83-  -  -91" が復元されること
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    fireEvent.click(appView.getByRole('button', { name: /データ・保管庫/ }))
    fireEvent.click(
      appView.getByRole('button', { name: /初期サンプルデータを復元/ }),
    )
    expect(
      (appView.getByLabelText('次週 讃美歌') as HTMLInputElement).value,
    ).toBe('83-  -  -91')
  })

  it('未記入デフォルト ("83-  -  -91" / "８３-  -  -９１") や一部空欄のまま繰り越しても1面の説教前・応答讃美歌を誤上書きせず、次週枠はデフォルトに戻る', () => {
    const base = createFactorySamplePreset()
    base.page1.openingHymn = '讃83(1)「聖なるかな」'
    base.page1.sermonHymn = '讃235「久しく待ちにし」'
    base.page1.responseHymn = '讃432「重荷を負う者」'
    base.page1.sendingHymn = '讃91「神の恵みゆたかに受け」'

    // 半角デフォルトのまま繰越
    const docHalf = {
      ...base,
      page4: {
        ...base.page4,
        nextWeek: { ...base.page4.nextWeek, hymns: '83-  -  -91' },
      },
    }
    const carriedHalf = carryOverToNextWeek(docHalf)
    expect(carriedHalf.page1.openingHymn).toBe('讃83(1)「聖なるかな」')
    expect(carriedHalf.page1.sermonHymn).toBe('讃235「久しく待ちにし」')
    expect(carriedHalf.page1.responseHymn).toBe('讃432「重荷を負う者」')
    expect(carriedHalf.page1.sendingHymn).toBe('讃91「神の恵みゆたかに受け」')
    expect(carriedHalf.page4.nextWeek.hymns).toBe('83-  -  -91')

    // 全角整形後＋1曲だけ記入した状態での繰越
    const docPartial = {
      ...base,
      page4: {
        ...base.page4,
        nextWeek: { ...base.page4.nextWeek, hymns: '８３-229-  -９１' },
      },
    }
    const carriedPartial = carryOverToNextWeek(docPartial)
    expect(carriedPartial.page1.sermonHymn).toBe('讃229')
    expect(carriedPartial.page1.responseHymn).toBe('讃432「重荷を負う者」')
    expect(carriedPartial.page4.nextWeek.hymns).toBe('83-  -  -91')
  })

  it('既存JSON読み込み時は保存済みの讃美歌値（5曲以上・変更済み・空文字）を優先し、未定義の旧JSONのみデフォルト補完する', () => {
    // 5曲以上
    const fiveSongsDoc = createFactorySamplePreset()
    fiveSongsDoc.page4.nextWeek.hymns = '83-229-580-123-91'
    const loadedFive = parseBulletinJson(serializeBulletinJson(fiveSongsDoc))
    expect(loadedFive.page4.nextWeek.hymns).toBe('83-229-580-123-91')

    // 自由記述の変更済み文字列
    const customDoc = createFactorySamplePreset()
    customDoc.page4.nextWeek.hymns = '83-100-200'
    const loadedCustom = parseBulletinJson(serializeBulletinJson(customDoc))
    expect(loadedCustom.page4.nextWeek.hymns).toBe('83-100-200')

    // 意図的に空文字で保存されたJSON
    const emptyDoc = createFactorySamplePreset()
    emptyDoc.page4.nextWeek.hymns = ''
    const loadedEmpty = parseBulletinJson(serializeBulletinJson(emptyDoc))
    expect(loadedEmpty.page4.nextWeek.hymns).toBe('')

    // page4.nextWeek.hymns 自体が存在しない旧JSON
    const legacyNoHymns = parseBulletinJson(
      JSON.stringify({
        version: 1,
        page4: { nextWeek: { dateLabel: '12月20日' } },
      }),
    )
    expect(legacyNoHymns.page4.nextWeek.hymns).toBe('83-  -  -91')
  })

  it('「数字表記を整える」実行時もデフォルト値や5曲入力の表記が崩れずプレビューと整合する', () => {
    function Page4Harness() {
      const [doc, setDoc] = useState<BulletinDocument>(() =>
        createFactorySamplePreset(),
      )
      return React.createElement(
        'div',
        null,
        React.createElement(Page4Editor, {
          doc,
          onUpdateDoc: setDoc,
          onChangeDensity: (next) =>
            setDoc((prev) => ({
              ...prev,
              density: { ...prev.density, page4: next },
            })),
        }),
        React.createElement(Page4Preview, { doc }),
      )
    }

    const view = render(React.createElement(Page4Harness))
    const input = view.getByLabelText('次週 讃美歌') as HTMLInputElement
    expect(input.value).toBe('83-  -  -91')

    fireEvent.click(view.getByRole('button', { name: '数字表記を整える' }))
    expect(input.value).toBe('８３-  -  -９１')
    expect(
      view.getByText('８３-  -  -９１', { normalizer: (s) => s }),
    ).toBeTruthy()

    // 5曲入力でも整形が崩れないこと
    fireEvent.change(input, { target: { value: '83-229-580-123-91' } })
    fireEvent.click(view.getByRole('button', { name: '数字表記を整える' }))
    expect(input.value).toBe('８３-２２９-５８０-１２３-９１')
  })

  it('蝋燭点火・奉唱・聖餐式などで説教前・献金前の讃美歌行が欠落した週報を繰り越すと17項目に復元し4曲を正確に割り当てる', () => {
    const base = createFactorySamplePreset()
    const baseItems = buildBaseOrderItems(base.page1)
    const specialOrderItems = baseItems.flatMap((item) => {
      if (item.id === 'prelude') {
        return [
          item,
          {
            id: 'custom-candle',
            stand: false,
            label: '蝋燭点火',
            content: 'アドベントクランツ',
            leader: 'CS代表',
          },
        ]
      }
      if (item.id === 'sermon-hymn') {
        return [
          {
            id: 'custom-anthem',
            stand: false,
            label: '奉唱',
            content: '聖歌隊特別曲',
            leader: '聖歌隊',
          },
        ]
      }
      if (item.id === 'response-hymn') {
        return [
          {
            id: 'custom-communion',
            stand: false,
            label: '聖餐式',
            content: '讃81「主の食卓を囲み」',
            leader: '一　同',
          },
        ]
      }
      return [item]
    })

    // 15 base items + 3 special items = 18 items
    expect(specialOrderItems).toHaveLength(18)

    const doc: BulletinDocument = {
      ...base,
      page1: {
        ...base.page1,
        orderItems: specialOrderItems,
      },
      page4: {
        ...base.page4,
        nextWeek: {
          ...base.page4.nextWeek,
          hymns: '83-269-278-91',
        },
      },
    }

    const carried = carryOverToNextWeek(doc)
    const items = carried.page1.orderItems ?? []

    expect(items).toHaveLength(17)
    expect(items.map((it) => it.id)).toEqual([...BASE_WORSHIP_ORDER_IDS])

    // 1) 招詞の次: ◎ 讃美歌
    expect(items[1].id).toBe('call')
    expect(items[2]).toMatchObject({
      id: 'open-hymn',
      stand: true,
      label: '讃美歌',
      content: '讃83(1)「聖なるかな」',
    })

    // 2) 牧会祈祷の次 / 説教の前: ◎ 讃美歌
    expect(items[7].id).toBe('pastoral-prayer')
    expect(items[8]).toMatchObject({
      id: 'sermon-hymn',
      stand: true,
      label: '讃美歌',
      content: '讃269',
      leader: '一　同',
    })
    expect(items[9].id).toBe('sermon')

    // 3) 祈祷の次 / 献金の前: ◎ 讃美歌
    expect(items[10].id).toBe('prayer')
    expect(items[11]).toMatchObject({
      id: 'response-hymn',
      stand: true,
      label: '讃美歌',
      content: '讃278',
      leader: '一　同',
    })
    expect(items[12].id).toBe('offering')

    // 4) 感謝祈祷の次: ◎ 派遣
    expect(items[13].id).toBe('thanksgiving-prayer')
    expect(items[14]).toMatchObject({
      id: 'sending',
      stand: true,
      label: '派遣',
      content: '讃91「神の恵みゆたかに受け」',
    })

    // Scalar fields synced
    expect(carried.page1.openingHymn).toBe('讃83(1)「聖なるかな」')
    expect(carried.page1.sermonHymn).toBe('讃269')
    expect(carried.page1.responseHymn).toBe('讃278')
    expect(carried.page1.sendingHymn).toBe('讃91「神の恵みゆたかに受け」')
    expect(carried.page1.sermonHymnStand).toBe(true)
    expect(carried.page1.responseHymnStand).toBe(true)
    expect(carried.page1.sermonHymnLeader).toBe('一　同')
    expect(carried.page1.responseHymnLeader).toBe('一　同')
  })

  it('sermon-hymn や response-hymn が奉唱・聖餐式に上書き編集されていても繰越時に◎ 讃美歌へ復元し非讃美歌内容を混入させない', () => {
    const base = createFactorySamplePreset()
    const repurposedItems = buildBaseOrderItems(base.page1).map((item) => {
      if (item.id === 'sermon-hymn') {
        return {
          ...item,
          stand: false,
          label: '奉唱',
          content: '聖歌隊曲',
          leader: '聖歌隊',
        }
      }
      if (item.id === 'response-hymn') {
        return {
          ...item,
          stand: false,
          label: '聖餐式',
          content: '讃81',
          leader: '牧　師',
        }
      }
      return item
    })

    // 4曲指定あり
    const docWithHymns: BulletinDocument = {
      ...base,
      page1: {
        ...base.page1,
        sermonHymn: '聖歌隊曲',
        sermonHymnStand: false,
        sermonHymnLeader: '聖歌隊',
        responseHymn: '讃81',
        responseHymnStand: false,
        responseHymnLeader: '牧　師',
        orderItems: repurposedItems,
      },
      page4: {
        ...base.page4,
        nextWeek: { ...base.page4.nextWeek, hymns: '83-269-278-91' },
      },
    }
    const carriedWithHymns = carryOverToNextWeek(docWithHymns)
    const itemsWithHymns = carriedWithHymns.page1.orderItems ?? []
    expect(itemsWithHymns).toHaveLength(17)
    expect(itemsWithHymns.map((it) => it.id)).toEqual([
      ...BASE_WORSHIP_ORDER_IDS,
    ])
    expect(itemsWithHymns[8]).toMatchObject({
      id: 'sermon-hymn',
      stand: true,
      label: '讃美歌',
      content: '讃269',
      leader: '一　同',
    })
    expect(itemsWithHymns[11]).toMatchObject({
      id: 'response-hymn',
      stand: true,
      label: '讃美歌',
      content: '讃278',
      leader: '一　同',
    })

    // 中間が空欄のデフォルト値 ("83-  -  -91") の場合、非讃美歌内容が混入しない
    const docBlank: BulletinDocument = {
      ...docWithHymns,
      page4: {
        ...base.page4,
        nextWeek: { ...base.page4.nextWeek, hymns: '83-  -  -91' },
      },
    }
    const carriedBlank = carryOverToNextWeek(docBlank)
    const itemsBlank = carriedBlank.page1.orderItems ?? []
    expect(itemsBlank).toHaveLength(17)
    expect(itemsBlank[8]).toMatchObject({
      id: 'sermon-hymn',
      stand: true,
      label: '讃美歌',
      content: '',
      leader: '一　同',
    })
    expect(itemsBlank[11]).toMatchObject({
      id: 'response-hymn',
      stand: true,
      label: '讃美歌',
      content: '',
      leader: '一　同',
    })
    expect(carriedBlank.page1.sermonHymn).toBe('')
    expect(carriedBlank.page1.responseHymn).toBe('')
  })

  it('全角ハイフンや中黒区切りの4曲指定および讃美歌・派遣スロット全欠落・手動追加custom讃美歌ありでも17項目へ正確に復元・反映する', () => {
    const base = createFactorySamplePreset()
    const missingAllHymnSlots = buildBaseOrderItems(base.page1).flatMap(
      (item) => {
        if (
          item.id === 'open-hymn' ||
          item.id === 'sermon-hymn' ||
          item.id === 'response-hymn' ||
          item.id === 'sending'
        ) {
          return item.id === 'sermon-hymn'
            ? [
                {
                  id: 'custom-manual-hymn',
                  stand: true,
                  label: '讃美歌',
                  content: '讃999',
                  leader: '一　同',
                },
              ]
            : []
        }
        return [item]
      },
    )

    for (const rawHymns of ['８３－２６９－２７８－９１', '83・269・278・91']) {
      const doc: BulletinDocument = {
        ...base,
        page1: {
          ...base.page1,
          orderItems: missingAllHymnSlots,
        },
        page4: {
          ...base.page4,
          nextWeek: { ...base.page4.nextWeek, hymns: rawHymns },
        },
      }
      const carried = carryOverToNextWeek(doc)
      const items = carried.page1.orderItems ?? []

      expect(items).toHaveLength(17)
      expect(items.map((it) => it.id)).toEqual([...BASE_WORSHIP_ORDER_IDS])
      expect(items[2]).toMatchObject({
        id: 'open-hymn',
        stand: true,
        label: '讃美歌',
        content: '讃83(1)「聖なるかな」',
        leader: '一　同',
      })
      expect(items[8]).toMatchObject({
        id: 'sermon-hymn',
        stand: true,
        label: '讃美歌',
        content: '讃269',
        leader: '一　同',
      })
      expect(items[11]).toMatchObject({
        id: 'response-hymn',
        stand: true,
        label: '讃美歌',
        content: '讃278',
        leader: '一　同',
      })
      expect(items[14]).toMatchObject({
        id: 'sending',
        stand: true,
        label: '派遣',
        content: '讃91「神の恵みゆたかに受け」',
        leader: '一　同',
      })
    }
  })

  it('2026年12月20日(No.38)から次週へ繰越すると、月予定表の2027年1月3日データが次週礼拝予告(1月3日)に自動反映される', () => {
    const base = createFactorySamplePreset()
    const doc = {
      ...base,
      issueNumber: 38,
      date: '2026-12-20',
      page2: {
        ...base.page2,
        nextWeekMeetings: [
          {
            id: 'nw-dec27',
            dateText: '12月27日(日)',
            sameAsAbove: false,
            title: '年末CS礼拝',
            time: '9：00',
          },
        ],
      },
    }

    const schedule: ScheduleMasterData = {
      sourceFileName: '2026年度月予定表_架空.xlsx',
      loadedAt: '2026-12-19T00:00:00.000Z',
      weeks: {
        '2027-01-03': {
          sundayIso: '2027-01-03',
          sheetYear: 2027,
          sheetMonth: 1,
          preacher: '架空 新年牧師',
          presider: '架空 新年司式',
          organist: '架空 新年奏楽',
          duties: '◇架空 受付甲　架空 受付乙　架空 受付丙　架空 受付丁',
          csNote: '',
          specials: {
            birthdayBlessing: false,
            communion: false,
            communionServers: '',
            elderBlessing: false,
            childBlessing: false,
            bereavedIntro: false,
            anthem: false,
          },
          meetings: [],
        },
      },
    }

    const carried = carryOverToNextWeek(doc, undefined, schedule)
    expect(carried.issueNumber).toBe(39)
    expect(carried.date).toBe('2026-12-27')
    expect(carried.page2.thisWeekMeetings).toHaveLength(1)
    expect(carried.page2.thisWeekMeetings[0]?.title).toBe('年末CS礼拝')
    expect(carried.page2.nextWeekMeetings).toEqual([])
    expect(carried.page4.nextWeek).toMatchObject({
      dateLabel: '1月3日',
      preacher: '架空 新年牧師',
      presider: '架空 新年司式',
      organist: '架空 新年奏楽',
      duties: '◇架空 受付甲　架空 受付乙　架空 受付丙　架空 受付丁',
    })
  })

  it('次週へ繰越で金額専用追加献金(extraAmounts)はクリアされ、特別献金の個別labelStyleは引き継がれ、Undoで両方復元できる', () => {
    const base = createFactorySamplePreset()
    const docWithOfferings: BulletinDocument = {
      ...base,
      page3: {
        ...base.page3,
        offerings: {
          ...base.page3.offerings,
          extraAmounts: [
            {
              id: 'amt-1',
              label: 'キャンドルサービス席上献金',
              amount: '12,345円',
              position: 'afterSpecial:sp-4char',
            },
          ],
          specialOfferings: [
            {
              id: 'sp-4char',
              label: '特別感謝',
              names: '架空 太郎',
              cumulative: '50,000円',
              labelStyle: {
                widthMode: 'fixed',
                scaleX: 88,
                letterSpacingEm: -0.02,
              },
            },
          ],
        },
      },
    }

    const carried = carryOverToNextWeek(docWithOfferings)
    expect(carried.page3.offerings.extraAmounts).toEqual([])
    expect(carried.page3.offerings.specialOfferings).toHaveLength(1)
    expect(carried.page3.offerings.specialOfferings[0]).toMatchObject({
      label: '特別感謝',
      names: '',
      cumulative: '',
      labelStyle: {
        widthMode: 'fixed',
        scaleX: 88,
        letterSpacingEm: -0.02,
      },
    })

    // App 上での sessionStorage 自動保存・次週へ繰越・元に戻す（Undo）連携
    const appView = render(React.createElement(App))
    const pageNav = appView.getByRole('navigation', { name: '編集ページ切替' })
    fireEvent.click(within(pageNav).getByRole('button', { name: /記念日・報告/ }))
    fireEvent.click(appView.getByRole('button', { name: '献金報告' }))
    fireEvent.click(appView.getByRole('button', { name: '金額項目を追加' }))
    const amtLabel = appView.getByLabelText('金額項目名') as HTMLInputElement
    const amtVal = appView.getByLabelText('金額') as HTMLInputElement
    const amtPos = appView.getByLabelText('表示位置') as HTMLSelectElement
    fireEvent.change(amtLabel, {
      target: { value: 'キャンドルサービス席上献金' },
    })
    fireEvent.change(amtVal, { target: { value: '12345' } })
    fireEvent.blur(amtVal)
    fireEvent.change(amtPos, { target: { value: 'afterStandard' } })

    fireEvent.click(
      appView.getByTitle('クリスマスのラベル表示を微調整'),
    )
    const widthSlider = appView.getByLabelText(
      /^長体（横幅）/,
    ) as HTMLInputElement
    fireEvent.change(widthSlider, { target: { value: '75' } })

    // sessionStorage 自動保存にも新規フィールドが含まれていることを確認
    const draftRaw = sessionStorage.getItem(SESSION_DRAFT_STORAGE_KEY)
    if (draftRaw) {
      const draftDoc = parseBulletinJson(draftRaw)
      expect(draftDoc.page3.offerings.extraAmounts?.[0]).toMatchObject({
        label: 'キャンドルサービス席上献金',
        amount: '12,345円',
        position: 'afterStandard',
      })
      expect(draftDoc.page3.offerings.specialOfferings[0]?.labelStyle).toMatchObject({
        widthMode: 'fixed',
        scaleX: 75,
      })
    }

    // 次週へ繰越 -> extraAmounts が空になる
    fireEvent.click(appView.getByRole('button', { name: /次週へ繰越/ }))
    fireEvent.click(appView.getByRole('button', { name: /次週へ繰越を実行/ }))
    fireEvent.click(within(pageNav).getByRole('button', { name: /記念日・報告/ }))
    fireEvent.click(appView.getByRole('button', { name: '献金報告' }))
    expect(appView.queryByLabelText('金額項目名')).toBeNull()

    // 元に戻す（Undo） -> extraAmounts と個別 labelStyle の両方が復元される
    fireEvent.click(appView.getByRole('button', { name: /元に戻す/ }))
    expect(
      (appView.getByLabelText('金額項目名') as HTMLInputElement).value,
    ).toBe('キャンドルサービス席上献金')
    expect((appView.getByLabelText('金額') as HTMLInputElement).value).toBe(
      '12,345円',
    )
    expect((appView.getByLabelText('表示位置') as HTMLSelectElement).value).toBe(
      'afterStandard',
    )
    expect(
      (appView.getByLabelText(/^長体（横幅）/) as HTMLInputElement).value,
    ).toBe('75')
  })

  it('次週へ繰越で集会予定の個別 letterSpacing が保持される（次週あり・フォールバック両方）', () => {
    const base = createFactorySamplePreset()
    const withNext: BulletinDocument = {
      ...base,
      page2: {
        ...base.page2,
        thisWeekMeetings: [
          {
            id: 'tw-prev',
            dateText: '12月20日(日)',
            sameAsAbove: false,
            title: '主日礼拝',
            time: '10：30',
          },
        ],
        nextWeekMeetings: [
          {
            id: 'nw-spaced',
            dateText: '12月26日(土)',
            sameAsAbove: false,
            title: 'クランツ・イルミネーション片付け',
            time: '10：00',
            letterSpacing: -0.04,
          },
        ],
      },
    }
    const carriedNext = carryOverToNextWeek(withNext)
    expect(carriedNext.page2.thisWeekMeetings[0]).toMatchObject({
      title: 'クランツ・イルミネーション片付け',
      letterSpacing: -0.04,
    })

    const fallbackOnly: BulletinDocument = {
      ...base,
      page2: {
        ...base.page2,
        thisWeekMeetings: [
          {
            id: 'tw-spaced',
            dateText: '12月26日(土)',
            sameAsAbove: false,
            title: 'クランツ・イルミネーション片付け',
            time: '10：00',
            letterSpacing: -0.03,
          },
        ],
        nextWeekMeetings: [],
      },
    }
    const carriedFallback = carryOverToNextWeek(fallbackOnly)
    expect(carriedFallback.page2.thisWeekMeetings[0]).toMatchObject({
      title: 'クランツ・イルミネーション片付け',
      letterSpacing: -0.03,
    })
  })
})
