import { cleanup, render, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { A5PageFrame } from '../components/preview/A5PageFrame'
import {
  Page3Preview,
  shouldUsePerDayAnniversaryLayout,
} from '../components/preview/Page3Preview'
import { PrintSheets } from '../components/preview/PrintSheets'
import { createFactorySamplePreset } from '../data/samplePreset'
import { DEFAULT_DENSITY_BY_PAGE } from '../utils/autoFit'
import { getFontOption } from '../utils/fonts'

function buildNo38ShapedDoc() {
  const doc = createFactorySamplePreset()
  doc.issueNumber = 38
  doc.date = '2026-12-20'
  doc.page3.anniversaries = {
    birth: [
      { id: 'b-21', day: '21日', names: '青木太郎' },
      { id: 'b-23', day: '23日', names: '石井花子' },
      { id: 'b-24', day: '24日', names: '上田一郎' },
    ],
    baptism: [
      {
        id: 'bp-20',
        day: '20日',
        names: '架空一郎　架空二郎　架空三郎　架空四郎',
      },
      {
        id: 'bp-21',
        day: '21日',
        names: '架空五郎　架空六郎　架空七郎　架空八郎　架空九郎　架空十郎',
      },
      {
        id: 'bp-22',
        day: '22日',
        names: '仮名一夫　仮名二夫　仮名三夫　仮名四夫　仮名五夫　仮名六夫',
      },
      {
        id: 'bp-23',
        day: '23日',
        names: '仮名七夫　仮名八夫　仮名九夫',
      },
      {
        id: 'bp-24',
        day: '24日',
        names:
          'テストA　テストB　テストC　テストD　テストE　テストF　森 一郎　林 花子　テストG',
      },
      {
        id: 'bp-25',
        day: '25日',
        names:
          '試作一　試作二　試作三　試作四　試作五　試作六　試作七　試作八',
      },
      {
        id: 'bp-26',
        day: '26日',
        names: '試作九　試作十　試作十一',
      },
    ],
    memorial: [
      { id: 'm-20', day: '20日', names: '佐々木幸子' },
      { id: 'm-21', day: '21日', names: '清水誠' },
      { id: 'm-24', day: '24日', names: '杉本節子' },
      { id: 'm-25', day: '25日', names: '高木義雄' },
      { id: 'm-26', day: '26日', names: '中村良子' },
    ],
  }
  return doc
}

describe('【今週の記念日】1案レイアウト（見出し＋全幅・日付別/インライン）', () => {
  afterEach(() => {
    cleanup()
  })

  it('shouldUsePerDayAnniversaryLayout が1日の最大人数>=3または合計人数>=12で per-day を返す', () => {
    expect(shouldUsePerDayAnniversaryLayout([])).toBe(false)
    expect(
      shouldUsePerDayAnniversaryLayout([
        { names: ['架空A', '架空B'] },
        { names: ['架空C'] },
      ]),
    ).toBe(false)
    expect(
      shouldUsePerDayAnniversaryLayout([
        { names: ['架空1', '架空2'] },
        { names: ['架空3', '架空4'] },
        { names: ['架空5', '架空6'] },
        { names: ['架空7', '架空8'] },
        { names: ['架空9', '架空10'] },
        { names: [] },
        { names: [] },
      ]),
    ).toBe(false)

    // 1日3名以上（合計3名でも per-day）
    expect(
      shouldUsePerDayAnniversaryLayout([{ names: ['架空A', '架空B', '架空C'] }]),
    ).toBe(true)

    // 各日2名でも合計12名以上で per-day
    expect(
      shouldUsePerDayAnniversaryLayout([
        { names: ['架空1', '架空2'] },
        { names: ['架空3', '架空4'] },
        { names: ['架空5', '架空6'] },
        { names: ['架空7', '架空8'] },
        { names: ['架空9', '架空10'] },
        { names: ['架空11', '架空12'] },
      ]),
    ).toBe(true)
  })

  it('No.38構成の週報で上段■小見出し・受洗のper-day（| と内어쓰기・中点区切り）・誕生/就眠のinlineを描画する', () => {
    const doc = buildNo38ShapedDoc()
    const { container } = render(<Page3Preview doc={doc} />)

    const annSection = container.querySelector(
      '[data-section-id="p3-anniversaries"]',
    ) as HTMLElement | null
    expect(annSection).not.toBeNull()
    if (!annSection) return

    // 旧左ラベル（（誕　生）等）はこのセクション内に出ない
    expect(annSection.textContent).not.toContain('（誕　生）')
    expect(annSection.textContent).not.toContain('（受　洗）')
    expect(annSection.textContent).not.toContain('（就　眠）')

    const birthGroup = annSection.querySelector(
      '[data-anniversary-category="birth"]',
    ) as HTMLElement
    const baptismGroup = annSection.querySelector(
      '[data-anniversary-category="baptism"]',
    ) as HTMLElement
    const memorialGroup = annSection.querySelector(
      '[data-anniversary-category="memorial"]',
    ) as HTMLElement

    expect(birthGroup.dataset.anniversaryLayout).toBe('inline')
    expect(baptismGroup.dataset.anniversaryLayout).toBe('per-day')
    expect(memorialGroup.dataset.anniversaryLayout).toBe('inline')

    for (const [group, label] of [
      [birthGroup, '誕生'],
      [baptismGroup, '受洗'],
      [memorialGroup, '就眠'],
    ] as const) {
      const heading = group.querySelector('h3')
      expect(heading).not.toBeNull()
      expect(heading?.className).toContain('bulletin-bold')
      expect(heading?.className).toContain('font-bold')
      expect(heading?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
        `■ ${label}`,
      )
    }

    // per-day グリッド（左列日付+パイプ、右列名前でぶら下げインデント、全幅使用）
    const perDayGrid = baptismGroup.querySelector(
      '.grid.grid-cols-\\[auto_minmax\\(0\\,1fr\\)\\]',
    ) as HTMLElement | null
    expect(perDayGrid).not.toBeNull()
    expect(perDayGrid?.className).toContain('w-full')
    expect(perDayGrid?.className).not.toMatch(/max-w-\[|pr-/)
    const nameCols = perDayGrid?.querySelectorAll('div') ?? []
    expect(nameCols.length).toBe(7)
    for (const col of nameCols) {
      expect(col.className).toContain('w-full')
      expect(col.className).not.toMatch(/max-w-\[|pr-/)
    }
    const pipes = Array.from(baptismGroup.querySelectorAll('span')).filter(
      (el) => el.textContent === '|',
    )
    expect(pipes).toHaveLength(7)

    // 同一日付内の名前は「・」で区切られ、姓・名間の単一半角スペースは分割されない
    const moriSpan = within(baptismGroup).getByText((_content, el) => {
      return el?.tagName === 'SPAN' && el.textContent === '森 一郎・'
    })
    expect(moriSpan.className).toContain('whitespace-nowrap')
    const hayashiSpan = within(baptismGroup).getByText((_content, el) => {
      return el?.tagName === 'SPAN' && el.textContent === '林 花子・'
    })
    expect(hayashiSpan.className).toContain('whitespace-nowrap')
  })

  it('inline モードでも同日複数名は「・」区切りになり、1桁日の先頭フィギュアスペースを除去する', () => {
    const doc = createFactorySamplePreset()
    doc.page3.anniversaries = {
      birth: [
        { id: 'b-6', day: '6日', names: '青木太郎　石井花子' },
        { id: 'b-9', day: '9日', names: '上田一郎' },
      ],
      baptism: [],
      memorial: [],
    }
    const { container } = render(<Page3Preview doc={doc} />)
    const birthGroup = container.querySelector(
      '[data-anniversary-category="birth"]',
    ) as HTMLElement

    expect(birthGroup.dataset.anniversaryLayout).toBe('inline')
    expect(birthGroup.textContent).toContain('6日')
    expect(birthGroup.textContent).not.toContain('\u20076日')
    expect(birthGroup.textContent).toContain('青木太郎・石井花子')
  })

  it('該当者0件の区分は非表示になり、全区分0件ならセクション自体を非表示にする', () => {
    const doc = buildNo38ShapedDoc()
    doc.page3.anniversaries.baptism = []
    const partial = render(<Page3Preview doc={doc} />)
    expect(
      partial.container.querySelector('[data-anniversary-category="birth"]'),
    ).not.toBeNull()
    expect(
      partial.container.querySelector('[data-anniversary-category="baptism"]'),
    ).toBeNull()
    expect(
      partial.container.querySelector('[data-anniversary-category="memorial"]'),
    ).not.toBeNull()

    doc.page3.anniversaries = { birth: [], baptism: [], memorial: [] }
    const empty = render(<Page3Preview doc={doc} />)
    expect(
      empty.container.querySelector('[data-section-id="p3-anniversaries"]'),
    ).toBeNull()
  })

  it('PrintSheets（3面・2面への出力先切替を含む）と自動調整CSS変数が新レイアウトと両立する', () => {
    const doc = buildNo38ShapedDoc()

    // 3面出力時の印刷シート確認
    const printOn3 = render(<PrintSheets doc={doc} />)
    const printPage3 = printOn3.container.querySelector(
      '[data-page="page3"]',
    ) as HTMLElement
    const annOn3 = printPage3.querySelector(
      '[data-section-id="p3-anniversaries"]',
    ) as HTMLElement
    expect(annOn3).not.toBeNull()
    expect(
      annOn3.querySelector('[data-anniversary-category="baptism"]')?.getAttribute(
        'data-anniversary-layout',
      ),
    ).toBe('per-day')
    expect(annOn3.style.fontSize).toContain('--block-font-anniversaries')
    expect(annOn3.style.lineHeight).toContain('--block-lh-anniversaries')

    // 2面へ移動した場合の印刷シート確認
    doc.page3.anniversariesPage = 2
    const printOn2 = render(<PrintSheets doc={doc} />)
    const printPage2 = printOn2.container.querySelector(
      '[data-page="page2"]',
    ) as HTMLElement
    const printPage3After = printOn2.container.querySelector(
      '[data-page="page3"]',
    ) as HTMLElement
    expect(
      printPage2.querySelector('[data-section-id="p3-anniversaries"]'),
    ).not.toBeNull()
    expect(
      printPage3After.querySelector('[data-section-id="p3-anniversaries"]'),
    ).toBeNull()

    // A5PageFrame 経由の自動調整変数バインディングおよび基準サイズ(1em)継承の確認
    doc.page3.anniversariesPage = 3
    const framed = render(
      <A5PageFrame
        pageKey="page3"
        density={DEFAULT_DENSITY_BY_PAGE.page3}
        fontOption={getFontOption('ud-kyokasho')}
      >
        <Page3Preview doc={doc} />
      </A5PageFrame>,
    )
    const framedPage = framed.container.querySelector(
      '[data-page="page3"]',
    ) as HTMLElement
    expect(
      framedPage.style.getPropertyValue('--block-font-anniversaries'),
    ).toBe('11pt')
    expect(
      framedPage.style.getPropertyValue('--block-lh-anniversaries'),
    ).toBe('1.32')

    const annSection = framedPage.querySelector(
      '[data-section-id="p3-anniversaries"]',
    ) as HTMLElement
    expect(annSection.style.fontSize).toBe(
      'var(--block-font-anniversaries, var(--page-font-size))',
    )
    expect(annSection.style.lineHeight).toBe(
      'var(--block-lh-anniversaries, var(--page-line-height))',
    )

    // h3 小見出し・per-day / inline 本文のいずれも text-[...] や inline style で縮小しない
    for (const category of ['birth', 'baptism', 'memorial'] as const) {
      const group = framedPage.querySelector(
        `[data-anniversary-category="${category}"]`,
      ) as HTMLElement
      const heading = group.querySelector('h3') as HTMLElement
      const body = group.querySelector('div') as HTMLElement
      expect(heading.className).not.toContain('text-[')
      expect(heading.style.fontSize).toBe('')
      expect(heading.style.transform).toBe('')
      expect(body.className).not.toContain('text-[')
      expect(body.style.fontSize).toBe('')
      expect(body.style.lineHeight).toBe('')
      expect(body.style.transform).toBe('')
    }

    // 今週の記念日の文字サイズスライダー(fontSizeOffsetPt)変更が --block-font-anniversaries に反映される
    const shrunkDensity = {
      ...DEFAULT_DENSITY_BY_PAGE.page3,
      blockOverrides: {
        ...DEFAULT_DENSITY_BY_PAGE.page3.blockOverrides,
        anniversaries: {
          ...DEFAULT_DENSITY_BY_PAGE.page3.blockOverrides.anniversaries,
          fontSizeOffsetPt: -1.0,
        },
      },
    }
    const shrunkFrame = render(
      <A5PageFrame
        pageKey="page3"
        density={shrunkDensity}
        fontOption={getFontOption('ud-kyokasho')}
      >
        <Page3Preview doc={doc} />
      </A5PageFrame>,
    )
    const shrunkPage = shrunkFrame.container.querySelector(
      '[data-page="page3"]',
    ) as HTMLElement
    expect(
      shrunkPage.style.getPropertyValue('--block-font-anniversaries'),
    ).toBe('10pt')

    const enlargedDensity = {
      ...DEFAULT_DENSITY_BY_PAGE.page3,
      blockOverrides: {
        ...DEFAULT_DENSITY_BY_PAGE.page3.blockOverrides,
        anniversaries: {
          ...DEFAULT_DENSITY_BY_PAGE.page3.blockOverrides.anniversaries,
          fontSizeOffsetPt: 1.5,
        },
      },
    }
    const enlargedFrame = render(
      <A5PageFrame
        pageKey="page3"
        density={enlargedDensity}
        fontOption={getFontOption('ud-kyokasho')}
      >
        <Page3Preview doc={doc} />
      </A5PageFrame>,
    )
    const enlargedPage = enlargedFrame.container.querySelector(
      '[data-page="page3"]',
    ) as HTMLElement
    expect(
      enlargedPage.style.getPropertyValue('--block-font-anniversaries'),
    ).toBe('12.5pt')
  })
})
