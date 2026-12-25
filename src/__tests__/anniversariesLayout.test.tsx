import { cleanup, fireEvent, render, within } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { Page3Editor } from '../components/editor/Page3Editor'
import { A5PageFrame } from '../components/preview/A5PageFrame'
import {
  calcScaledOfferingInnerWidthEm,
  formatCategoryLabel,
  Page3Preview,
  shouldUsePerDayAnniversaryLayout,
} from '../components/preview/Page3Preview'
import { PrintSheets } from '../components/preview/PrintSheets'
import {
  createFactorySamplePreset,
  createSamplePreset,
} from '../data/samplePreset'
import type { LongLabelStyle } from '../types/bulletin'
import { DEFAULT_DENSITY_BY_PAGE } from '../utils/autoFit'
import {
  loadCustomDefaults,
  saveCustomDefaults,
} from '../utils/customDefaults'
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

  it('formatCategoryLabel が2文字は全角空白入り全角括弧、3文字以上は空白なし全角括弧に整形する', () => {
    expect(formatCategoryLabel('誕生')).toBe('（誕　生）')
    expect(formatCategoryLabel('誕　生')).toBe('（誕　生）')
    expect(formatCategoryLabel('受洗')).toBe('（受　洗）')
    expect(formatCategoryLabel('就眠')).toBe('（就　眠）')
    expect(formatCategoryLabel('礼拝')).toBe('（礼　拝）')
    expect(formatCategoryLabel('月定')).toBe('（月　定）')
    expect(formatCategoryLabel('特別')).toBe('（特　別）')
    expect(formatCategoryLabel('クリスマス')).toBe('（クリスマス）')
    expect(formatCategoryLabel('社会事業')).toBe('（社会事業）')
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

  it('No.38構成の週報で上段・小見出し・受洗のper-day（| と内어쓰기・全角1文字相当gap）・誕生/就眠のinlineを描画する', () => {
    const doc = buildNo38ShapedDoc()
    const { container } = render(<Page3Preview doc={doc} />)

    const annSection = container.querySelector(
      '[data-section-id="p3-anniversaries"]',
    ) as HTMLElement | null
    expect(annSection).not.toBeNull()
    if (!annSection) return

    // 小見出しに中点や四角は使わず、全角括弧太字（（誕　生）等）で表示する
    expect(annSection.textContent).not.toContain('■')
    expect(annSection.textContent).not.toContain('・')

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

    for (const [group, expectedHeading] of [
      [birthGroup, '（誕　生）'],
      [baptismGroup, '（受　洗）'],
      [memorialGroup, '（就　眠）'],
    ] as const) {
      const heading = group.querySelector('h3')
      expect(heading).not.toBeNull()
      expect(heading?.className).toContain('bulletin-bold')
      expect(heading?.className).toContain('font-bold')
      expect(heading?.textContent).toBe(expectedHeading)
    }

    // per-day グリッド（パイプなし・左列日付+全角1文字相当pr-[1em]・本文pl-[0.75em]・ぶら下げインデント）
    const perDayGrid = baptismGroup.querySelector(
      '.grid.grid-cols-\\[auto_minmax\\(0\\,1fr\\)\\]',
    ) as HTMLElement | null
    expect(perDayGrid).not.toBeNull()
    expect(perDayGrid?.className).toContain('w-full')
    expect(perDayGrid?.className).toContain('pl-[0.75em]')
    expect(perDayGrid?.className).not.toMatch(/max-w-\[|pr-/)
    expect(perDayGrid?.textContent).not.toContain('・')
    expect(baptismGroup.textContent).not.toContain('|')
    const dateCells = Array.from(perDayGrid?.children ?? []).filter(
      (el) => el.tagName === 'SPAN',
    )
    expect(dateCells).toHaveLength(7)
    for (const dateCell of dateCells) {
      expect(dateCell.className).toContain('min-w-[3em]')
      expect(dateCell.className).toContain('pr-[1em]')
    }
    const nameCols = perDayGrid?.querySelectorAll('div') ?? []
    expect(nameCols.length).toBe(7)
    for (const col of nameCols) {
      expect(col.className).toContain('w-full')
      expect(col.className).toContain('gap-x-[1em]')
      expect(col.className).not.toMatch(/max-w-\[|pr-/)
    }
    const pipes = Array.from(baptismGroup.querySelectorAll('span')).filter(
      (el) => el.textContent === '|',
    )
    expect(pipes).toHaveLength(0)

    // inline カテゴリ（誕生・就眠）の本文にも pl-[0.75em] と gap-x-[1.75em] が適用される
    for (const inlineGroup of [birthGroup, memorialGroup]) {
      const inlineBody = inlineGroup.querySelector('div') as HTMLElement
      expect(inlineBody.className).toContain('pl-[0.75em]')
      expect(inlineBody.className).toContain('gap-x-[1.75em]')
    }

    // 同一日付内の名前は「・」を含まず、姓・名間の単一半角スペースは1トークン内で分割されない
    const moriSpan = within(baptismGroup).getByText((_content, el) => {
      return el?.tagName === 'SPAN' && el.textContent === '森 一郎'
    })
    expect(moriSpan.className).toContain('whitespace-nowrap')
    const hayashiSpan = within(baptismGroup).getByText((_content, el) => {
      return el?.tagName === 'SPAN' && el.textContent === '林 花子'
    })
    expect(hayashiSpan.className).toContain('whitespace-nowrap')
  })

  it('inline モードでも同日複数名は「・」を使わず全角1文字相当gapで並び、1桁日の先頭フィギュアスペースと固定幅を維持する', () => {
    const doc = createFactorySamplePreset()
    doc.page3.anniversaries = {
      birth: [
        { id: 'b-6', day: '6日', names: '青木太郎　石井花子' },
        { id: 'b-9', day: '9日', names: '上田一郎' },
      ],
      baptism: [],
      memorial: [{ id: 'm-4', day: '4日', names: '佐々木幸子' }],
    }
    const { container } = render(<Page3Preview doc={doc} />)
    const birthGroup = container.querySelector(
      '[data-anniversary-category="birth"]',
    ) as HTMLElement
    const memorialGroup = container.querySelector(
      '[data-anniversary-category="memorial"]',
    ) as HTMLElement

    expect(birthGroup.dataset.anniversaryLayout).toBe('inline')
    expect(birthGroup.textContent).toContain('\u20076日')
    expect(birthGroup.textContent).not.toContain('青木太郎・石井花子')

    const bodyContainer = birthGroup.querySelector('div') as HTMLElement
    expect(bodyContainer.className).toContain('pl-[0.75em]')
    expect(bodyContainer.className).toContain('gap-x-[1.75em]')
    const daySpan = within(birthGroup).getByText(
      (_content, el) =>
        el?.tagName === 'SPAN' && el.textContent === '\u20076日',
    )
    expect(daySpan.className).toContain('min-w-[2em]')
    expect(daySpan.className).toContain('text-right')
    expect(daySpan.className).toContain('mr-[1em]')

    expect(memorialGroup.dataset.anniversaryLayout).toBe('inline')
    expect(memorialGroup.textContent).toContain('\u20074日')
    const memDaySpan = within(memorialGroup).getByText(
      (_content, el) =>
        el?.tagName === 'SPAN' && el.textContent === '\u20074日',
    )
    expect(memDaySpan.className).toContain('min-w-[2em]')
    expect(memDaySpan.className).toContain('text-right')
    expect(memDaySpan.className).toContain('mr-[1em]')
    const aokiSpan = within(birthGroup).getByText('青木太郎')
    const ishiiSpan = within(birthGroup).getByText('石井花子')
    expect(aokiSpan.className).toContain('whitespace-nowrap')
    expect(ishiiSpan.className).toContain('whitespace-nowrap')
    expect(aokiSpan.parentElement?.className).toContain('gap-x-[1em]')
    expect(aokiSpan.parentElement).toBe(ishiiSpan.parentElement)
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

    // 3面の基準フォントサイズ(11pt)が1面と一致し、献金報告・集会報告も縮小クラスを持たない
    expect(DEFAULT_DENSITY_BY_PAGE.page3.fontSizePt).toBe(
      DEFAULT_DENSITY_BY_PAGE.page1.fontSizePt,
    )
    expect(DEFAULT_DENSITY_BY_PAGE.page3.fontSizePt).toBe(11)
    expect(
      framedPage.style.getPropertyValue('--block-font-offerings'),
    ).toBe('11pt')
    expect(
      framedPage.style.getPropertyValue('--block-font-meetingReports'),
    ).toBe('11pt')
    for (const secSelector of [
      '[data-section-id="p3-anniversaries"]',
      '[data-section-id="p3-offerings"]',
      '[data-section-id="p3-meeting-reports"]',
    ]) {
      const sec = framedPage.querySelector(secSelector) as HTMLElement
      const bodyGapEl = sec.querySelector('.bulletin-p-gap') as HTMLElement
      expect(bodyGapEl.style.marginTop).toBe(
        'max(var(--page-p-gap, 2.5pt), 0.28em)',
      )
    }
    for (const secSelector of [
      '[data-section-id="p3-offerings"]',
      '[data-section-id="p3-meeting-reports"]',
    ]) {
      const sec = framedPage.querySelector(secSelector) as HTMLElement
      expect(sec.innerHTML).not.toContain('text-[')
    }
  })

  it('【献金報告】が上段全角括弧見出し＋全幅（改行・タブ跨ぎ）・全角1文字相当gap＋右寄せ累計で統一表示される', () => {
    const doc = createFactorySamplePreset()
    doc.page3.offerings = {
      worshipAmount: '28,937円',
      monthlyAmount: '270,000円',
      birth: '青木太郎　森 一郎',
      baptism: '石井花子　林 花子',
      marriage: '',
      memorial: '',
      thanksgiving: '上田一郎（感謝）　音楽教室',
      designated: '',
      specialOfferings: [
        {
          id: 'sp-xmas',
          label: 'クリスマス',
          names:
            '架空一郎\t架空二郎\n架空三郎　清水　誠　中村　良子・健・優',
          cumulative: '499,000円',
        },
        {
          id: 'sp-cum-only',
          label: 'イースター',
          names: '',
          cumulative: '50,000円',
        },
      ],
    }

    const { container } = render(<Page3Preview doc={doc} />)
    const offSection = container.querySelector(
      '[data-section-id="p3-offerings"]',
    ) as HTMLElement | null
    expect(offSection).not.toBeNull()
    if (!offSection) return

    // セクション自体も w-full を維持し、固定6emカラム・28em上限・中点を使わない
    expect(offSection.className).toContain('w-full')
    expect(offSection.textContent).not.toContain('■')
    expect(offSection.querySelector('.grid-cols-\\[6em_minmax\\(0\\,1fr\\)\\]')).toBeNull()
    expect(offSection.querySelector('.max-w-\\[28em\\]')).toBeNull()

    // 礼拝・月定の金額行（（礼　拝） / （月　定）、下部区分線なし・自然余白のみ）を維持
    const headerAmounts = offSection.querySelector(
      '[data-offering-header-amounts="true"]',
    ) as HTMLElement | null
    expect(headerAmounts).not.toBeNull()
    expect(headerAmounts?.className).not.toContain('border-b')
    expect(headerAmounts?.className).toContain('mb-[0.2em]')
    const headerText = headerAmounts?.textContent ?? ''
    expect(headerText).toContain('（礼　拝）')
    expect(headerText).toContain('28,937円')
    expect(headerText).toContain('（月　定）')
    expect(headerText).toContain('270,000円')
    expect(headerText).not.toContain('・')

    // 該当者0件の項目は非表示
    expect(
      offSection.querySelector('[data-offering-category="marriage"]'),
    ).toBeNull()
    expect(
      offSection.querySelector('[data-offering-category="memorial"]'),
    ).toBeNull()
    expect(
      offSection.querySelector('[data-offering-category="designated"]'),
    ).toBeNull()

    // 小見出しは「（誕　生）」「（受　洗）」「（感　謝）」「（クリスマス）」「（イースター）」（縮小クラスなし）
    for (const [key, expectedHeading] of [
      ['birth', '（誕　生）'],
      ['baptism', '（受　洗）'],
      ['thanksgiving', '（感　謝）'],
      ['sp-xmas', '（クリスマス）'],
      ['sp-cum-only', '（イースター）'],
    ] as const) {
      const cat = offSection.querySelector(
        `[data-offering-category="${key}"]`,
      ) as HTMLElement | null
      expect(cat).not.toBeNull()
      const heading = cat?.querySelector('h3')
      expect(heading).not.toBeNull()
      expect(heading?.className).toContain('bulletin-bold')
      expect(heading?.className).toContain('font-bold')
      expect(heading?.className).not.toContain('text-[')
      expect(heading?.textContent).toBe(expectedHeading)
    }

    // 全項目が2列ぶら下げインデント（items-start + ml-[0.5em] + flex-1 + gap-x-[1em]）、単一半角スペース入り個人名と家族表記は分割されない
    const birthCat = offSection.querySelector(
      '[data-offering-category="birth"]',
    ) as HTMLElement
    expect(birthCat.dataset.offeringLayout).toBe('inline')
    expect(birthCat.className).toContain('flex')
    expect(birthCat.className).toContain('items-start')
    const birthBody = birthCat.querySelector('div') as HTMLElement
    expect(birthBody.className).toContain('ml-[0.5em]')
    expect(birthBody.className).toContain('flex-1')
    expect(birthBody.className).toContain('gap-x-[1em]')
    expect(birthBody.className).not.toContain('pl-[0.75em]')
    expect(birthBody.className).not.toMatch(/max-w-\[|pr-/)
    expect(within(birthCat).getByText('青木太郎').className).toContain(
      'whitespace-nowrap',
    )
    expect(within(birthCat).getByText('森 一郎').className).toContain(
      'whitespace-nowrap',
    )

    for (const inlineKey of ['baptism', 'thanksgiving'] as const) {
      const cat = offSection.querySelector(
        `[data-offering-category="${inlineKey}"]`,
      ) as HTMLElement
      expect(cat.dataset.offeringLayout).toBe('inline')
    }

    const xmasCat = offSection.querySelector(
      '[data-offering-category="sp-xmas"]',
    ) as HTMLElement
    expect(xmasCat.dataset.offeringLayout).toBe('inline')
    expect(xmasCat.className).toContain('items-start')
    const xmasBody = xmasCat.querySelector(
      '[data-offering-body="true"]',
    ) as HTMLElement
    expect(xmasBody.className).toContain('ml-[0.5em]')
    expect(xmasBody.className).toContain('flex-1')
    expect(xmasBody.className).toContain('flex-wrap')
    expect(xmasBody.className).toContain('gap-x-[1em]')
    expect(xmasBody.className).not.toContain('pl-[0.75em]')
    expect(xmasBody.className).not.toMatch(/max-w-\[|pr-/)
    expect(within(xmasCat).getByText('架空一郎').className).toContain(
      'whitespace-nowrap',
    )
    expect(within(xmasCat).getByText('架空二郎').className).toContain(
      'whitespace-nowrap',
    )
    const shimizuSpan = within(xmasCat).getByText(
      (_content, el) =>
        el?.tagName === 'SPAN' && el.textContent === '清水　誠',
    )
    expect(shimizuSpan.className).toContain('whitespace-nowrap')
    const nakamuraSpan = within(xmasCat).getByText(
      (_content, el) =>
        el?.tagName === 'SPAN' && el.textContent === '中村　良子・健・優',
    )
    expect(nakamuraSpan.className).toContain('whitespace-nowrap')
    const cumSpan = within(xmasCat).getByText('（累計：499,000円）')
    expect(cumSpan.className).toContain('ml-auto')
    expect(cumSpan.className).toContain('text-right')

    // 累計のみ入力された項目もインライン＋右寄せで表示される
    const cumOnlyCat = offSection.querySelector(
      '[data-offering-category="sp-cum-only"]',
    ) as HTMLElement
    expect(cumOnlyCat.dataset.offeringLayout).toBe('inline')
    const cumOnlySpan = within(cumOnlyCat).getByText('（累計：50,000円）')
    expect(cumOnlySpan.className).toContain('ml-auto')
    expect(cumOnlySpan.className).toContain('text-right')

    // 自動調整CSS変数バインディング維持
    expect(offSection.style.fontSize).toContain('--block-font-offerings')
    expect(offSection.style.lineHeight).toContain('--block-lh-offerings')

    // PrintSheets（3面・2面への移動）でも統一レイアウトが反映される
    const printOn3 = render(<PrintSheets doc={doc} />)
    const printPage3 = printOn3.container.querySelector(
      '[data-page="page3"]',
    ) as HTMLElement
    expect(
      printPage3.querySelector(
        '[data-section-id="p3-offerings"] [data-offering-category="sp-xmas"] h3',
      )?.textContent,
    ).toBe('（クリスマス）')

    doc.page3.offeringsPage = 2
    const printOn2 = render(<PrintSheets doc={doc} />)
    const printPage2 = printOn2.container.querySelector(
      '[data-page="page2"]',
    ) as HTMLElement
    expect(
      printPage2.querySelector(
        '[data-section-id="p3-offerings"] [data-offering-category="sp-xmas"] h3',
      )?.textContent,
    ).toBe('（クリスマス）')

    // 礼拝・月定のみ入力されて下位項目が0件の場合は下線も下部余白も付けない
    const amountOnlyDoc = createFactorySamplePreset()
    amountOnlyDoc.page3.offerings = {
      worshipAmount: '28,937円',
      monthlyAmount: '270,000円',
      birth: '',
      baptism: '',
      marriage: '',
      memorial: '',
      thanksgiving: '',
      designated: '',
      specialOfferings: [],
    }
    const amountOnlyView = render(<Page3Preview doc={amountOnlyDoc} />)
    const amountOnlyHeader = amountOnlyView.container.querySelector(
      '[data-offering-header-amounts="true"]',
    ) as HTMLElement | null
    expect(amountOnlyHeader).not.toBeNull()
    expect(amountOnlyHeader?.className).not.toContain('border-b')
    expect(amountOnlyHeader?.className).not.toContain('mb-[0.2em]')
  })

  it('全名簿型献金項目が2列ぶら下げインデント構造に統一され、氏名単位折り返し・括弧付き長文・自由幅ラベル・印刷/自動調整と両立する', () => {
    const doc = createFactorySamplePreset()
    doc.page3.offerings = {
      worshipAmount: '20,000円',
      monthlyAmount: '100,000円',
      extraAmounts: [],
      birth: '金　鍾圭（感謝）',
      baptism:
        '金　鍾圭　田賀由美子　仲程愛美　橋原一輝　長嶺ひかり　橋原栄見　林　澄子　松岡義人　松岡朋子　チャン チェオン ジェン　山本隆史(隆史・美慈・真悠・恕蔵・潤子)',
      marriage: '',
      memorial: '',
      thanksgiving: '',
      designated: '',
      specialOfferings: [
        {
          id: 'sp-free-wide',
          label: '特別感謝献金',
          names: '青木太郎　石井花子　上田一郎　遠藤次郎　大野美咲',
          cumulative: '150,000円',
          labelStyle: { widthMode: 'free', scaleX: 100, letterSpacingEm: 0 },
        },
        {
          id: 'sp-xmas',
          label: 'クリスマス',
          names:
            '架空一郎　架空二郎　架空三郎　清水　誠　中村　良子・健・優　松岡義人　松岡朋子',
          cumulative: '499,000円',
        },
      ],
    }

    const framed = render(
      <A5PageFrame
        pageKey="page3"
        density={DEFAULT_DENSITY_BY_PAGE.page3}
        fontOption={getFontOption('ud-kyokasho')}
      >
        <Page3Preview doc={doc} />
      </A5PageFrame>,
    )
    const offSection = framed.container.querySelector(
      '[data-section-id="p3-offerings"]',
    ) as HTMLElement
    expect(offSection).not.toBeNull()
    expect(offSection.innerHTML).not.toContain('text-[')
    expect(offSection.style.fontSize).toContain('--block-font-offerings')
    expect(offSection.style.lineHeight).toContain('--block-lh-offerings')

    // 項目間縦間隔は --page-p-gap * 0.42 に統一
    const listContainer = offSection.querySelector('.bulletin-p-gap') as HTMLElement
    expect(listContainer.style.gap).toBe('calc(var(--page-p-gap, 2.5pt) * 0.42)')

    // すべての名簿型項目が items-start 2列（左 shrink-0 whitespace-nowrap / 右 ml-[0.5em] flex-1 flex-wrap）
    for (const key of ['birth', 'baptism', 'sp-free-wide', 'sp-xmas'] as const) {
      const row = offSection.querySelector(
        `[data-offering-category="${key}"]`,
      ) as HTMLElement
      expect(row.dataset.offeringLayout).toBe('inline')
      expect(row.className).toContain('flex')
      expect(row.className).toContain('items-start')
      const heading = row.querySelector('h3') as HTMLElement
      expect(heading.className).toContain('shrink-0')
      expect(heading.className).toContain('whitespace-nowrap')
      expect(heading.className).toContain('leading-[inherit]')
      const body = row.querySelector('[data-offering-body="true"]') as HTMLElement
      expect(body.className).toContain('ml-[0.5em]')
      expect(body.className).toContain('flex-1')
      expect(body.className).toContain('flex-wrap')
      expect(body.className).toContain('gap-x-[1em]')
      expect(body.className).not.toContain('pl-[0.75em]')
    }

    // 姓・名間の全角/半角スペース入り氏名が1トークンかつ whitespace-nowrap で保持される
    const baptismRow = offSection.querySelector(
      '[data-offering-category="baptism"]',
    ) as HTMLElement
    for (const exactName of [
      '金　鍾圭',
      '林　澄子',
      'チャン チェオン ジェン',
    ]) {
      const span = within(baptismRow).getByText(
        (_content, el) => el?.tagName === 'SPAN' && el.textContent === exactName,
      )
      expect(span.className).toContain('whitespace-nowrap')
    }

    // 括弧付記の姓・名マージ（金　鍾圭（感謝））も1トークンに結合され、長文括弧付き氏名は超過時のみ折り返し可能
    const birthRow = offSection.querySelector(
      '[data-offering-category="birth"]',
    ) as HTMLElement
    const kimWithNote = within(birthRow).getByText(
      (_content, el) =>
        el?.tagName === 'SPAN' && el.textContent === '金　鍾圭（感謝）',
    )
    expect(kimWithNote.className).toContain('min-w-0')
    expect(kimWithNote.className).toContain('max-w-full')
    expect(kimWithNote.className).toContain('break-words')

    const yamamotoLong = within(baptismRow).getByText(
      (_content, el) =>
        el?.tagName === 'SPAN' &&
        el.textContent === '山本隆史(隆史・美慈・真悠・恕蔵・潤子)',
    )
    expect(yamamotoLong.className).toContain('min-w-0')
    expect(yamamotoLong.className).toContain('max-w-full')
    expect(yamamotoLong.className).toContain('break-words')

    // 自由幅（圧縮解除）ラベルの項目でも圧縮なし＋2列ぶら下げインデントが維持される
    const freeRow = offSection.querySelector(
      '[data-offering-category="sp-free-wide"]',
    ) as HTMLElement
    expect(
      freeRow.querySelector('[data-offering-long-label-inner="true"]'),
    ).toBeNull()
    expect(freeRow.querySelector('h3')?.textContent).toBe('（特別感謝献金）')

    // PrintSheets（3面・2面移動）でも同一2列構造で出力される
    const printOn3 = render(<PrintSheets doc={doc} />)
    const printPage3 = printOn3.container.querySelector(
      '[data-page="page3"]',
    ) as HTMLElement
    for (const key of ['baptism', 'sp-free-wide', 'sp-xmas'] as const) {
      const row = printPage3.querySelector(
        `[data-offering-category="${key}"]`,
      ) as HTMLElement
      expect(row.dataset.offeringLayout).toBe('inline')
      expect(row.className).toContain('items-start')
      expect(
        row.querySelector('[data-offering-body="true"]')?.className,
      ).toContain('flex-1')
    }

    doc.page3.offeringsPage = 2
    const printOn2 = render(<PrintSheets doc={doc} />)
    const printPage2 = printOn2.container.querySelector(
      '[data-page="page2"]',
    ) as HTMLElement
    expect(
      printPage2
        .querySelector('[data-offering-category="sp-free-wide"]')
        ?.getAttribute('data-offering-layout'),
    ).toBe('inline')
    expect(
      printPage2
        .querySelector('[data-offering-category="sp-free-wide"] [data-offering-body="true"]')
        ?.className,
    ).toContain('ml-[0.5em]')
  })

  it('サンプルデータ(No.1 / 2026年12月6日)でクリスマスを含む全項目が2列ぶら下げインデントになり、集会報告(10件)も揃って描画される', () => {
    const doc = createFactorySamplePreset()
    const { container } = render(<Page3Preview doc={doc} />)

    const offSection = container.querySelector(
      '[data-section-id="p3-offerings"]',
    ) as HTMLElement | null
    expect(offSection).not.toBeNull()
    if (!offSection) return

    const headerAmounts = offSection.querySelector(
      '[data-offering-header-amounts="true"]',
    ) as HTMLElement
    const worshipValueSpan = within(headerAmounts).getByText('20,000円')
    expect(worshipValueSpan.className).toContain('ml-[0.5em]')

    for (const inlineKey of [
      'birth',
      'baptism',
      'memorial',
      'thanksgiving',
      'designated',
      'sp-1',
    ] as const) {
      const row = offSection.querySelector(
        `[data-offering-category="${inlineKey}"]`,
      ) as HTMLElement | null
      expect(row).not.toBeNull()
      expect(row?.dataset.offeringLayout).toBe('inline')
      expect(row?.className).toContain('items-start')
      const bodyDiv = row?.querySelector(
        '[data-offering-body="true"]',
      ) as HTMLElement
      expect(bodyDiv.className).toContain('ml-[0.5em]')
      expect(bodyDiv.className).toContain('flex-1')
      expect(bodyDiv.className).not.toContain('pl-[0.75em]')
    }

    const mrSection = container.querySelector(
      '[data-section-id="p3-meeting-reports"]',
    ) as HTMLElement | null
    expect(mrSection).not.toBeNull()
    const mrRows = mrSection?.querySelectorAll(
      '.grid.grid-cols-\\[7\\.6em_1fr_3\\.6em\\]',
    )
    expect(mrRows).toHaveLength(10)

    const printView = render(<PrintSheets doc={doc} />)
    const printPage3 = printView.container.querySelector(
      '[data-page="page3"]',
    ) as HTMLElement
    expect(
      printPage3
        .querySelector('[data-offering-category="birth"]')
        ?.getAttribute('data-offering-layout'),
    ).toBe('inline')
    expect(
      printPage3
        .querySelector('[data-offering-category="sp-1"]')
        ?.getAttribute('data-offering-layout'),
    ).toBe('inline')
    expect(
      printPage3.querySelectorAll(
        '[data-section-id="p3-meeting-reports"] .grid.grid-cols-\\[7\\.6em_1fr_3\\.6em\\]',
      ),
    ).toHaveLength(10)
  })

  it('【集会報告】の新規日付行に「・」が付き、「〃」行・空日付行には付かない（3面・4面印刷出力含む）', () => {
    const doc = createFactorySamplePreset()
    doc.page3.meetingReports = [
      {
        id: 'mr-sun',
        dateText: '12月13日(日)',
        sameAsAbove: false,
        title: '主日礼拝',
        count: '38名',
      },
      {
        id: 'mr-same',
        dateText: '12月13日(日)',
        sameAsAbove: true,
        title: '聖歌隊練習',
        count: '12名',
      },
      {
        id: 'mr-blank',
        dateText: '',
        sameAsAbove: false,
        title: '臨時打合せ',
        count: '5名',
      },
      {
        id: 'mr-thu',
        dateText: '12月17日(木)',
        sameAsAbove: false,
        title: '祈祷会',
        count: '10名',
      },
    ]

    const { container } = render(<Page3Preview doc={doc} />)
    const mrSection = container.querySelector(
      '[data-section-id="p3-meeting-reports"]',
    ) as HTMLElement | null
    expect(mrSection).not.toBeNull()
    if (!mrSection) return

    const rows = Array.from(
      mrSection.querySelectorAll('.grid.grid-cols-\\[7\\.6em_1fr_3\\.6em\\]'),
    ) as HTMLElement[]
    expect(rows).toHaveLength(4)

    expect(rows[0].children[0].textContent?.replace(/\s+/g, ' ').trim()).toBe(
      '・12月13日(日)',
    )
    const mrFirstDot = rows[0].children[0].querySelector(
      'span[aria-hidden="true"]',
    )
    expect(mrFirstDot?.textContent).toBe('・')
    expect(mrFirstDot?.className).toContain('ml-[-0.25em]')
    expect(mrFirstDot?.className).toContain('mr-[-0.2em]')
    expect(rows[1].children[0].textContent?.replace(/\s+/g, ' ').trim()).toBe(
      '〃',
    )
    const mrSameSpan = rows[1].children[0].querySelector('span')
    expect(mrSameSpan?.className).not.toContain('pl-[0.75em]')
    expect(mrSameSpan?.className).toContain('text-center')
    expect(rows[2].children[0].textContent?.replace(/\s+/g, ' ').trim()).toBe(
      '',
    )
    expect(rows[3].children[0].textContent?.replace(/\s+/g, ' ').trim()).toBe(
      '・12月17日(木)',
    )

    // PrintSheets（3面・4面移動）確認
    const printOn3 = render(<PrintSheets doc={doc} />)
    const printPage3 = printOn3.container.querySelector(
      '[data-page="page3"]',
    ) as HTMLElement
    expect(
      printPage3
        .querySelector('[data-section-id="p3-meeting-reports"]')
        ?.textContent?.replace(/\s+/g, ' '),
    ).toContain('・12月13日(日)')

    doc.page3.meetingReportsPage = 4
    const printOn4 = render(<PrintSheets doc={doc} />)
    const printPage4 = printOn4.container.querySelector(
      '[data-page="page4"]',
    ) as HTMLElement
    expect(
      printPage4
        .querySelector('[data-section-id="p3-meeting-reports"]')
        ?.textContent?.replace(/\s+/g, ' '),
    ).toContain('・12月17日(木)')
  })

  it('【集会報告】の日付先頭に空白があってもトリムされ、「・」直後に余分な空白が入らない', () => {
    const doc = createFactorySamplePreset()
    doc.page3.meetingReports = [
      {
        id: 'mr-leading-space',
        dateText: ' 12月17日(木)',
        sameAsAbove: false,
        title: '祈祷会',
        count: '10名',
      },
    ]

    const { container } = render(<Page3Preview doc={doc} />)
    const mrSection = container.querySelector(
      '[data-section-id="p3-meeting-reports"]',
    ) as HTMLElement | null
    expect(mrSection).not.toBeNull()
    if (!mrSection) return

    const rows = Array.from(
      mrSection.querySelectorAll('.grid.grid-cols-\\[7\\.6em_1fr_3\\.6em\\]'),
    ) as HTMLElement[]
    expect(rows).toHaveLength(1)
    expect(rows[0].children[0].textContent).toBe('・12月17日(木)')
  })

  it('献金報告の文字数別デフォルト（2〜3文字非圧縮・4文字専用・5文字以上共通）がプレビュー・印刷出力まで正しく適用される', () => {
    const doc = createFactorySamplePreset()
    doc.page3.offeringLongLabelScaleX = 68
    doc.page3.offeringLongLabelLetterSpacingEm = -0.02
    doc.page3.offerings = {
      worshipAmount: '20,000円',
      monthlyAmount: '100,000円',
      extraAmounts: [],
      birth: '青木太郎',
      baptism: '石井花子',
      marriage: '',
      memorial: '上田一郎',
      thanksgiving: '遠藤次郎',
      designated: '大野美咲',
      specialOfferings: [
        { id: 'sp-short', label: '特別', names: '木村健太', cumulative: '' },
        { id: 'sp-thanks', label: '感謝祭', names: '森一郎', cumulative: '' },
        {
          id: 'sp-social',
          label: '社会事業',
          names: '中村良子',
          cumulative: '',
        },
        {
          id: 'sp-tokubetsu',
          label: '特別感謝',
          names: '高橋次郎',
          cumulative: '',
        },
        {
          id: 'sp-souin',
          label: '総員献金',
          names: '佐藤花子',
          cumulative: '',
        },
        {
          id: 'sp-xmas',
          label: 'クリスマス',
          names: '小林陽子',
          cumulative: '120,000円',
        },
        {
          id: 'sp-easter',
          label: 'イースター',
          names: '清水誠',
          cumulative: '',
        },
      ],
    }

    const initialView = render(<Page3Preview doc={doc} />)
    const offSection = initialView.container.querySelector(
      '[data-section-id="p3-offerings"]',
    ) as HTMLElement

    // 2〜3文字カテゴリ（礼拝・月定・誕生・受洗・就眠・感謝・指定・特別・感謝祭）には圧縮を適用しない
    const headerAmounts = offSection.querySelector(
      '[data-offering-header-amounts="true"]',
    ) as HTMLElement
    expect(
      headerAmounts.querySelector('[data-offering-long-label-inner="true"]'),
    ).toBeNull()

    for (const shortKey of [
      'birth',
      'baptism',
      'memorial',
      'thanksgiving',
      'designated',
      'sp-short',
      'sp-thanks',
    ] as const) {
      const row = offSection.querySelector(
        `[data-offering-category="${shortKey}"]`,
      ) as HTMLElement
      expect(
        row.querySelector('[data-offering-long-label-inner="true"]'),
      ).toBeNull()
    }

    // 4文字カテゴリ（社会事業・特別感謝・総員献金）は専用デフォルト（0.9em / scaleX(0.84) / -0.01em）
    for (const [key, expectedHeading] of [
      ['sp-social', '（社会事業）'],
      ['sp-tokubetsu', '（特別感謝）'],
      ['sp-souin', '（総員献金）'],
    ] as const) {
      const row = offSection.querySelector(
        `[data-offering-category="${key}"]`,
      ) as HTMLElement
      const h3 = row.querySelector('h3') as HTMLElement
      expect(h3.textContent).toBe(expectedHeading)
      const inner = row.querySelector(
        '[data-offering-long-label-inner="true"]',
      ) as HTMLElement | null
      expect(inner).not.toBeNull()
      expect(inner?.style.fontSize).toBe('0.9em')
      expect(inner?.style.transform).toBe('scaleX(0.84)')
      expect(inner?.style.transformOrigin).toBe('left center')
      expect(inner?.style.letterSpacing).toBe('-0.01em')
    }

    // 5文字以上カテゴリ（クリスマス・イースター）はセクション共通設定（68% / -0.02em）
    for (const [key, expectedHeading] of [
      ['sp-xmas', '（クリスマス）'],
      ['sp-easter', '（イースター）'],
    ] as const) {
      const row = offSection.querySelector(
        `[data-offering-category="${key}"]`,
      ) as HTMLElement
      const h3 = row.querySelector('h3') as HTMLElement
      expect(h3.textContent).toBe(expectedHeading)
      const inner = row.querySelector(
        '[data-offering-long-label-inner="true"]',
      ) as HTMLElement | null
      expect(inner).not.toBeNull()
      expect(inner?.style.fontSize).toBe('')
      expect(inner?.style.transform).toBe('scaleX(0.68)')
      expect(inner?.style.transformOrigin).toBe('left center')
      expect(inner?.style.letterSpacing).toBe('-0.02em')
    }

    // セクション共通スライダー変更時は5文字以上にのみ即時反映され、4文字は専用既定値を維持する
    doc.page3.offeringLongLabelScaleX = 82
    doc.page3.offeringLongLabelLetterSpacingEm = -0.05

    const updatedView = render(<Page3Preview doc={doc} />)
    for (const key of ['sp-xmas', 'sp-easter']) {
      const inner = updatedView.container.querySelector(
        `[data-offering-category="${key}"] [data-offering-long-label-inner="true"]`,
      ) as HTMLElement
      expect(inner.style.transform).toBe('scaleX(0.82)')
      expect(inner.style.letterSpacing).toBe('-0.05em')
    }
    for (const key of ['sp-social', 'sp-tokubetsu', 'sp-souin']) {
      const inner = updatedView.container.querySelector(
        `[data-offering-category="${key}"] [data-offering-long-label-inner="true"]`,
      ) as HTMLElement
      expect(inner.style.fontSize).toBe('0.9em')
      expect(inner.style.transform).toBe('scaleX(0.84)')
      expect(inner.style.letterSpacing).toBe('-0.01em')
    }

    const printOn3 = render(<PrintSheets doc={doc} />)
    for (const key of ['sp-xmas', 'sp-easter']) {
      const inner = printOn3.container.querySelector(
        `[data-page="page3"] [data-offering-category="${key}"] [data-offering-long-label-inner="true"]`,
      ) as HTMLElement
      expect(inner.style.transform).toBe('scaleX(0.82)')
      expect(inner.style.letterSpacing).toBe('-0.05em')
    }
    const printFour = printOn3.container.querySelector(
      '[data-page="page3"] [data-offering-category="sp-tokubetsu"] [data-offering-long-label-inner="true"]',
    ) as HTMLElement
    expect(printFour.style.fontSize).toBe('0.9em')
    expect(printFour.style.transform).toBe('scaleX(0.84)')

    doc.page3.offeringsPage = 2
    const printOn2 = render(<PrintSheets doc={doc} />)
    const printPage2Easter = printOn2.container.querySelector(
      '[data-page="page2"] [data-offering-category="sp-easter"] [data-offering-long-label-inner="true"]',
    ) as HTMLElement
    expect(printPage2Easter.style.transform).toBe('scaleX(0.82)')
    expect(printPage2Easter.style.letterSpacing).toBe('-0.05em')
  })

  it('金額専用の追加献金項目を礼拝・月定の下に自由幅で追加・整形・並替・削除でき、未追加時は余白が増えない', () => {
    function ExtraAmountsHarness() {
      const [doc, setDoc] = useState(() => createFactorySamplePreset())
      return (
        <div>
          <div data-testid="editor-root">
            <Page3Editor
              doc={doc}
              onUpdateDoc={setDoc}
              onChangeDensity={(next) =>
                setDoc((prev) => ({
                  ...prev,
                  density: { ...prev.density, page3: next },
                }))
              }
              onJumpToPage2Notices={() => {}}
            />
          </div>
          <div data-testid="preview-root">
            <A5PageFrame
              pageKey="page3"
              density={doc.density.page3}
              fontOption={getFontOption('ud-kyokasho')}
            >
              <Page3Preview doc={doc} />
            </A5PageFrame>
          </div>
          <div data-testid="print-root">
            <PrintSheets doc={doc} />
          </div>
        </div>
      )
    }

    const { getByTestId } = render(<ExtraAmountsHarness />)
    const editorRoot = getByTestId('editor-root')
    const previewRoot = getByTestId('preview-root')
    const printRoot = getByTestId('print-root')

    // 未追加時: extraAmounts コンテナは非表示、礼拝・月定行に mb-[0.2em] あり
    expect(
      previewRoot.querySelector('[data-offering-extra-amounts="true"]'),
    ).toBeNull()
    expect(
      previewRoot.querySelector('[data-offering-header-amounts="true"]')
        ?.className,
    ).toContain('mb-[0.2em]')

    fireEvent.click(within(editorRoot).getByRole('button', { name: '献金報告' }))
    fireEvent.click(
      within(editorRoot).getByRole('button', { name: '金額項目を追加' }),
    )

    const labelInputs = within(editorRoot).getAllByLabelText(
      '金額項目名',
    ) as HTMLInputElement[]
    const amountInputs = within(editorRoot).getAllByLabelText(
      '金額',
    ) as HTMLInputElement[]
    fireEvent.change(labelInputs[0], {
      target: { value: 'キャンドルサービス席上献金' },
    })
    fireEvent.change(amountInputs[0], { target: { value: '12345' } })
    fireEvent.blur(amountInputs[0])
    expect(amountInputs[0].value).toBe('12,345円')

    // プレビュー配置順: headerAmounts → extraAmounts → birth
    const offSection = previewRoot.querySelector(
      '[data-section-id="p3-offerings"]',
    ) as HTMLElement
    expect(offSection.innerHTML).not.toContain('text-[')
    const headerEl = offSection.querySelector(
      '[data-offering-header-amounts="true"]',
    ) as HTMLElement
    const extraEl = offSection.querySelector(
      '[data-offering-extra-amounts="true"]',
    ) as HTMLElement
    const birthEl = offSection.querySelector(
      '[data-offering-category="birth"]',
    ) as HTMLElement
    expect(extraEl).not.toBeNull()
    expect(headerEl.className).not.toContain('mb-[0.2em]')
    expect(extraEl.className).toContain('mb-[0.2em]')
    expect(headerEl.nextElementSibling).toBe(extraEl)
    expect(extraEl.nextElementSibling).toBe(birthEl)

    // 自由幅（scaleX・圧縮用ラッパーなし）で表示される
    expect(extraEl.textContent).toContain('（キャンドルサービス席上献金）')
    expect(extraEl.textContent).toContain('12,345円')
    expect(
      extraEl.querySelector('[data-offering-long-label-inner="true"]'),
    ).toBeNull()
    expect(extraEl.innerHTML).not.toContain('scaleX')

    // PrintSheets（3面）にも同一表示
    const printExtra = printRoot.querySelector(
      '[data-page="page3"] [data-offering-extra-amounts="true"]',
    ) as HTMLElement
    expect(printExtra.textContent).toContain('（キャンドルサービス席上献金）')
    expect(printExtra.textContent).toContain('12,345円')

    // 2件目を追加して上へ移動（並替確認）
    fireEvent.click(
      within(editorRoot).getByRole('button', { name: '金額項目を追加' }),
    )
    const labelInputs2 = within(editorRoot).getAllByLabelText(
      '金額項目名',
    ) as HTMLInputElement[]
    const amountInputs2 = within(editorRoot).getAllByLabelText(
      '金額',
    ) as HTMLInputElement[]
    fireEvent.change(labelInputs2[1], { target: { value: '年末特別献金' } })
    fireEvent.change(amountInputs2[1], { target: { value: '5000' } })
    fireEvent.blur(amountInputs2[1])

    const rows = editorRoot.querySelectorAll('.offering-amount-row')
    expect(rows).toHaveLength(2)
    fireEvent.click(
      within(rows[1] as HTMLElement).getByRole('button', { name: '上へ移動' }),
    )
    const extraRowsAfterMove = extraEl.querySelectorAll(
      '[data-offering-extra-amount]',
    )
    expect(extraRowsAfterMove[0].textContent).toContain('年末特別献金')
    expect(extraRowsAfterMove[0].textContent).toContain('5,000円')
    expect(extraRowsAfterMove[1].textContent).toContain(
      'キャンドルサービス席上献金',
    )

    // 2件すべて削除するとコンテナが消えて余白が戻る
    const rowsBeforeDelete = editorRoot.querySelectorAll('.offering-amount-row')
    fireEvent.click(
      within(rowsBeforeDelete[0] as HTMLElement).getByRole('button', {
        name: '行を削除',
      }),
    )
    const lastRow = editorRoot.querySelector('.offering-amount-row') as HTMLElement
    fireEvent.click(
      within(lastRow).getByRole('button', { name: '行を削除' }),
    )
    expect(
      previewRoot.querySelector('[data-offering-extra-amounts="true"]'),
    ).toBeNull()
    expect(
      previewRoot.querySelector('[data-offering-header-amounts="true"]')
        ?.className,
    ).toContain('mb-[0.2em]')
  })

  it('金額のみの追加項目の表示位置（礼拝・月定の下／献金者名簿の下／特別献金の下／一番下）を自由に切替でき、名称変更追従・削除フォールバック・印刷出力が一致する', () => {
    function PositionHarness() {
      const [doc, setDoc] = useState(() => createFactorySamplePreset())
      return (
        <div>
          <div data-testid="editor-root">
            <Page3Editor
              doc={doc}
              onUpdateDoc={setDoc}
              onChangeDensity={(next) =>
                setDoc((prev) => ({
                  ...prev,
                  density: { ...prev.density, page3: next },
                }))
              }
              onJumpToPage2Notices={() => {}}
            />
          </div>
          <div data-testid="preview-root">
            <A5PageFrame
              pageKey="page3"
              density={doc.density.page3}
              fontOption={getFontOption('ud-kyokasho')}
            >
              <Page3Preview doc={doc} />
            </A5PageFrame>
          </div>
          <div data-testid="print-root">
            <PrintSheets doc={doc} />
          </div>
        </div>
      )
    }

    const { getByTestId } = render(<PositionHarness />)
    const editorRoot = getByTestId('editor-root')
    const previewRoot = getByTestId('preview-root')
    const printRoot = getByTestId('print-root')

    fireEvent.click(within(editorRoot).getByRole('button', { name: '献金報告' }))

    // セクション見出しが変更後の文言になっていること
    expect(within(editorRoot).getByText('金額のみの追加項目')).not.toBeNull()
    expect(
      within(editorRoot).queryByText(/金額のみの追加項目（礼拝・月定の下に表示）/),
    ).toBeNull()

    // 1件追加（キャンドルサービス席上献金）
    fireEvent.click(
      within(editorRoot).getByRole('button', { name: '金額項目を追加' }),
    )
    const labelInput = within(editorRoot).getByLabelText(
      '金額項目名',
    ) as HTMLInputElement
    const amountInput = within(editorRoot).getByLabelText(
      '金額',
    ) as HTMLInputElement
    const positionSelect = within(editorRoot).getByLabelText(
      '表示位置',
    ) as HTMLSelectElement

    fireEvent.change(labelInput, {
      target: { value: 'キャンドルサービス席上献金' },
    })
    fireEvent.change(amountInput, { target: { value: '12345' } })
    fireEvent.blur(amountInput)

    // デフォルトは「礼拝・月定の下」
    expect(positionSelect.value).toBe('afterHeader')
    const optionLabels = Array.from(positionSelect.options).map((o) => o.text)
    expect(optionLabels).toEqual([
      '礼拝・月定の下',
      '献金者名簿の下',
      '「クリスマス」の下',
      '一番下（献金報告の末尾）',
    ])

    const offSection = previewRoot.querySelector(
      '[data-section-id="p3-offerings"]',
    ) as HTMLElement
    const headerEl = offSection.querySelector(
      '[data-offering-header-amounts="true"]',
    ) as HTMLElement
    const designatedEl = offSection.querySelector(
      '[data-offering-category="designated"]',
    ) as HTMLElement
    const sp1El = offSection.querySelector(
      '[data-offering-category="sp-1"]',
    ) as HTMLElement

    // 1) 「クリスマス」の下へ変更
    fireEvent.change(positionSelect, { target: { value: 'afterSpecial:sp-1' } })
    expect(headerEl.className).toContain('mb-[0.2em]')
    const afterSpPreview = offSection.querySelector(
      '[data-offering-extra-position="afterSpecial:sp-1"]',
    ) as HTMLElement
    expect(afterSpPreview).not.toBeNull()
    expect(sp1El.nextElementSibling).toBe(afterSpPreview)
    expect(afterSpPreview.textContent).toContain('（キャンドルサービス席上献金）')
    expect(afterSpPreview.textContent).toContain('12,345円')

    // 印刷出力にも同一位置で反映
    const printSp1 = printRoot.querySelector(
      '[data-page="page3"] [data-offering-category="sp-1"]',
    ) as HTMLElement
    const printAfterSp = printRoot.querySelector(
      '[data-page="page3"] [data-offering-extra-position="afterSpecial:sp-1"]',
    ) as HTMLElement
    expect(printSp1.nextElementSibling).toBe(printAfterSp)
    expect(printAfterSp.textContent).toContain('キャンドルサービス席上献金')

    // 特別献金の名称変更に追従し、選択値（ID紐づけ）が維持されること
    const specialNameInput = within(editorRoot).getByDisplayValue(
      'クリスマス',
    ) as HTMLInputElement
    fireEvent.change(specialNameInput, { target: { value: 'クリスマス特別' } })
    expect(positionSelect.value).toBe('afterSpecial:sp-1')
    expect(
      Array.from(positionSelect.options).map((o) => o.text),
    ).toContain('「クリスマス特別」の下')

    // 2) 「献金者名簿の下」へ変更
    fireEvent.change(positionSelect, { target: { value: 'afterStandard' } })
    const afterStdPreview = offSection.querySelector(
      '[data-offering-extra-position="afterStandard"]',
    ) as HTMLElement
    expect(designatedEl.nextElementSibling).toBe(afterStdPreview)
    expect(afterStdPreview.nextElementSibling).toBe(sp1El)

    // 3) 2件目も同じ「一番下」へ配置し、↑ボタンで順序が入れ替わることを確認
    fireEvent.change(positionSelect, { target: { value: 'bottom' } })
    fireEvent.click(
      within(editorRoot).getByRole('button', { name: '金額項目を追加' }),
    )
    const rows = editorRoot.querySelectorAll('.offering-amount-row')
    const secondLabel = within(rows[1] as HTMLElement).getByLabelText(
      '金額項目名',
    ) as HTMLInputElement
    const secondAmount = within(rows[1] as HTMLElement).getByLabelText(
      '金額',
    ) as HTMLInputElement
    const secondPos = within(rows[1] as HTMLElement).getByLabelText(
      '表示位置',
    ) as HTMLSelectElement
    fireEvent.change(secondLabel, { target: { value: '年末感謝献金' } })
    fireEvent.change(secondAmount, { target: { value: '5000' } })
    fireEvent.blur(secondAmount)
    fireEvent.change(secondPos, { target: { value: 'bottom' } })

    const bottomBeforeMove = offSection.querySelectorAll(
      '[data-offering-extra-position="bottom"] [data-offering-extra-amount]',
    )
    expect(bottomBeforeMove).toHaveLength(2)
    expect(bottomBeforeMove[0].textContent).toContain('キャンドルサービス席上献金')
    expect(bottomBeforeMove[1].textContent).toContain('年末感謝献金')

    fireEvent.click(
      within(rows[1] as HTMLElement).getByRole('button', { name: '上へ移動' }),
    )
    const bottomAfterMove = offSection.querySelectorAll(
      '[data-offering-extra-position="bottom"] [data-offering-extra-amount]',
    )
    expect(bottomAfterMove[0].textContent).toContain('年末感謝献金')
    expect(bottomAfterMove[1].textContent).toContain('キャンドルサービス席上献金')

    // 4) 紐づけ先の特別献金を削除した場合、「一番下」へ安全にフォールバックし表示が消えないこと
    const updatedRows = editorRoot.querySelectorAll('.offering-amount-row')
    const candleRowPos = within(updatedRows[1] as HTMLElement).getByLabelText(
      '表示位置',
    ) as HTMLSelectElement
    fireEvent.change(candleRowPos, { target: { value: 'afterSpecial:sp-1' } })
    expect(
      offSection.querySelector(
        '[data-offering-extra-position="afterSpecial:sp-1"]',
      ),
    ).not.toBeNull()

    fireEvent.click(within(editorRoot).getByTitle('削除'))
    expect(
      offSection.querySelector('[data-offering-category="sp-1"]'),
    ).toBeNull()
    expect(candleRowPos.value).toBe('bottom')
    const fallbackBottom = offSection.querySelector(
      '[data-offering-extra-position="bottom"]',
    ) as HTMLElement
    expect(fallbackBottom.textContent).toContain('キャンドルサービス席上献金')
    expect(fallbackBottom.textContent).toContain('12,345円')
  })

  it('特別献金ごとの個別「微調整」パネル（固定幅/自由幅・長体・字間・リセット・変更点インジケータ）が即時・印刷出力へ反映される', () => {
    function PerItemTuningHarness() {
      const [doc, setDoc] = useState(() => {
        const base = createFactorySamplePreset()
        return {
          ...base,
          page3: {
            ...base.page3,
            offerings: {
              ...base.page3.offerings,
              specialOfferings: [
                {
                  id: 'sp-4char',
                  label: '特別感謝',
                  names: '青木太郎',
                  cumulative: '',
                },
                {
                  id: 'sp-xmas',
                  label: 'クリスマス',
                  names: '石井花子',
                  cumulative: '',
                },
              ],
            },
          },
        }
      })
      return (
        <div>
          <div data-testid="editor-root">
            <Page3Editor
              doc={doc}
              onUpdateDoc={setDoc}
              onChangeDensity={(next) =>
                setDoc((prev) => ({
                  ...prev,
                  density: { ...prev.density, page3: next },
                }))
              }
              onJumpToPage2Notices={() => {}}
            />
          </div>
          <div data-testid="preview-root">
            <Page3Preview doc={doc} />
          </div>
          <div data-testid="print-root">
            <PrintSheets doc={doc} />
          </div>
        </div>
      )
    }

    const { getByTestId } = render(<PerItemTuningHarness />)
    const editorRoot = getByTestId('editor-root')
    const previewRoot = getByTestId('preview-root')
    const printRoot = getByTestId('print-root')

    fireEvent.click(within(editorRoot).getByRole('button', { name: '献金報告' }))

    const toggleBtn = within(editorRoot).getByTitle(
      '特別感謝のラベル表示を微調整',
    )
    // 初期状態では閉じており、変更点インジケータは無い
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('false')
    expect(toggleBtn.querySelector('[title="標準値から微調整中"]')).toBeNull()

    // パネルを開く
    fireEvent.click(toggleBtn)
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('true')

    const panel = within(editorRoot)
      .getByText('4文字・既定 84%')
      .closest('div.rounded-md') as HTMLElement
    expect(panel).not.toBeNull()

    const widthModeGroup = within(panel).getByRole('group', {
      name: '幅モード',
    })
    const scaleSlider = within(panel).getByLabelText(
      /^長体（横幅）/,
    ) as HTMLInputElement
    const lsSlider = within(panel).getByLabelText(/^字間/) as HTMLInputElement
    expect(scaleSlider.min).toBe('50')
    expect(scaleSlider.max).toBe('100')

    // 自由幅（圧縮解除）へ切替 -> プレビュー・印刷ともに圧縮なし、長体スライダー無効、変更インジケータ表示
    fireEvent.click(
      within(widthModeGroup).getByRole('button', { name: '自由幅（圧縮解除）' }),
    )
    expect(scaleSlider.disabled).toBe(true)
    expect(toggleBtn.querySelector('[title="標準値から微調整中"]')).not.toBeNull()
    expect(
      previewRoot.querySelector(
        '[data-offering-category="sp-4char"] [data-offering-long-label-inner="true"]',
      ),
    ).toBeNull()
    expect(
      printRoot.querySelector(
        '[data-page="page3"] [data-offering-category="sp-4char"] [data-offering-long-label-inner="true"]',
      ),
    ).toBeNull()

    // 固定幅へ戻す -> 4文字既定へ復帰しインジケータが消える
    fireEvent.click(
      within(widthModeGroup).getByRole('button', { name: '固定幅（括弧合わせ）' }),
    )
    expect(scaleSlider.disabled).toBe(false)
    expect(toggleBtn.querySelector('[title="標準値から微調整中"]')).toBeNull()
    const restoredInner = previewRoot.querySelector(
      '[data-offering-category="sp-4char"] [data-offering-long-label-inner="true"]',
    ) as HTMLElement
    expect(restoredInner.style.fontSize).toBe('0.9em')
    expect(restoredInner.style.transform).toBe('scaleX(0.84)')
    expect(restoredInner.style.letterSpacing).toBe('-0.01em')

    // 長体・字間を個別変更 -> 即時プレビュー＆印刷へ反映
    fireEvent.change(scaleSlider, { target: { value: '90' } })
    fireEvent.change(lsSlider, { target: { value: '-0.03' } })
    expect(toggleBtn.querySelector('[title="標準値から微調整中"]')).not.toBeNull()
    const tunedPreviewInner = previewRoot.querySelector(
      '[data-offering-category="sp-4char"] [data-offering-long-label-inner="true"]',
    ) as HTMLElement
    const tunedPrintInner = printRoot.querySelector(
      '[data-page="page3"] [data-offering-category="sp-4char"] [data-offering-long-label-inner="true"]',
    ) as HTMLElement
    expect(tunedPreviewInner.style.transform).toBe('scaleX(0.9)')
    expect(tunedPreviewInner.style.letterSpacing).toBe('-0.03em')
    expect(tunedPrintInner.style.transform).toBe('scaleX(0.9)')
    expect(tunedPrintInner.style.letterSpacing).toBe('-0.03em')

    // 5文字側には影響しない
    const xmasInner = previewRoot.querySelector(
      '[data-offering-category="sp-xmas"] [data-offering-long-label-inner="true"]',
    ) as HTMLElement
    expect(xmasInner.style.transform).toBe('scaleX(0.68)')

    // リセットで4文字既定値へ復帰しインジケータが消える
    fireEvent.click(within(panel).getByRole('button', { name: 'リセット' }))
    expect(toggleBtn.querySelector('[title="標準値から微調整中"]')).toBeNull()
    const resetInner = previewRoot.querySelector(
      '[data-offering-category="sp-4char"] [data-offering-long-label-inner="true"]',
    ) as HTMLElement
    expect(resetInner.style.transform).toBe('scaleX(0.84)')
    expect(resetInner.style.letterSpacing).toBe('-0.01em')
  })

  it('Page3Editor の「献金報告の長めラベル調整」でデフォルト保存とリセットが正しく連動する', () => {
    localStorage.clear()
    try {
      function Harness() {
        const [customDefaults, setCustomDefaults] = useState(() =>
          loadCustomDefaults(),
        )
        const [doc, setDoc] = useState(() => createSamplePreset(customDefaults))
        const handleSaveOfferingDefault = (style: LongLabelStyle) => {
          setCustomDefaults((prev) => {
            const next = { ...prev, offeringLongLabel: { ...style } }
            saveCustomDefaults(next)
            return next
          })
        }
        return (
          <Page3Editor
            doc={doc}
            customDefaults={customDefaults}
            onUpdateDoc={setDoc}
            onChangeDensity={(next) =>
              setDoc((prev) => ({
                ...prev,
                density: { ...prev.density, page3: next },
              }))
            }
            onSaveOfferingLongLabelDefault={handleSaveOfferingDefault}
            onJumpToPage2Notices={() => {}}
          />
        )
      }

      const { getByRole, getByTitle, getByText } = render(<Harness />)
      fireEvent.click(getByRole('button', { name: '献金報告' }))
      fireEvent.click(getByTitle('献金報告の間隔・長めラベル幅を微調整'))

      const panelTitle = getByText('献金報告の長めラベル調整（（クリスマス）等）')
      const panel = panelTitle.closest('div.rounded-md') as HTMLElement
      expect(panel).not.toBeNull()

      const widthSlider = within(panel).getByLabelText(
        /^横幅（水平倍率）/,
      ) as HTMLInputElement
      const lsSlider = within(panel).getByLabelText(/^字間/) as HTMLInputElement

      // 未保存時は工場出荷値（68% / -0.02em）から調整・リセットできる
      expect(widthSlider.value).toBe('68')
      expect(lsSlider.value).toBe('-0.02')

      fireEvent.change(widthSlider, { target: { value: '80' } })
      fireEvent.change(lsSlider, { target: { value: '-0.05' } })
      expect(widthSlider.value).toBe('80')
      expect(lsSlider.value).toBe('-0.05')

      fireEvent.click(within(panel).getByRole('button', { name: 'リセット' }))
      expect(widthSlider.value).toBe('68')
      expect(lsSlider.value).toBe('-0.02')

      // デフォルト保存後は localStorage に保存され、新規作成・リセットの基準になる
      fireEvent.change(widthSlider, { target: { value: '74' } })
      fireEvent.change(lsSlider, { target: { value: '-0.03' } })
      fireEvent.click(
        within(panel).getByRole('button', { name: 'デフォルト保存' }),
      )

      const saved = loadCustomDefaults()
      expect(saved.offeringLongLabel).toEqual({
        scaleX: 74,
        letterSpacingEm: -0.03,
      })
      expect(within(panel).getByText('基準設定済')).toBeTruthy()

      const nextDoc = createSamplePreset(saved)
      expect(nextDoc.page3.offeringLongLabelScaleX).toBe(74)
      expect(nextDoc.page3.offeringLongLabelLetterSpacingEm).toBe(-0.03)

      fireEvent.change(widthSlider, { target: { value: '90' } })
      expect(widthSlider.value).toBe('90')
      fireEvent.click(within(panel).getByRole('button', { name: 'リセット' }))
      expect(widthSlider.value).toBe('74')
      expect(lsSlider.value).toBe('-0.03')
    } finally {
      cleanup()
      localStorage.clear()
    }
  })

  it('Page3Editor のスライダー変更がブロック型（クリスマス）とインライン型のプレビュー・PrintSheets・デフォルト保存へ即時反映される', () => {
    localStorage.clear()
    try {
      function LiveHarness() {
        const [customDefaults, setCustomDefaults] = useState(() =>
          loadCustomDefaults(),
        )
        const [doc, setDoc] = useState(() => {
          const base = createSamplePreset(customDefaults)
          return {
            ...base,
            page3: {
              ...base.page3,
              offerings: {
                ...base.page3.offerings,
                specialOfferings: [
                  ...base.page3.offerings.specialOfferings,
                  {
                    id: 'sp-easter',
                    label: 'イースター',
                    names: '清水誠',
                    cumulative: '',
                  },
                ],
              },
            },
          }
        })
        const handleSaveOfferingDefault = (style: LongLabelStyle) => {
          setCustomDefaults((prev) => {
            const next = { ...prev, offeringLongLabel: { ...style } }
            saveCustomDefaults(next)
            return next
          })
        }
        return (
          <div>
            <div data-testid="editor-root">
              <Page3Editor
                doc={doc}
                customDefaults={customDefaults}
                onUpdateDoc={setDoc}
                onChangeDensity={(next) =>
                  setDoc((prev) => ({
                    ...prev,
                    density: { ...prev.density, page3: next },
                  }))
                }
                onSaveOfferingLongLabelDefault={handleSaveOfferingDefault}
                onJumpToPage2Notices={() => {}}
              />
            </div>
            <div data-testid="preview-root">
              <Page3Preview doc={doc} />
            </div>
            <div data-testid="print-root">
              <PrintSheets doc={doc} />
            </div>
          </div>
        )
      }

      const { getByTestId } = render(<LiveHarness />)
      const editorRoot = getByTestId('editor-root')
      const previewRoot = getByTestId('preview-root')
      const printRoot = getByTestId('print-root')

      const assertLabelStyles = (
        root: HTMLElement,
        categoryKey: string,
        expectedLayout: 'block' | 'inline',
        innerText: string,
        scaleX: number,
        letterSpacingEm: number,
      ) => {
        const row = root.querySelector(
          `[data-offering-category="${categoryKey}"]`,
        ) as HTMLElement
        expect(row).not.toBeNull()
        expect(row.getAttribute('data-offering-layout')).toBe(expectedLayout)
        const inner = row.querySelector(
          '[data-offering-long-label-inner="true"]',
        ) as HTMLElement
        expect(inner).not.toBeNull()
        expect(inner.textContent).toBe(innerText)
        expect(inner.style.display).toBe('inline-block')
        expect(inner.style.transform).toBe(`scaleX(${scaleX / 100})`)
        expect(inner.style.transformOrigin).toBe('left center')
        expect(inner.style.letterSpacing).toBe(`${letterSpacingEm}em`)
        const wrapper = inner.parentElement as HTMLElement
        expect(wrapper.style.display).toBe('inline-block')
        expect(wrapper.style.width).toBe(
          `${calcScaledOfferingInnerWidthEm(innerText, scaleX, letterSpacingEm)}em`,
        )
      }

      // 初期状態（68% / -0.02em）: クリスマス・イースターの両方に2列インラインで適用
      assertLabelStyles(previewRoot, 'sp-1', 'inline', 'クリスマス', 68, -0.02)
      assertLabelStyles(previewRoot, 'sp-easter', 'inline', 'イースター', 68, -0.02)
      const printPage3Initial = printRoot.querySelector(
        '[data-page="page3"]',
      ) as HTMLElement
      assertLabelStyles(printPage3Initial, 'sp-1', 'inline', 'クリスマス', 68, -0.02)

      // 献金報告の微調整パネルを開き、横幅 82%・字間 -0.03em へ変更
      fireEvent.click(within(editorRoot).getByRole('button', { name: '献金報告' }))
      fireEvent.click(
        within(editorRoot).getByTitle('献金報告の間隔・長めラベル幅を微調整'),
      )
      const panelTitle = within(editorRoot).getByText(
        '献金報告の長めラベル調整（（クリスマス）等）',
      )
      const panel = panelTitle.closest('div.rounded-md') as HTMLElement
      const widthSlider = within(panel).getByLabelText(
        /^横幅（水平倍率）/,
      ) as HTMLInputElement
      const lsSlider = within(panel).getByLabelText(/^字間/) as HTMLInputElement

      fireEvent.change(widthSlider, { target: { value: '82' } })
      fireEvent.change(lsSlider, { target: { value: '-0.03' } })

      // 再マウントなしでプレビュー・印刷用Page3の両方に即時反映される
      assertLabelStyles(previewRoot, 'sp-1', 'inline', 'クリスマス', 82, -0.03)
      assertLabelStyles(previewRoot, 'sp-easter', 'inline', 'イースター', 82, -0.03)
      assertLabelStyles(printPage3Initial, 'sp-1', 'inline', 'クリスマス', 82, -0.03)
      assertLabelStyles(
        printPage3Initial,
        'sp-easter',
        'inline',
        'イースター',
        82,
        -0.03,
      )

      // 2面移動時も PrintSheets の2面へ同じスタイルが反映される
      const offeringsPageGroup = within(editorRoot).getByRole('group', {
        name: '献金報告の出力ページ',
      })
      fireEvent.click(
        within(offeringsPageGroup).getByRole('button', { name: '2面' }),
      )
      const printPage2 = printRoot.querySelector(
        '[data-page="page2"]',
      ) as HTMLElement
      assertLabelStyles(printPage2, 'sp-1', 'inline', 'クリスマス', 82, -0.03)

      // デフォルト保存で localStorage・新規作成ドキュメントへ引き継がれる
      fireEvent.click(
        within(panel).getByRole('button', { name: 'デフォルト保存' }),
      )
      const saved = loadCustomDefaults()
      expect(saved.offeringLongLabel).toEqual({
        scaleX: 82,
        letterSpacingEm: -0.03,
      })
      const nextDoc = createSamplePreset(saved)
      expect(nextDoc.page3.offeringLongLabelScaleX).toBe(82)
      expect(nextDoc.page3.offeringLongLabelLetterSpacingEm).toBe(-0.03)
    } finally {
      cleanup()
      localStorage.clear()
    }
  })
})
