import { useState } from 'react'
import { cleanup, fireEvent, render, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { Page1Editor } from '../components/editor/Page1Editor'
import { Page1Preview } from '../components/preview/Page1Preview'
import { Page2Preview } from '../components/preview/Page2Preview'
import { Page3Preview } from '../components/preview/Page3Preview'
import { Page4Preview } from '../components/preview/Page4Preview'
import { PrintSheets } from '../components/preview/PrintSheets'
import { createFactorySamplePreset } from '../data/samplePreset'
import {
  BASE_FONT_SIZE_PT,
  computeAutoFit,
  DEFAULT_DENSITY_BY_PAGE,
  measurePageElements,
} from '../utils/autoFit'
import { carryOverToNextWeek } from '../utils/carryOver'
import {
  BULLETIN_FONT_BOLD_STACK,
  BULLETIN_FONT_REGULAR_STACK,
  getFontOption,
} from '../utils/fonts'
import { mergeWithPreset } from '../utils/storage'
import {
  formatFullwidthJapaneseDate,
  formatIssueNumber,
  formatWorshipNumerals,
  parseIssueNumber,
} from '../utils/textSanitize'

describe('UD デジタル 教科書体 N-R / N-B 構成とプレビュー・印刷タイポグラフィ', () => {
  afterEach(() => {
    cleanup()
  })
  it('標準フォント設定が UD デジタル 教科書体 N-R / N-B（日本語・英語・PostScript名）を最優先とし、Klee One を含まない', () => {
    const def = getFontOption('ud-kyokasho')
    expect(def.useSeparateBoldFace).toBe(true)
    expect(def.cssFamily).toBe(BULLETIN_FONT_REGULAR_STACK)
    expect(def.cssBoldFamily).toBe(BULLETIN_FONT_BOLD_STACK)

    expect(def.cssFamily.trimStart()).toMatch(
      /^['"]?UD デジタル 教科書体 N-R['"]?/,
    )
    expect(def.cssFamily).toContain("'UD Digi Kyokasho N-R'")
    expect(def.cssFamily).toContain("'UDDigiKyokashoN-R'")
    expect(def.cssFamily).toContain("'YuKyokasho'")
    expect(def.cssFamily).not.toContain('Klee One')

    expect(def.cssBoldFamily.trimStart()).toMatch(
      /^['"]?UD デジタル 教科書体 N-B['"]?/,
    )
    expect(def.cssBoldFamily).toContain("'UD Digi Kyokasho N-B'")
    expect(def.cssBoldFamily).toContain("'UDDigiKyokashoN-B'")
    expect(def.cssBoldFamily).toContain("'UD デジタル 教科書体 N-R'")
    expect(def.cssBoldFamily).not.toContain('Klee One')
  })

  it('1〜4面プレビューの主要タイトル・チャプター見出しに bulletin-bold と font-bold が適用され、週報タイトルは筆文字を維持する', () => {
    const doc = createFactorySamplePreset()
    doc.churchHeader.denomination = '日本基督教団'
    doc.churchHeader.churchName = '架空テスト教会'
    doc.page3.anniversaries.birth = [
      { id: 'b-1', day: '6日', names: '架空 太郎' },
    ]
    doc.page4.nextWeek.serviceTitle = '次週主日礼拝'

    const p1 = render(<Page1Preview doc={doc} />)
    const denomEl = p1.getByText('日本基督教団')
    const churchEl = p1.getByText('架空テスト教会')
    const orderTitleEl = p1.getByText('礼拝式順')
    const bulletinTitleEl = p1.container.querySelector(
      '.bulletin-title-gyosho',
    ) as HTMLElement | null

    expect(denomEl.className).toContain('bulletin-bold')
    expect(denomEl.className).toContain('font-bold')
    expect(churchEl.className).toContain('bulletin-bold')
    expect(churchEl.className).toContain('font-bold')
    expect(orderTitleEl.className).toContain('bulletin-bold')
    expect(orderTitleEl.className).toContain('font-bold')
    expect(bulletinTitleEl).not.toBeNull()
    expect(bulletinTitleEl?.textContent).toBe('週　　報')
    expect(bulletinTitleEl?.className).toContain('bulletin-title-gyosho')
    expect(bulletinTitleEl?.className).toContain('text-[2.65em]')
    expect(bulletinTitleEl?.className).not.toContain('bulletin-bold')

    const p2 = render(<Page2Preview doc={doc} />)
    for (const heading of [
      '【今週の集会と予定】',
      '【次週以降の主な集会】',
      '【お 知 ら せ】',
    ]) {
      const el = p2.getByText(heading)
      expect(el.className).toContain('bulletin-bold')
      expect(el.className).toContain('font-bold')
    }

    const p3 = render(<Page3Preview doc={doc} />)
    for (const heading of [
      '【今週の記念日】',
      '【献 金 報 告】',
      '【集 会 報 告】',
    ]) {
      const el = p3.getByText(heading)
      expect(el.className).toContain('bulletin-bold')
      expect(el.className).toContain('font-bold')
    }

    const p4 = render(<Page4Preview doc={doc} />)
    const nextWeekHeading = p4.getByText(/<\s*次週/)
    const nextWeekHeaderRow = nextWeekHeading.closest('.bulletin-bold')
    expect(nextWeekHeaderRow).not.toBeNull()
    expect(nextWeekHeaderRow?.className).toContain('font-bold')

    for (const heading of [
      '≪説教メモ≫',
      '【礼拝のために】',
      '【信仰生活のために】',
    ]) {
      const el = p4.getByText(heading)
      expect(el.className).toContain('bulletin-bold')
      expect(el.className).toContain('font-bold')
    }

    const regularMeetingsLabel = p4.getByText('定例').closest('.bulletin-bold')
    expect(regularMeetingsLabel).not.toBeNull()
    expect(regularMeetingsLabel?.className).toContain('font-bold')
  })

  it('PrintSheets の印刷コンテナおよび全4面の A5 ページ枠が --bulletin-font-regular / --bulletin-font-bold を設定し、見出しに bulletin-bold を適用している', () => {
    const doc = createFactorySamplePreset()
    doc.churchHeader.denomination = '日本基督教団'
    doc.churchHeader.churchName = '架空テスト教会'

    const { container } = render(<PrintSheets doc={doc} />)

    const printOnly = container.querySelector('.print-only') as HTMLElement | null
    expect(printOnly).not.toBeNull()
    expect(printOnly?.style.fontFamily.trimStart()).toMatch(
      /^['"]?UD デジタル 教科書体 N-R['"]?/,
    )
    expect(
      printOnly?.style.getPropertyValue('--bulletin-font-regular').trimStart(),
    ).toMatch(/^['"]?UD デジタル 教科書体 N-R['"]?/)
    expect(
      printOnly?.style.getPropertyValue('--bulletin-font-bold').trimStart(),
    ).toMatch(/^['"]?UD デジタル 教科書体 N-B['"]?/)

    const sheets = container.querySelectorAll('.print-sheet')
    expect(sheets).toHaveLength(2)

    const a5Pages = container.querySelectorAll('.a5-page')
    expect(a5Pages).toHaveLength(4)
    for (const page of a5Pages) {
      const el = page as HTMLElement
      expect(
        el.style.getPropertyValue('--bulletin-font-regular').trimStart(),
      ).toMatch(/^['"]?UD デジタル 教科書体 N-R['"]?/)
      expect(
        el.style.getPropertyValue('--bulletin-font-bold').trimStart(),
      ).toMatch(/^['"]?UD デジタル 教科書体 N-B['"]?/)
      expect(el.querySelectorAll('.bulletin-bold').length).toBeGreaterThan(0)
    }
  })

  it('index.css が --bulletin-font-regular / --bulletin-font-bold と @media print・筆文字設定を正しく定義している', async () => {
    const fsPromises = (await import(/* @vite-ignore */ `node:${'fs/promises'}`)) as {
      readFile: (path: string, encoding: 'utf8') => Promise<string>
    }
    const indexCss = await fsPromises.readFile('src/index.css', 'utf8')
    expect(indexCss).toContain(
      `--bulletin-font-regular: ${BULLETIN_FONT_REGULAR_STACK};`,
    )
    expect(indexCss).toContain(
      `--bulletin-font-bold: ${BULLETIN_FONT_BOLD_STACK};`,
    )
    expect(indexCss).toContain('var(--bulletin-font-regular,')
    expect(indexCss).toContain('var(--bulletin-font-bold,')
    expect(indexCss).toContain('@media print')
    expect(indexCss).toContain('.print-only .a5-page .bulletin-bold')
    expect(indexCss).toContain('.bulletin-title-gyosho')
    expect(indexCss).toContain('"HGP行書体"')
    expect(indexCss).toContain('font-weight: 400;')
    expect(indexCss).toContain('font-weight: 400 !important;')
    expect(indexCss).toContain('font-synthesis: none;')
    expect(indexCss).not.toContain('-webkit-text-stroke')
    expect(indexCss).toContain('.bulletin-order-heading-row')
    expect(indexCss).toContain(
      'padding-top: calc(1em * var(--block-lh-orderOfWorship, var(--page-line-height, 1.32)) * 0.92);',
    )
  })

  it('1面右上の主日日付が全角数字で整形・描画される（画面・印刷双方）', () => {
    expect(formatFullwidthJapaneseDate('2026-12-13')).toBe(
      '２０２６年１２月１３日',
    )
    expect(formatFullwidthJapaneseDate('2026-04-05')).toBe(
      '２０２６年４月５日',
    )

    const doc = createFactorySamplePreset()
    doc.date = '2026-12-13'

    const p1 = render(<Page1Preview doc={doc} />)
    expect(
      within(p1.container).getByText('２０２６年１２月１３日'),
    ).toBeTruthy()

    const printView = render(<PrintSheets doc={doc} />)
    expect(
      within(printView.container).getByText('２０２６年１２月１３日'),
    ).toBeTruthy()
    expect(
      printView.container.querySelector('.bulletin-title-gyosho')?.textContent,
    ).toBe('週　　報')
  })

  it('1面の週報番号（No.）が画面プレビュー・印刷出力で全角数字に変換され、半角・全角入力と繰越加算も正しく動作する', () => {
    expect(formatIssueNumber(38)).toBe('３８')
    expect(formatIssueNumber(1)).toBe('１')
    expect(formatIssueNumber('３８')).toBe('３８')

    expect(parseIssueNumber('38')).toBe(38)
    expect(parseIssueNumber('３８')).toBe(38)
    expect(parseIssueNumber(38)).toBe(38)

    const doc = createFactorySamplePreset()
    doc.issueNumber = 38

    const p1 = render(<Page1Preview doc={doc} />)
    expect(within(p1.container).getByText('No.３８')).toBeTruthy()
    expect(within(p1.container).queryByText('No.38')).toBeNull()

    const printView = render(<PrintSheets doc={doc} />)
    const printPage1 = printView.container.querySelector(
      '[data-page="page1"]',
    ) as HTMLElement
    expect(within(printPage1).getByText('No.３８')).toBeTruthy()

    const singleDigitDoc = createFactorySamplePreset()
    singleDigitDoc.issueNumber = 1
    const singlePreview = render(<Page1Preview doc={singleDigitDoc} />)
    expect(within(singlePreview.container).getByText('No.１')).toBeTruthy()

    function IssueHarness() {
      const [state, setState] = useState(() => createFactorySamplePreset())
      return (
        <div>
          <div data-testid="issue-editor">
            <Page1Editor
              doc={state}
              onUpdateDoc={setState}
              onChangeDensity={() => {}}
            />
          </div>
          <div data-testid="issue-num-value">{state.issueNumber}</div>
          <div data-testid="issue-preview">
            <Page1Preview doc={state} />
          </div>
          <div data-testid="issue-print">
            <PrintSheets doc={state} />
          </div>
        </div>
      )
    }

    const harness = render(<IssueHarness />)
    const issueEditor = within(harness.getByTestId('issue-editor'))
    fireEvent.click(issueEditor.getByRole('button', { name: '号数・日付・礼拝名' }))
    const issueInput = issueEditor.getByLabelText(
      '週報 No.',
    ) as HTMLInputElement

    fireEvent.change(issueInput, { target: { value: '38' } })
    expect(harness.getByTestId('issue-num-value').textContent).toBe('38')
    expect(
      within(harness.getByTestId('issue-preview')).getByText('No.３８'),
    ).toBeTruthy()
    expect(
      within(
        harness
          .getByTestId('issue-print')
          .querySelector('[data-page="page1"]') as HTMLElement,
      ).getByText('No.３８'),
    ).toBeTruthy()

    fireEvent.change(issueInput, { target: { value: '４５' } })
    expect(harness.getByTestId('issue-num-value').textContent).toBe('45')
    expect(
      within(harness.getByTestId('issue-preview')).getByText('No.４５'),
    ).toBeTruthy()

    const carried = carryOverToNextWeek(doc)
    expect(carried.issueNumber).toBe(39)
    const carriedPreview = render(<Page1Preview doc={carried} />)
    expect(within(carriedPreview.container).getByText('No.３９')).toBeTruthy()

    expect(mergeWithPreset({ issueNumber: 38 }).issueNumber).toBe(38)
    expect(
      mergeWithPreset({
        issueNumber: '３８' as unknown as number,
      }).issueNumber,
    ).toBe(38)
  })

  it('礼拝式順の半角英字・数字が全角化され、ページ番号の数字のみ半角を維持する', () => {
    expect(formatWorshipNumerals('讃93-5-A')).toBe('讃９３-５-Ａ')
    expect(formatWorshipNumerals('讃９３-4-A')).toBe('讃９３-４-Ａ')
    expect(formatWorshipNumerals('イザヤ書55：1〜11（旧約p.1474）')).toBe(
      'イザヤ書５５：１〜１１（旧約ｐ.1474）',
    )
    expect(formatWorshipNumerals('19：8〜11（讃美歌後部 p.21）')).toBe(
      '１９：８〜１１（讃美歌後部 ｐ.21）',
    )
    // Idempotency
    expect(
      formatWorshipNumerals(formatWorshipNumerals('讃93-5-A（旧約p.1474）')),
    ).toBe('讃９３-５-Ａ（旧約ｐ.1474）')

    const doc = createFactorySamplePreset()
    doc.page1.lordsPrayer = '讃93-5-A'
    doc.page1.apostlesCreed = '讃９３-4-A'
    doc.page1.scripture = 'ゼファニヤ3：14〜18（旧約p.1474）'
    doc.page1.scripturePage = ''

    const p1 = render(<Page1Preview doc={doc} />)
    expect(within(p1.container).getByText('讃９３-５-Ａ')).toBeTruthy()
    expect(within(p1.container).getByText('讃９３-４-Ａ')).toBeTruthy()
    expect(
      within(p1.container).getByText(
        'ゼファニヤ３：１４〜１８（旧約ｐ.1474）',
      ),
    ).toBeTruthy()

    const printView = render(<PrintSheets doc={doc} />)
    const printPage1 = printView.container.querySelector(
      '[data-page="page1"]',
    ) as HTMLElement
    expect(within(printPage1).getByText('讃９３-５-Ａ')).toBeTruthy()
    expect(within(printPage1).getByText('讃９３-４-Ａ')).toBeTruthy()
    expect(
      within(printPage1).getByText(
        'ゼファニヤ３：１４〜１８（旧約ｐ.1474）',
      ),
    ).toBeTruthy()
  })

  it('1面「礼拝式順」見出し行に上部余白クラスが適用され、Auto-Fit が scrollHeight を含めて収まり調整を行う', () => {
    const doc = createFactorySamplePreset()
    const p1 = render(<Page1Preview doc={doc} />)
    const orderHeadingRow = p1
      .getByText('礼拝式順')
      .closest('.bulletin-order-heading-row')
    expect(orderHeadingRow).not.toBeNull()

    const pageEl = document.createElement('div')
    const boxEl = document.createElement('div')
    const flowEl = document.createElement('div')

    Object.defineProperty(boxEl, 'clientHeight', {
      configurable: true,
      value: 740,
    })
    Object.defineProperty(flowEl, 'offsetHeight', {
      configurable: true,
      get: () => 730,
    })
    Object.defineProperty(flowEl, 'scrollHeight', {
      configurable: true,
      get: () => {
        const fontPt = parseFloat(
          pageEl.style.getPropertyValue('--block-font-orderOfWorship') || '11',
        )
        const lh = parseFloat(
          pageEl.style.getPropertyValue('--block-lh-orderOfWorship') || '1.32',
        )
        const secPt = parseFloat(
          pageEl.style.getPropertyValue('--block-sgap-orderOfWorship') || '5',
        )
        // Simulate Page 1 overflowing at default 11pt/1.32/5pt due to added top padding,
        // and shrinking under 738px once density tightens.
        return Math.round(fontPt * 44 + lh * 155 + secPt * 14)
      },
    })

    const initialMeas = measurePageElements(boxEl, flowEl)
    expect(initialMeas.usedHeight).toBe(Math.round(11 * 44 + 1.32 * 155 + 5 * 14))
    expect(initialMeas.isOverflowing).toBe(true)

    const result = computeAutoFit(
      'page1',
      pageEl,
      boxEl,
      flowEl,
      DEFAULT_DENSITY_BY_PAGE.page1,
    )
    expect(result.status).toBe('fitted')
    expect(result.measurement.isOverflowing).toBe(false)
    expect(result.measurement.usedHeight).toBeLessThanOrEqual(738)
  })

  it('A5外周余白拡大(10mm 11mm)後も基準フォント11pt/4面案内0.94emを維持し、190mm内寸でAuto-Fitが100%以内に収まる', async () => {
    const fsPromises = (await import(/* @vite-ignore */ `node:${'fs/promises'}`)) as {
      readFile: (path: string, encoding: 'utf8') => Promise<string>
    }
    const indexCss = await fsPromises.readFile('src/index.css', 'utf8')
    expect(indexCss).toContain('padding: 10mm 11mm;')
    expect(indexCss).toContain('font-size: var(--page-font-size, 11pt);')

    expect(BASE_FONT_SIZE_PT).toBe(11)
    for (const pk of ['page1', 'page2', 'page3', 'page4'] as const) {
      expect(DEFAULT_DENSITY_BY_PAGE[pk].fontSizePt).toBe(11)
    }

    const doc = createFactorySamplePreset()
    const p4 = render(<Page4Preview doc={doc} />)
    const guideBlock = p4.getByText('【礼拝のために】').closest('.text-\\[0\\.94em\\]')
    expect(guideBlock).not.toBeNull()

    const innerHeightPx = Math.round((190 * 96) / 25.4) // 718px (210mm - 2 * 10mm)

    for (const [pageKey, primaryBlock] of [
      ['page1', 'orderOfWorship'],
      ['page4', 'nextWeek'],
    ] as const) {
      const pageEl = document.createElement('div')
      const boxEl = document.createElement('div')
      const flowEl = document.createElement('div')

      Object.defineProperty(boxEl, 'clientHeight', {
        configurable: true,
        value: innerHeightPx,
      })
      Object.defineProperty(flowEl, 'offsetHeight', {
        configurable: true,
        get: () => 0,
      })
      Object.defineProperty(flowEl, 'scrollHeight', {
        configurable: true,
        get: () => {
          const lh = parseFloat(
            pageEl.style.getPropertyValue(`--block-lh-${primaryBlock}`) || '1.32',
          )
          const pGap = parseFloat(
            pageEl.style.getPropertyValue(`--block-pgap-${primaryBlock}`) || '2',
          )
          const secPt = parseFloat(
            pageEl.style.getPropertyValue(`--block-sgap-${primaryBlock}`) || '5',
          )
          // Slightly over 718px at factory baseline (475 + 224 + 12 + 25 = 736px),
          // resolved purely by spacing/line-height compression without shrinking 11pt font.
          return Math.round(475 + (lh / 1.32) * 224 + pGap * 6 + secPt * 5)
        },
      })

      const res = computeAutoFit(
        pageKey,
        pageEl,
        boxEl,
        flowEl,
        DEFAULT_DENSITY_BY_PAGE[pageKey],
      )
      expect(res.status).toBe('fitted')
      expect(res.next.fontSizePt).toBe(11)
      expect(res.measurement.isOverflowing).toBe(false)
      expect(res.measurement.occupancy).toBeLessThanOrEqual(1)
    }
  })
})
