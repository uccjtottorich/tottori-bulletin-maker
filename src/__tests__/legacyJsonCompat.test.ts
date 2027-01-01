import { describe, expect, it } from 'vitest'
import { resolveOfferingAmountPosition } from '../utils/offeringPositions'
import { mergeWithPreset, parseBulletinJson } from '../utils/storage'

describe('旧バージョンJSONデータの互換性・復元', () => {
  it('旧 blockFontOffsets / longLabelScaleX / 文字列 personalNews / フラット献金形式を現行構造へ変換する', () => {
    const legacyJsonObject = {
      issueNumber: 42,
      date: '2025-11-09',
      churchHeader: {
        churchName: '架空旧版教会',
      },
      density: {
        page1: {
          fontSizePt: 10.5,
          lineHeight: 1.35,
          paragraphSpacingPt: 2.5,
          sectionSpacingPt: 5.5,
          blockFontOffsets: {
            header: -0.5,
            orderOfWorship: 0.5,
          },
        },
      },
      page1: {
        serviceTitle: '降誕前節礼拝',
        longLabelScaleX: 78,
        longLabelLetterSpacingEm: -0.05,
        // 5文字以上のラベルを有効化して longLabelOverrides 生成対象にする
        specialToggles: {
          birthdayBlessing: {
            enabled: true,
            content: '讃547',
            leader: '牧師',
            stand: false,
          },
        },
      },
      page2: {
        personalNews: '架空 三郎兄が入院されました（お祈りください）',
      },
      notices: [
        {
          id: 'n-legacy-1',
          tag: '【伝道委員会】',
          title: '旧形式お知らせ',
          body: '本文テスト',
          page: 2,
          continueNextWeek: true,
          // bullet 欠落
        },
      ],
      page3: {
        offerings: {
          worshipAmount: '12,345円',
          specialLabel: 'クリスマス献金',
          specialNames: '架空 花子',
          specialCumulative: '50,000円',
        },
      },
    }

    const migrated = mergeWithPreset(legacyJsonObject)

    expect(migrated.version).toBe(1)
    expect(migrated.issueNumber).toBe(42)
    expect(migrated.date).toBe('2025-11-09')
    expect(migrated.churchHeader.churchName).toBe('架空旧版教会')

    // blockFontOffsets -> blockOverrides
    expect(migrated.density.page1.blockOverrides.header.fontSizeOffsetPt).toBe(
      -0.5,
    )
    expect(
      migrated.density.page1.blockOverrides.orderOfWorship.fontSizeOffsetPt,
    ).toBe(0.5)

    // 欠落していた leaderLineStyle / communionDuty / seasonalNotice の補完
    expect(migrated.page1.leaderLineStyle).toBe('none')
    expect(migrated.page1.communionDuty).toBe('')
    expect(migrated.page2.seasonalNotice).toEqual({
      enabled: false,
      title: '',
      keepNextWeek: false,
      items: [],
    })

    // longLabelScaleX -> longLabelOverrides (row key is 'special-birthday')
    expect(migrated.page1.longLabelOverrides['special-birthday']).toEqual({
      scaleX: 78,
      letterSpacingEm: -0.05,
    })

    // 文字列 personalNews -> オブジェクト構造
    expect(migrated.page2.personalNews).toEqual({
      enabled: true,
      items: [
        {
          id: 'pn-legacy-0',
          text: '架空 三郎兄が入院されました（お祈りください）',
        },
      ],
    })

    // notices[].bullet デフォルト補完
    expect(migrated.notices[0]?.bullet).toBe('●')

    // 旧フラット特別献金 -> specialOfferings 配列
    expect(migrated.page3.offerings.worshipAmount).toBe('12,345円')
    expect(migrated.page3.offerings.extraAmounts).toEqual([])
    expect(migrated.page3.offerings.specialOfferings).toEqual([
      {
        id: 'sp-legacy-0',
        label: 'クリスマス献金',
        names: '架空 花子',
        cumulative: '50,000円',
      },
    ])
  })

  it('金額専用追加項目(extraAmounts)と個別ラベル調整(labelStyle)が保存・読込・範囲外クランプ・旧JSON互換で正しく扱われる', () => {
    const withNewFields = mergeWithPreset({
      page3: {
        offerings: {
          extraAmounts: [
            {
              id: 'amt-candle',
              label: 'キャンドルサービス席上献金',
              amount: '12,345円',
            },
          ],
          specialOfferings: [
            {
              id: 'sp-free',
              label: '特別感謝',
              names: '架空 太郎',
              cumulative: '',
              labelStyle: {
                widthMode: 'free',
                scaleX: 100,
                letterSpacingEm: 0,
              },
            },
            {
              id: 'sp-clamped',
              label: '総員献金',
              names: '架空 花子',
              cumulative: '',
              labelStyle: {
                widthMode: 'fixed',
                scaleX: 20,
                letterSpacingEm: 0.5,
              },
            },
          ],
        },
      },
    })

    const reparsed = parseBulletinJson(JSON.stringify(withNewFields))
    expect(reparsed.page3.offerings.extraAmounts).toEqual([
      {
        id: 'amt-candle',
        label: 'キャンドルサービス席上献金',
        amount: '12,345円',
      },
    ])
    expect(reparsed.page3.offerings.specialOfferings[0]?.labelStyle).toEqual({
      widthMode: 'free',
      scaleX: 100,
      letterSpacingEm: 0,
    })
    expect(reparsed.page3.offerings.specialOfferings[1]?.labelStyle).toEqual({
      widthMode: 'fixed',
      scaleX: 50,
      letterSpacingEm: 0.05,
    })

    // 新規フィールドがない旧JSONもエラーなく復元される
    const withoutNewFields = parseBulletinJson(
      JSON.stringify({
        issueNumber: 55,
        page3: {
          offerings: {
            worshipAmount: '10,000円',
            specialOfferings: [
              { id: 'sp-old', label: '特別感謝', names: '架空 一郎', cumulative: '' },
            ],
          },
        },
      }),
    )
    expect(withoutNewFields.page3.offerings.extraAmounts).toEqual([])
    expect(
      withoutNewFields.page3.offerings.specialOfferings[0]?.labelStyle,
    ).toBeUndefined()
    expect(
      'labelStyle' in
        (withoutNewFields.page3.offerings.specialOfferings[0] ?? {}),
    ).toBe(false)

    // extraAmounts.position の保存・読込・不正値正規化・削除済み特別献金フォールバック
    const withPositions = mergeWithPreset({
      page3: {
        offerings: {
          extraAmounts: [
            {
              id: 'amt-legacy',
              label: '位置なし項目',
              amount: '1,000円',
            },
            {
              id: 'amt-sp',
              label: 'キャンドルサービス席上献金',
              amount: '12,345円',
              position: 'afterSpecial:sp-xmas',
            },
            {
              id: 'amt-std',
              label: '名簿後項目',
              amount: '2,000円',
              position: 'afterStandard',
            },
            {
              id: 'amt-invalid',
              label: '不正位置項目',
              amount: '3,000円',
              position: 'afterSpecial:' as `afterSpecial:${string}`,
            },
          ],
          specialOfferings: [
            {
              id: 'sp-xmas',
              label: 'クリスマス',
              names: '架空 太郎',
              cumulative: '50,000円',
            },
          ],
        },
      },
    })
    const reparsedPos = parseBulletinJson(JSON.stringify(withPositions))
    expect(reparsedPos.page3.offerings.extraAmounts).toEqual([
      { id: 'amt-legacy', label: '位置なし項目', amount: '1,000円' },
      {
        id: 'amt-sp',
        label: 'キャンドルサービス席上献金',
        amount: '12,345円',
        position: 'afterSpecial:sp-xmas',
      },
      {
        id: 'amt-std',
        label: '名簿後項目',
        amount: '2,000円',
        position: 'afterStandard',
      },
      { id: 'amt-invalid', label: '不正位置項目', amount: '3,000円' },
    ])
    expect(
      resolveOfferingAmountPosition(
        undefined,
        reparsedPos.page3.offerings.specialOfferings,
      ),
    ).toBe('afterHeader')
    expect(
      resolveOfferingAmountPosition(
        'afterSpecial:sp-xmas',
        reparsedPos.page3.offerings.specialOfferings,
      ),
    ).toBe('afterSpecial:sp-xmas')
    expect(
      resolveOfferingAmountPosition(
        'afterSpecial:sp-missing',
        reparsedPos.page3.offerings.specialOfferings,
      ),
    ).toBe('bottom')
  })

  it('移行バックアップラッパー形式の JSON を parseBulletinJson で透過的に読み込める', () => {
    const wrapperJson = JSON.stringify({
      format: 'tottori-bulletin-legacy-backup',
      version: 1,
      exportedAt: '2026-12-08T00:00:00.000Z',
      bulletin: {
        issueNumber: 77,
        date: '2026-11-29',
        churchHeader: { churchName: '架空ラッパー教会' },
      },
      masterData: null,
    })

    const doc = parseBulletinJson(wrapperJson)
    expect(doc.issueNumber).toBe(77)
    expect(doc.date).toBe('2026-11-29')
    expect(doc.churchHeader.churchName).toBe('架空ラッパー教会')
  })

  it('不正な形式の JSON 文字列や配列 JSON に対してエラーを送出する', () => {
    expect(() => parseBulletinJson('not json')).toThrow()
    expect(() => parseBulletinJson('[]')).toThrow()
    expect(() => parseBulletinJson('"string"')).toThrow()
  })

  it('集会項目の letterSpacing が保存・読込・範囲外クランプ・0省略・旧JSON互換で正しく扱われる', () => {
    const withSpacing = mergeWithPreset({
      page2: {
        thisWeekMeetings: [
          {
            id: 'tw-a',
            dateText: '12月26日(土)',
            sameAsAbove: false,
            title: 'クランツ・イルミネーション片付け',
            time: '10：00',
            letterSpacing: -0.04,
          },
          {
            id: 'tw-zero',
            dateText: '12月26日(土)',
            sameAsAbove: true,
            title: '聖歌隊練習',
            time: '13：00',
            letterSpacing: 0,
          },
          {
            id: 'tw-clamp-low',
            dateText: '12月27日(日)',
            sameAsAbove: false,
            title: '非常に長い集会タイトル',
            time: '10：30',
            letterSpacing: -0.5,
          },
        ],
        nextWeekMeetings: [
          {
            id: 'nw-clamp-high',
            dateText: '1月3日(日)',
            sameAsAbove: false,
            title: '新年礼拝',
            time: '10：30',
            letterSpacing: 0.2,
          },
          {
            id: 'nw-legacy',
            dateText: '1月3日(日)',
            sameAsAbove: true,
            title: '愛餐会',
            time: '礼拝後',
          },
        ],
      },
    })

    const reparsed = parseBulletinJson(JSON.stringify(withSpacing))
    expect(reparsed.page2.thisWeekMeetings[0]?.letterSpacing).toBe(-0.04)
    expect(reparsed.page2.thisWeekMeetings[1]?.letterSpacing).toBeUndefined()
    expect('letterSpacing' in (reparsed.page2.thisWeekMeetings[1] ?? {})).toBe(
      false,
    )
    expect(reparsed.page2.thisWeekMeetings[2]?.letterSpacing).toBe(-0.12)
    expect(reparsed.page2.nextWeekMeetings[0]?.letterSpacing).toBe(0.05)
    expect(reparsed.page2.nextWeekMeetings[1]?.letterSpacing).toBeUndefined()
    expect('letterSpacing' in (reparsed.page2.nextWeekMeetings[1] ?? {})).toBe(
      false,
    )

    // letterSpacing フィールド自体が存在しない旧JSONの読込
    const legacy = parseBulletinJson(
      JSON.stringify({
        issueNumber: 12,
        page2: {
          thisWeekMeetings: [
            {
              id: 'old-1',
              dateText: '12月6日(日)',
              sameAsAbove: false,
              title: '主日礼拝',
              time: '10：30',
            },
          ],
        },
      }),
    )
    expect(legacy.page2.thisWeekMeetings[0]?.title).toBe('主日礼拝')
    expect(legacy.page2.thisWeekMeetings[0]?.letterSpacing).toBeUndefined()
  })
})
