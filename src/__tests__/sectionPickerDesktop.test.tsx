import { cleanup, fireEvent, render, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { App } from '../App'

describe('デスクトップ UI 2次改善（1行セクション選択器・2列カードオーバーレイ）', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    delete document.documentElement.dataset.theme
  })

  afterEach(() => {
    cleanup()
    localStorage.clear()
    sessionStorage.clear()
    delete document.documentElement.dataset.theme
  })

  it('初期状態では選択器が閉じており、1行バーに現在のセクション名・要約と表示モード切替を表示する', () => {
    const view = render(<App />)
    const p1Root = view.container.querySelector('.section-editor') as HTMLElement
    expect(p1Root.getAttribute('data-open')).toBe('false')

    const picker = view.getAllByRole('button', { name: /セクション切替：/ })[0]
    expect(picker.getAttribute('aria-expanded')).toBe('false')
    expect(picker.textContent).toContain('礼拝式順')
    expect(picker.textContent).toContain('計 18項目')

    expect(view.getAllByRole('button', { name: '1項目ずつ' })[0].getAttribute('aria-pressed')).toBe('true')
    expect(view.getAllByRole('button', { name: 'すべて表示' })[0].getAttribute('aria-pressed')).toBe('false')
  })

  it('選択器の開閉・カード選択・Escape取消とフォーカス復帰・外側クリック・面切替閉じが正しく動作する', () => {
    const view = render(<App />)
    const pageTabs = within(view.getByRole('navigation', { name: '編集ページ切替' })).getAllByRole('button')
    fireEvent.click(pageTabs[1])

    const visiblePage = Array.from(
      view.container.querySelectorAll('.desk-panel > div > div'),
    ).find((el) => !(el as HTMLElement).hidden) as HTMLElement
    const editorRoot = visiblePage.querySelector('.section-editor') as HTMLElement
    const picker = within(visiblePage).getByRole('button', { name: /セクション切替：/ })
    const nav = within(visiblePage).getByRole('navigation', { name: '編集メニュー' })

    // 2面の6セクションが揃い、非表示・未入力の項目も選択できる
    expect(within(nav).getAllByRole('button')).toHaveLength(6)
    expect(picker.getAttribute('aria-expanded')).toBe('false')
    expect(editorRoot.getAttribute('data-open')).toBe('false')

    // クリックで開く
    fireEvent.click(picker)
    expect(picker.getAttribute('aria-expanded')).toBe('true')
    expect(editorRoot.getAttribute('data-open')).toBe('true')

    // Escapeで閉じると選択は変わらずトリガーボタンへフォーカスが戻る
    fireEvent.keyDown(editorRoot.querySelector('.section-menu-region')!, { key: 'Escape' })
    expect(picker.getAttribute('aria-expanded')).toBe('false')
    expect(editorRoot.getAttribute('data-open')).toBe('false')
    expect(picker.textContent).toContain('今週の集会と予定')
    expect(document.activeElement).toBe(picker)

    // ArrowDownで開いて2列カード間の矢印移動ができる
    fireEvent.keyDown(picker, { key: 'ArrowDown' })
    expect(editorRoot.getAttribute('data-open')).toBe('true')
    const cards = within(nav).getAllByRole('button')
    cards[0].focus()
    fireEvent.keyDown(nav, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(cards[1])
    fireEvent.keyDown(nav, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(cards[3])
    fireEvent.keyDown(nav, { key: 'ArrowUp' })
    expect(document.activeElement).toBe(cards[1])
    fireEvent.keyDown(nav, { key: 'End' })
    expect(document.activeElement).toBe(cards[5])

    // 「お知らせ」カードを選ぶと閉じて編集カードに切り替わる
    fireEvent.click(within(nav).getByRole('button', { name: 'お知らせ' }))
    expect(editorRoot.getAttribute('data-open')).toBe('false')
    expect(picker.textContent).toContain('お知らせ')

    // 外側の pointerdown で閉じる
    fireEvent.click(picker)
    expect(editorRoot.getAttribute('data-open')).toBe('true')
    fireEvent.pointerDown(document.body)
    expect(editorRoot.getAttribute('data-open')).toBe('false')

    // 開いた状態で他面へ切り替えると閉じる
    fireEvent.click(picker)
    expect(editorRoot.getAttribute('data-open')).toBe('true')
    fireEvent.pointerDown(pageTabs[0])
    fireEvent.click(pageTabs[0])
    expect(editorRoot.getAttribute('data-open')).toBe('false')
    fireEvent.click(pageTabs[1])
    expect(editorRoot.getAttribute('data-open')).toBe('false')
    expect(picker.textContent).toContain('お知らせ')
  })

  it('表示モード切替は選択器を開かずに1クリックで切り替えられ、入力値とテーマ状態を保持する', () => {
    const view = render(<App />)
    const pageTabs = within(view.getByRole('navigation', { name: '編集ページ切替' })).getAllByRole('button')
    fireEvent.click(pageTabs[1])

    const visiblePage = Array.from(
      view.container.querySelectorAll('.desk-panel > div > div'),
    ).find((el) => !(el as HTMLElement).hidden) as HTMLElement
    const editorRoot = visiblePage.querySelector('.section-editor') as HTMLElement
    const picker = within(visiblePage).getByRole('button', { name: /セクション切替：/ })
    const nav = within(visiblePage).getByRole('navigation', { name: '編集メニュー' })

    fireEvent.click(picker)
    fireEvent.click(within(nav).getByRole('button', { name: 'お知らせ' }))
    const titleInput = within(visiblePage).getAllByPlaceholderText('見出し（空欄も可）')[0]
    fireEvent.change(titleInput, { target: { value: '2次テスト仮想お知らせ' } })

    // 選択器を開かずに「すべて表示」へ切替
    fireEvent.click(within(visiblePage).getByRole('button', { name: 'すべて表示' }))
    expect(editorRoot.getAttribute('data-open')).toBe('false')
    expect(within(visiblePage).getByDisplayValue('2次テスト仮想お知らせ')).toBe(titleInput)

    // テーマを tigers に切り替えても現在の面・セクション・表示モード・入力値を維持
    fireEvent.click(view.getByRole('button', { name: /データ・保管庫/ }))
    const switcher = within(view.getByRole('group', { name: 'テーマ切替' }))
    fireEvent.click(switcher.getByRole('button', { name: /タイガース/ }))
    const root = view.container.querySelector('.editor-theme-root') as HTMLElement
    expect(root.getAttribute('data-theme')).toBe('tigers')
    expect(picker.textContent).toContain('お知らせ')
    expect(within(visiblePage).getByDisplayValue('2次テスト仮想お知らせ')).toBe(titleInput)
  })
})
