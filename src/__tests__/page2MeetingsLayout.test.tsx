import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { Page2Preview } from '../components/preview/Page2Preview'
import { PrintSheets } from '../components/preview/PrintSheets'
import { createFactorySamplePreset } from '../data/samplePreset'

afterEach(() => {
  cleanup()
})

describe('Page2Preview 集会予定の「・」記号と列幅統一', () => {
  it('【今週の集会と予定】【次週以降の主な集会】の新規日付行に「・」が付き、「〃」行・空日付行には付かない（印刷出力含む）', () => {
    const doc = createFactorySamplePreset()
    doc.page2.thisWeekMeetings = [
      {
        id: 'tw-sun',
        dateText: '12月20日(日)',
        sameAsAbove: false,
        title: '主日礼拝',
        time: '10：30',
      },
      {
        id: 'tw-same',
        dateText: '12月20日(日)',
        sameAsAbove: true,
        title: '聖歌隊練習',
        time: '礼拝後',
      },
      {
        id: 'tw-literal-same',
        dateText: '〃',
        sameAsAbove: false,
        title: '定例役員会',
        time: '〃',
      },
      {
        id: 'tw-blank',
        dateText: '',
        sameAsAbove: false,
        title: '臨時打合せ',
        time: '14：00',
      },
      {
        id: 'tw-thu',
        dateText: '12月24日(木)',
        sameAsAbove: false,
        title: 'クリスマスイブ燭火礼拝',
        time: '19：00',
      },
    ]
    doc.page2.nextWeekMeetings = [
      {
        id: 'nw-sun',
        dateText: '12月27日(日)',
        sameAsAbove: false,
        title: '主日礼拝',
        time: '10：30',
      },
      {
        id: 'nw-same',
        dateText: '12月27日(日)',
        sameAsAbove: true,
        title: '年末大掃除',
        time: '礼拝後',
      },
      {
        id: 'nw-newyear',
        dateText: '1月1日(金)',
        sameAsAbove: false,
        title: '元旦礼拝',
        time: '10：30',
      },
      {
        id: 'nw-blank',
        dateText: '',
        sameAsAbove: false,
        title: '備考行',
        time: '',
      },
    ]

    const { container } = render(<Page2Preview doc={doc} />)

    const thisWeekSection = container.querySelector(
      '[data-section-id="p2-this-week"]',
    ) as HTMLElement | null
    const nextWeekSection = container.querySelector(
      '[data-section-id="p2-next-week"]',
    ) as HTMLElement | null
    expect(thisWeekSection).not.toBeNull()
    expect(nextWeekSection).not.toBeNull()
    if (!thisWeekSection || !nextWeekSection) return

    const thisWeekRows = Array.from(
      thisWeekSection.querySelectorAll(
        '.grid.grid-cols-\\[7\\.6em_1fr_8\\.5em\\]',
      ),
    ) as HTMLElement[]
    expect(thisWeekRows).toHaveLength(5)

    // 新規日付行
    expect(
      thisWeekRows[0].children[0].textContent?.replace(/\s+/g, ' ').trim(),
    ).toBe('・12月20日(日)')
    const firstDot = thisWeekRows[0].children[0].querySelector(
      'span[aria-hidden="true"]',
    )
    expect(firstDot?.textContent).toBe('・')
    expect(firstDot?.className).toContain('ml-[-0.25em]')
    expect(firstDot?.className).toContain('mr-[-0.42em]')

    // sameAsAbove: true 行
    expect(
      thisWeekRows[1].children[0].textContent?.replace(/\s+/g, ' ').trim(),
    ).toBe('〃')
    const sameSpan = thisWeekRows[1].children[0].querySelector('span')
    expect(sameSpan?.className).not.toContain('pl-[0.75em]')
    expect(sameSpan?.className).toContain('text-center')

    // literal '〃' 行（sameAsAbove: false）
    expect(
      thisWeekRows[2].children[0].textContent?.replace(/\s+/g, ' ').trim(),
    ).toBe('〃')
    expect(thisWeekRows[2].children[0].textContent).not.toContain('・')
    const literalSameSpan = thisWeekRows[2].children[0].querySelector('span')
    expect(literalSameSpan?.className).not.toContain('pl-[0.75em]')
    expect(literalSameSpan?.className).toContain('text-center')

    // 空日付行
    expect(
      thisWeekRows[3].children[0].textContent?.replace(/\s+/g, ' ').trim(),
    ).toBe('')

    // 木曜新規日付行
    expect(
      thisWeekRows[4].children[0].textContent?.replace(/\s+/g, ' ').trim(),
    ).toBe('・12月24日(木)')

    // 次週以降の主な集会
    const nextWeekRows = Array.from(
      nextWeekSection.querySelectorAll(
        '.grid.grid-cols-\\[7\\.6em_1fr_8\\.5em\\]',
      ),
    ) as HTMLElement[]
    expect(nextWeekRows).toHaveLength(4)

    expect(
      nextWeekRows[0].children[0].textContent?.replace(/\s+/g, ' ').trim(),
    ).toBe('・12月27日(日)')
    expect(
      nextWeekRows[1].children[0].textContent?.replace(/\s+/g, ' ').trim(),
    ).toBe('〃')
    const nwSameSpan = nextWeekRows[1].children[0].querySelector('span')
    expect(nwSameSpan?.className).not.toContain('pl-[0.75em]')
    expect(nwSameSpan?.className).toContain('text-center')

    // 1桁月・日はフィギュアスペース(\u2007)が挿入され、先頭に「・」が付く
    expect(nextWeekRows[2].children[0].textContent?.trim()).toBe(
      '・\u20071月\u20071日(金)',
    )
    const nwNewYearDot = nextWeekRows[2].children[0].querySelector(
      'span[aria-hidden="true"]',
    )
    expect(nwNewYearDot?.textContent).toBe('・')

    // 空日付行
    expect(
      nextWeekRows[3].children[0].textContent?.replace(/\s+/g, ' ').trim(),
    ).toBe('')

    // PrintSheets の 2面確認
    const printView = render(<PrintSheets doc={doc} />)
    const printPage2 = printView.container.querySelector(
      '[data-page="page2"]',
    ) as HTMLElement | null
    expect(printPage2).not.toBeNull()
    expect(
      printPage2
        ?.querySelector('[data-section-id="p2-this-week"]')
        ?.textContent?.replace(/\s+/g, ' '),
    ).toContain('・12月20日(日)')
    expect(
      printPage2
        ?.querySelector('[data-section-id="p2-next-week"]')
        ?.textContent,
    ).toContain('・\u20071月\u20071日(金)')
  })

  it('日付の先頭余白をトリムし、2桁日付では余分な空白なし・1桁日付ではフィギュアスペース(\\u2007)を維持する', () => {
    const doc = createFactorySamplePreset()
    doc.page2.thisWeekMeetings = [
      {
        id: 'tw-leading-2digit',
        dateText: ' 12月20日(日)',
        sameAsAbove: false,
        title: '主日礼拝',
        time: '10：30',
      },
      {
        id: 'tw-leading-1digit',
        dateText: ' 1月1日(金)',
        sameAsAbove: false,
        title: '元旦礼拝',
        time: '10：30',
      },
    ]
    doc.page2.nextWeekMeetings = []

    const { container } = render(<Page2Preview doc={doc} />)
    const thisWeekSection = container.querySelector(
      '[data-section-id="p2-this-week"]',
    ) as HTMLElement | null
    expect(thisWeekSection).not.toBeNull()
    if (!thisWeekSection) return

    const rows = Array.from(
      thisWeekSection.querySelectorAll(
        '.grid.grid-cols-\\[7\\.6em_1fr_8\\.5em\\]',
      ),
    ) as HTMLElement[]
    expect(rows).toHaveLength(2)

    expect(rows[0].children[0].textContent).toBe('・12月20日(日)')
    expect(rows[1].children[0].textContent).toBe('・\u20071月\u20071日(金)')
  })
})
