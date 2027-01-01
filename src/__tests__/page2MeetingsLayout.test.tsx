import { useState } from 'react'
import { cleanup, fireEvent, render, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { Page2Editor } from '../components/editor/Page2Editor'
import { Page2Preview } from '../components/preview/Page2Preview'
import { PrintSheets } from '../components/preview/PrintSheets'
import { createFactorySamplePreset } from '../data/samplePreset'
import type { BulletinDocument } from '../types/bulletin'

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
    expect(firstDot?.className).toContain('mr-[-0.2em]')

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

  it('プレビューと印刷出力で集会名タイトルのみに個別 letterSpacing を適用し、日付・時刻・他行には影響しない', () => {
    const doc = createFactorySamplePreset()
    doc.page2.thisWeekMeetings = [
      {
        id: 'tw-long',
        dateText: '12月26日(土)',
        sameAsAbove: false,
        title: 'クランツ・イルミネーション片付け',
        time: '10：00',
        letterSpacing: -0.04,
      },
      {
        id: 'tw-normal',
        dateText: '12月26日(土)',
        sameAsAbove: true,
        title: '聖歌隊練習',
        time: '13：00',
      },
    ]
    doc.page2.nextWeekMeetings = [
      {
        id: 'nw-long',
        dateText: '1月3日(日)',
        sameAsAbove: false,
        title: '新年特別礼拝・愛餐会',
        time: '10：30',
        letterSpacing: -0.06,
      },
    ]

    const preview = render(<Page2Preview doc={doc} />)
    const twRows = Array.from(
      preview.container.querySelectorAll(
        '[data-section-id="p2-this-week"] .grid.grid-cols-\\[7\\.6em_1fr_8\\.5em\\]',
      ),
    ) as HTMLElement[]
    expect(twRows).toHaveLength(2)

    expect((twRows[0].children[0] as HTMLElement).style.letterSpacing).toBe('')
    expect((twRows[0].children[1] as HTMLElement).style.letterSpacing).toBe(
      '-0.04em',
    )
    expect((twRows[0].children[1] as HTMLElement).style.whiteSpace).toBe('')
    expect((twRows[0].children[2] as HTMLElement).style.letterSpacing).toBe('')

    expect((twRows[1].children[1] as HTMLElement).style.letterSpacing).toBe('')

    const nwRows = Array.from(
      preview.container.querySelectorAll(
        '[data-section-id="p2-next-week"] .grid.grid-cols-\\[7\\.6em_1fr_8\\.5em\\]',
      ),
    ) as HTMLElement[]
    expect(nwRows).toHaveLength(1)
    expect((nwRows[0].children[1] as HTMLElement).style.letterSpacing).toBe(
      '-0.06em',
    )

    const printView = render(<PrintSheets doc={doc} />)
    const printPage2 = printView.container.querySelector(
      '[data-page="page2"]',
    ) as HTMLElement
    const printTwRows = Array.from(
      printPage2.querySelectorAll(
        '[data-section-id="p2-this-week"] .grid.grid-cols-\\[7\\.6em_1fr_8\\.5em\\]',
      ),
    ) as HTMLElement[]
    expect((printTwRows[0].children[1] as HTMLElement).style.letterSpacing).toBe(
      '-0.04em',
    )
    expect((printTwRows[1].children[1] as HTMLElement).style.letterSpacing).toBe(
      '',
    )
    const printNwRows = Array.from(
      printPage2.querySelectorAll(
        '[data-section-id="p2-next-week"] .grid.grid-cols-\\[7\\.6em_1fr_8\\.5em\\]',
      ),
    ) as HTMLElement[]
    expect((printNwRows[0].children[1] as HTMLElement).style.letterSpacing).toBe(
      '-0.06em',
    )
  })

  it('エディタで今週・次週の字間を個別に開閉・調整・リセットでき、次週反映時にも letterSpacing が保持される', () => {
    const initial = createFactorySamplePreset()
    initial.page2.thisWeekMeetings = [
      {
        id: 'tw-1',
        dateText: '12月26日(土)',
        sameAsAbove: false,
        title: 'クランツ・イルミネーション片付け',
        time: '10：00',
      },
      {
        id: 'tw-2',
        dateText: '12月26日(土)',
        sameAsAbove: true,
        title: '聖歌隊練習',
        time: '13：00',
      },
    ]
    initial.page2.nextWeekMeetings = [
      {
        id: 'nw-1',
        dateText: '1月3日(日)',
        sameAsAbove: false,
        title: '新年特別礼拝・愛餐会',
        time: '10：30',
      },
    ]

    function Harness() {
      const [doc, setDoc] = useState<BulletinDocument>(initial)
      return (
        <div>
          <Page2Editor
            doc={doc}
            onUpdateDoc={setDoc}
            onChangeDensity={(next) =>
              setDoc((prev) => ({
                ...prev,
                density: { ...prev.density, page2: next },
              }))
            }
          />
          <Page2Preview doc={doc} />
        </div>
      )
    }

    const view = render(<Harness />)
    // EditorMenuは初期状態で1項目ずつのため、「すべて表示」で今週・次週の両方を表示
    fireEvent.click(view.getByRole('button', { name: 'すべて表示' }))
    const twToggle = view.getByRole('button', {
      name: 'クランツ・イルミネーション片付けの字間を調整',
    })
    const nwToggle = view.getByRole('button', {
      name: '新年特別礼拝・愛餐会の字間を調整',
    })

    // 初期状態では折りたたみ・未変更
    expect(twToggle.getAttribute('aria-expanded')).toBe('false')
    expect(twToggle.getAttribute('data-modified')).toBe('false')

    // 2行同時に展開できる
    fireEvent.click(twToggle)
    fireEvent.click(nwToggle)
    expect(twToggle.getAttribute('aria-expanded')).toBe('true')
    expect(nwToggle.getAttribute('aria-expanded')).toBe('true')

    // 今週の対象行を -0.04em に調整
    const twSlider = view.getByRole('slider', {
      name: 'クランツ・イルミネーション片付けの字間',
    }) as HTMLInputElement
    fireEvent.change(twSlider, { target: { value: '-0.04' } })
    expect(view.getByText('-0.04em')).toBeTruthy()
    expect(twToggle.getAttribute('data-modified')).toBe('true')

    // プレビューで対象行タイトルのみ反映
    const getPreviewRows = (sectionId: string) =>
      Array.from(
        view.container.querySelectorAll(
          `[data-section-id="${sectionId}"] .grid.grid-cols-\\[7\\.6em_1fr_8\\.5em\\]`,
        ),
      ) as HTMLElement[]

    expect(
      (getPreviewRows('p2-this-week')[0].children[1] as HTMLElement).style
        .letterSpacing,
    ).toBe('-0.04em')
    expect(
      (getPreviewRows('p2-this-week')[1].children[1] as HTMLElement).style
        .letterSpacing,
    ).toBe('')

    // リセットで 0.00em に戻り、インラインスタイルが解除される
    const twSliderRow = twSlider.parentElement as HTMLElement
    fireEvent.click(
      within(twSliderRow).getByRole('button', { name: 'リセット' }),
    )
    expect(within(twSliderRow).getByText('0.00em')).toBeTruthy()
    expect(twToggle.getAttribute('data-modified')).toBe('false')
    expect(
      (getPreviewRows('p2-this-week')[0].children[1] as HTMLElement).style
        .letterSpacing,
    ).toBe('')

    // 次週の行を -0.05em に調整し、「末尾に追記」→「置き換えて反映」の両方で保持される
    const nwSlider = view.getByRole('slider', {
      name: '新年特別礼拝・愛餐会の字間',
    }) as HTMLInputElement
    fireEvent.change(nwSlider, { target: { value: '-0.05' } })
    expect(nwToggle.getAttribute('data-modified')).toBe('true')

    // 反映後に次週をクリアしない設定にして「末尾に追記」
    fireEvent.click(
      view.getByRole('button', { name: '次週の予定を今週へ反映' }),
    )
    fireEvent.click(
      view.getByLabelText('反映後に「次週以降の主な集会」をクリアする'),
    )
    fireEvent.click(view.getByRole('button', { name: '末尾に追記' }))

    const afterAppend = getPreviewRows('p2-this-week')
    expect(afterAppend).toHaveLength(3)
    expect((afterAppend[2].children[1] as HTMLElement).style.letterSpacing).toBe(
      '-0.05em',
    )

    // 続けて「置き換えて反映」でも letterSpacing が保持される
    fireEvent.click(
      view.getByRole('button', { name: '次週の予定を今週へ反映' }),
    )
    fireEvent.click(view.getByRole('button', { name: '置き換えて反映' }))

    const afterReplace = getPreviewRows('p2-this-week')
    expect(afterReplace).toHaveLength(1)
    expect(
      (afterReplace[0].children[1] as HTMLElement).style.letterSpacing,
    ).toBe('-0.05em')
  })
})
