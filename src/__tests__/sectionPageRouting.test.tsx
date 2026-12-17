import { useState } from 'react'
import { cleanup, fireEvent, render, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { App } from '../App'
import { Page3Editor } from '../components/editor/Page3Editor'
import { Page4Editor } from '../components/editor/Page4Editor'
import { Page2Preview } from '../components/preview/Page2Preview'
import { Page3Preview } from '../components/preview/Page3Preview'
import { Page4Preview } from '../components/preview/Page4Preview'
import { PrintSheets } from '../components/preview/PrintSheets'
import { createFactorySamplePreset } from '../data/samplePreset'
import type { BulletinDocument } from '../types/bulletin'
import { carryOverToNextWeek } from '../utils/carryOver'
import {
  CURRENT_BULLETIN_SCHEMA_VERSION,
  mergeWithPreset,
  parseBulletinJson,
  UnsupportedSchemaVersionError,
} from '../utils/storage'

function RoutingHarness({ initialDoc }: { initialDoc?: BulletinDocument }) {
  const [doc, setDoc] = useState<BulletinDocument>(
    () => initialDoc ?? createFactorySamplePreset(),
  )
  return (
    <div>
      <div data-testid="p3-editor">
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
      <div data-testid="p4-editor">
        <Page4Editor
          doc={doc}
          onUpdateDoc={setDoc}
          onChangeDensity={(next) =>
            setDoc((prev) => ({
              ...prev,
              density: { ...prev.density, page4: next },
            }))
          }
        />
      </div>
      <div data-testid="p2-preview">
        <Page2Preview doc={doc} />
      </div>
      <div data-testid="p3-preview">
        <Page3Preview doc={doc} />
      </div>
      <div data-testid="p4-preview">
        <Page4Preview doc={doc} />
      </div>
      <div data-testid="print-sheets">
        <PrintSheets doc={doc} />
      </div>
    </div>
  )
}

describe('2・3・4面 セクション別出力ページ移動・表示切替・互換性', () => {
  afterEach(() => {
    cleanup()
  })

  it('モバイルの項目選択は面・プレビュー切替時に閉じ、編集中の入力と選択を保持する', () => {
    const view = render(<App />)
    const pages = within(view.getByRole('navigation', { name: '編集ページ切替' })).getAllByRole('button')
    const modes = within(view.getByRole('group', { name: '表示切替' }))
    fireEvent.click(pages[1])
    const picker = view.getByRole('button', { name: /セクション切替：/ })
    const menu = within(view.getByRole('navigation', { name: '編集メニュー' }))
    expect(picker.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(picker)
    expect(picker.getAttribute('aria-expanded')).toBe('true')
    fireEvent.click(menu.getByRole('button', { name: 'お知らせ' }))
    expect(picker.textContent).toContain('お知らせ')
    expect(picker.getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(picker)

    const input = view.getAllByPlaceholderText('見出し（空欄も可）')[0]
    fireEvent.change(input, { target: { value: '架空の集会案内' } })
    fireEvent.click(picker)
    fireEvent.pointerDown(modes.getByRole('button', { name: 'プレビュー' }))
    fireEvent.click(modes.getByRole('button', { name: 'プレビュー' }))
    expect(view.container.querySelector('.editor-theme-root')?.getAttribute('data-view')).toBe('preview')
    expect(picker.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(modes.getByRole('button', { name: '編集' }))
    fireEvent.click(picker)
    fireEvent.pointerDown(pages[0])
    fireEvent.click(pages[0])
    fireEvent.click(pages[1])
    expect(picker.getAttribute('aria-expanded')).toBe('false')
    expect(picker.textContent).toContain('お知らせ')
    expect(view.getByDisplayValue('架空の集会案内')).toBe(input)
    fireEvent.click(picker)
    fireEvent.keyDown(view.getByRole('button', { name: 'すべて表示' }), { key: 'Escape' })
    expect(picker.getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(picker)
  })

  it('各面のメニューは一度に1項目だけ表示し、2面のお知らせの入力を保持する', () => {
    const view = render(<App />)
    const tabs = within(view.getByRole('navigation', { name: '編集ページ切替' }))
    const pages = tabs.getAllByRole('button')
    const menu = () => within(view.getByRole('navigation', { name: '編集メニュー' }))
    for (const [index, page] of pages.entries()) {
      fireEvent.click(page)
      const buttons = menu().getAllByRole('button')
      expect(buttons).toHaveLength([5, 6, 4, 4][index])
      for (const button of buttons) {
        fireEvent.click(button)
        const panel = document.getElementById(button.getAttribute('aria-controls')!)!
        expect(menu().getAllByRole('button', { expanded: true })).toEqual([button])
        const title = button.getAttribute('aria-label')!
        const help = button.querySelector('[id^="help-"]')!.textContent!
        expect(button.title).toBe(help)
        expect(button.getAttribute('aria-current')).toBe('true')
        expect(help.trim().length).toBeGreaterThan(0)
        expect(Array.from(help).length).toBeLessThanOrEqual(15)
        expect(menu().getByRole('button', {
          name: title,
          description: (text) => text.startsWith(help),
        })).toBe(button)
        expect(within(panel).getByRole('heading').textContent).toContain(title)
        expect(panel.hidden).toBe(false)
        expect(panel.parentElement!.querySelectorAll('[data-editor-section]:not([hidden])')).toHaveLength(1)
      }
    }

    fireEvent.click(pages[1])
    const title = view.getAllByPlaceholderText('見出し（空欄も可）')[0]
    fireEvent.change(title, { target: { value: 'テスト用の案内' } })
    fireEvent.click(menu().getByRole('button', { name: '今週の集会と予定' }))
    expect(title.closest('section')!.hidden).toBe(true)
    fireEvent.click(menu().getByRole('button', { name: 'お知らせ' }))
    expect(title.closest('section')!.hidden).toBe(false)
    expect(view.getByDisplayValue('テスト用の案内')).toBe(title)
  })

  it('すべて表示は各面の全セクションを表示し、1項目ずつに戻っても式順の開閉と入力を保つ', () => {
    const view = render(<App />)
    const tabs = within(view.getByRole('navigation', { name: '編集ページ切替' }))
    const pages = tabs.getAllByRole('button')
    const order = within(document.getElementById('panel-p1-order')!)
    const sermon = order.getByRole('button', { name: /説教.*主を尋ね求める/ })
    expect(sermon.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(sermon)
    const input = order.getByLabelText('説教の内容')
    fireEvent.change(input, { target: { value: '「希望の朝」' } })

    fireEvent.click(view.getByRole('button', { name: 'すべて表示' }))
    for (const [index, page] of pages.entries()) {
      fireEvent.click(page)
      const menu = within(view.getByRole('navigation', { name: '編集メニュー' }))
      const buttons = menu.getAllByRole('button', { expanded: true })
      expect(buttons).toHaveLength([5, 6, 4, 4][index])
      for (const button of buttons) {
        expect(document.getElementById(button.getAttribute('aria-controls')!)!.hidden).toBe(false)
      }
    }

    fireEvent.click(pages[0])
    fireEvent.click(view.getByRole('button', { name: '1項目ずつ' }))
    const menu = within(view.getByRole('navigation', { name: '編集メニュー' }))
    expect(menu.getAllByRole('button', { expanded: true })).toEqual([
      menu.getByRole('button', { name: '礼拝式順' }),
    ])
    expect(sermon.getAttribute('aria-expanded')).toBe('true')
    expect(order.getByDisplayValue('「希望の朝」')).toBe(input)
  })

  it('3面の「今週の記念日」「献金報告」を 2面 ⇄ 3面 で切り替えられ、プレビューと印刷出力に反映される', () => {
    const view = render(<RoutingHarness />)
    const p3Editor = within(view.getByTestId('p3-editor'))
    const p2Preview = within(view.getByTestId('p2-preview'))
    const p3Preview = within(view.getByTestId('p3-preview'))
    const printSheetsEl = view.getByTestId('print-sheets')

    // 初期状態: 記念日・献金報告は3面にあり、2面には無い
    expect(p3Preview.getByText('【今週の記念日】')).toBeTruthy()
    expect(p3Preview.getByText('【献 金 報 告】')).toBeTruthy()
    expect(p2Preview.queryByText('【今週の記念日】')).toBeNull()
    expect(p2Preview.queryByText('【献 金 報 告】')).toBeNull()

    // 今週の記念日を 2面 へ移動
    const annGroup = p3Editor.getByRole('group', {
      name: '今週の記念日の出力ページ',
    })
    fireEvent.click(within(annGroup).getByRole('button', { name: '2面' }))

    expect(p2Preview.getByText('【今週の記念日】')).toBeTruthy()
    expect(p3Preview.queryByText('【今週の記念日】')).toBeNull()

    // 献金報告も 2面 へ移動
    fireEvent.click(p3Editor.getByRole('button', { name: '献金報告' }))
    const offGroup = p3Editor.getByRole('group', {
      name: '献金報告の出力ページ',
    })
    fireEvent.click(within(offGroup).getByRole('button', { name: '2面' }))

    expect(p2Preview.getByText('【献 金 報 告】')).toBeTruthy()
    expect(p3Preview.queryByText('【献 金 報 告】')).toBeNull()

    // 印刷用 PrintSheets の 2面・3面 にも反映される
    const printPage2 = printSheetsEl.querySelector(
      '[data-page="page2"]',
    ) as HTMLElement
    const printPage3 = printSheetsEl.querySelector(
      '[data-page="page3"]',
    ) as HTMLElement
    expect(within(printPage2).getByText('【今週の記念日】')).toBeTruthy()
    expect(within(printPage2).getByText('【献 金 報 告】')).toBeTruthy()
    expect(within(printPage3).queryByText('【今週の記念日】')).toBeNull()
    expect(within(printPage3).queryByText('【献 金 報 告】')).toBeNull()

    // 3面 に戻す
    fireEvent.click(p3Editor.getByRole('button', { name: '今週の記念日' }))
    fireEvent.click(within(annGroup).getByRole('button', { name: '3面' }))
    fireEvent.click(p3Editor.getByRole('button', { name: '献金報告' }))
    fireEvent.click(within(offGroup).getByRole('button', { name: '3面' }))
    expect(p3Preview.getByText('【今週の記念日】')).toBeTruthy()
    expect(p3Preview.getByText('【献 金 報 告】')).toBeTruthy()
    expect(p2Preview.queryByText('【今週の記念日】')).toBeNull()
    expect(p2Preview.queryByText('【献 金 報 告】')).toBeNull()
  })

  it('3面の「集会報告」を 4面 へ移動すると、4面の最上部に配置される', () => {
    const view = render(<RoutingHarness />)
    const p3Editor = within(view.getByTestId('p3-editor'))
    const p3Preview = within(view.getByTestId('p3-preview'))
    const p4Preview = within(view.getByTestId('p4-preview'))
    const printSheetsEl = view.getByTestId('print-sheets')

    expect(p3Preview.getByText('【集 会 報 告】')).toBeTruthy()
    expect(p4Preview.queryByText('【集 会 報 告】')).toBeNull()

    fireEvent.click(p3Editor.getByRole('button', { name: '集会報告' }))
    const repGroup = p3Editor.getByRole('group', {
      name: '集会報告の出力ページ',
    })
    fireEvent.click(within(repGroup).getByRole('button', { name: '4面' }))

    expect(p3Preview.queryByText('【集 会 報 告】')).toBeNull()

    const assertTopOrder = (container: HTMLElement) => {
      const scoped = within(container)
      const movedHeading = scoped.getByText('【集 会 報 告】')
      const nextWeekHeading = scoped.getByText(/<\s*次週/)
      const memoHeading = scoped.getByText('≪説教メモ≫')
      const guideHeading = scoped.getByText('【礼拝のために】')
      const regularHeading = scoped.getByText('定例')

      expect(
        movedHeading.compareDocumentPosition(nextWeekHeading) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy()
      expect(
        nextWeekHeading.compareDocumentPosition(memoHeading) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy()
      expect(
        memoHeading.compareDocumentPosition(guideHeading) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy()
      expect(
        guideHeading.compareDocumentPosition(regularHeading) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy()

      const movedSection = container.querySelector(
        '[data-section-id="p3-meeting-reports"]',
      ) as HTMLElement
      expect(movedSection).toBeTruthy()
      expect(movedSection.className).toContain('mb-[var(--page-sec-gap,6pt)]')
      expect(movedSection.className).not.toContain('bulletin-sec-gap')
    }

    assertTopOrder(view.getByTestId('p4-preview'))

    const printPage4 = printSheetsEl.querySelector(
      '[data-page="page4"]',
    ) as HTMLElement
    assertTopOrder(printPage4)
  })

  it('4面の「説教メモ・プロフィール」を非表示にしても入力内容は保持され、再表示で復元される', () => {
    const view = render(<RoutingHarness />)
    const p4Editor = within(view.getByTestId('p4-editor'))
    const p4Preview = within(view.getByTestId('p4-preview'))
    const printSheetsEl = view.getByTestId('print-sheets')

    expect(p4Preview.getByText('≪説教メモ≫')).toBeTruthy()

    fireEvent.click(p4Editor.getByRole('button', { name: '説教メモ・プロフィール' }))
    const visGroup = p4Editor.getByRole('group', {
      name: '説教メモの表示設定',
    })
    fireEvent.click(within(visGroup).getByRole('button', { name: '非表示' }))

    expect(p4Preview.queryByText('≪説教メモ≫')).toBeNull()
    const printPage4 = printSheetsEl.querySelector(
      '[data-page="page4"]',
    ) as HTMLElement
    expect(within(printPage4).queryByText('≪説教メモ≫')).toBeNull()

    // 入力欄のテキストは消えずに保持されている
    const memoTextarea = p4Editor.getByDisplayValue(/アドベント2週目/)
    expect(memoTextarea).toBeTruthy()

    // 再表示するとプレビューにも再び表示される
    fireEvent.click(within(visGroup).getByRole('button', { name: '表示' }))
    expect(p4Preview.getByText('≪説教メモ≫')).toBeTruthy()
    expect(within(printPage4).getByText('≪説教メモ≫')).toBeTruthy()
  })

  it('移動したセクションが空のときは見出しや空枠を出力しない', () => {
    const doc = createFactorySamplePreset()
    doc.page3.anniversaries = { birth: [], baptism: [], memorial: [] }
    doc.page3.anniversariesPage = 2
    doc.page3.offerings = {
      worshipAmount: '',
      monthlyAmount: '',
      birth: '',
      baptism: '',
      marriage: '',
      memorial: '',
      thanksgiving: '',
      designated: '',
      specialOfferings: [],
    }
    doc.page3.offeringsPage = 2
    doc.page3.meetingReports = []
    doc.page3.meetingReportsPage = 4

    const p2 = render(<Page2Preview doc={doc} />)
    expect(p2.queryByText('【今週の記念日】')).toBeNull()
    expect(p2.queryByText('【献 金 報 告】')).toBeNull()

    const p4 = render(<Page4Preview doc={doc} />)
    expect(p4.queryByText('【集 会 報 告】')).toBeNull()
  })

  it('旧JSON（schemaVersion なし / 1 / 2）を読み込むとデフォルト値で正規化され、未来バージョンは拒否される', () => {
    for (const rawInput of [
      { version: 1, issueNumber: 10 },
      { schemaVersion: 1, version: 1, issueNumber: 11 },
      { schemaVersion: 2, version: 1, issueNumber: 12 },
    ]) {
      const normalized = parseBulletinJson(JSON.stringify(rawInput))
      expect(normalized.schemaVersion).toBe(CURRENT_BULLETIN_SCHEMA_VERSION)
      expect(normalized.page3.anniversariesPage).toBe(3)
      expect(normalized.page3.offeringsPage).toBe(3)
      expect(normalized.page3.meetingReportsPage).toBe(3)
      expect(normalized.page4.showSermonMemo).toBe(true)
    }

    const fromObj = mergeWithPreset({
      schemaVersion: 2,
      page3: { anniversariesPage: 2, meetingReportsPage: 4 },
      page4: { showSermonMemo: false },
    })
    expect(fromObj.page3.anniversariesPage).toBe(2)
    expect(fromObj.page3.offeringsPage).toBe(3)
    expect(fromObj.page3.meetingReportsPage).toBe(4)
    expect(fromObj.page4.showSermonMemo).toBe(false)

    expect(() =>
      parseBulletinJson(
        JSON.stringify({
          schemaVersion: CURRENT_BULLETIN_SCHEMA_VERSION + 1,
          issueNumber: 1,
        }),
      ),
    ).toThrow(UnsupportedSchemaVersionError)
  })

  it('次週へ繰越（carryOverToNextWeek）では一時的な出力ページ移動・非表示設定が基本値へリセットされる', () => {
    const doc = createFactorySamplePreset()
    doc.page3.anniversariesPage = 2
    doc.page3.offeringsPage = 2
    doc.page3.meetingReportsPage = 4
    doc.page4.showSermonMemo = false

    const nextDoc = carryOverToNextWeek(doc)
    expect(nextDoc.page3.anniversariesPage).toBe(3)
    expect(nextDoc.page3.offeringsPage).toBe(3)
    expect(nextDoc.page3.meetingReportsPage).toBe(3)
    expect(nextDoc.page4.showSermonMemo).toBe(true)
  })
})
