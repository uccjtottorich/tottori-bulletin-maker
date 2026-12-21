import { cleanup, fireEvent, render, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { App } from '../App'
import { createFactorySamplePreset } from '../data/samplePreset'
import { serializeBulletinJson } from '../utils/storage'
import {
  loadEditorTheme,
  saveEditorTheme,
  UI_EDITOR_THEME_KEY,
  UI_STORAGE_PREFIX,
} from '../utils/uiStorage'

describe('UIテーマエ디션（すみれ標準・タイガース）', () => {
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

  it('初回起動時は sumire テーマが既定で適用される', () => {
    const view = render(<App />)
    const root = view.container.querySelector('.editor-theme-root') as HTMLElement
    expect(root.getAttribute('data-theme')).toBe('sumire')
    expect(document.documentElement.dataset.theme).toBe('sumire')
    expect(loadEditorTheme()).toBe('sumire')
  })

  it('データ・保管庫内のテーマ切替で tigers へ即座に切り替わり、再読み込み後も保持される', () => {
    const first = render(<App />)
    fireEvent.click(first.getByRole('button', { name: /データ・保管庫/ }))
    const switcher = within(first.getByRole('group', { name: 'テーマ切替' }))

    const sumireBtn = switcher.getByRole('button', { name: /すみれ/ })
    const tigersBtn = switcher.getByRole('button', { name: /タイガース/ })
    expect(sumireBtn.getAttribute('aria-pressed')).toBe('true')
    expect(tigersBtn.getAttribute('aria-pressed')).toBe('false')

    fireEvent.click(tigersBtn)
    const root1 = first.container.querySelector('.editor-theme-root') as HTMLElement
    expect(root1.getAttribute('data-theme')).toBe('tigers')
    expect(document.documentElement.dataset.theme).toBe('tigers')
    expect(tigersBtn.getAttribute('aria-pressed')).toBe('true')
    expect(localStorage.getItem(UI_EDITOR_THEME_KEY)).toBe('tigers')
    expect(UI_EDITOR_THEME_KEY.startsWith(UI_STORAGE_PREFIX)).toBe(true)

    cleanup()

    const second = render(<App />)
    const root2 = second.container.querySelector('.editor-theme-root') as HTMLElement
    expect(root2.getAttribute('data-theme')).toBe('tigers')
    expect(document.documentElement.dataset.theme).toBe('tigers')

    fireEvent.click(second.getByRole('button', { name: /データ・保管庫/ }))
    const switcher2 = within(second.getByRole('group', { name: 'テーマ切替' }))
    fireEvent.click(switcher2.getByRole('button', { name: /すみれ/ }))
    expect(root2.getAttribute('data-theme')).toBe('sumire')
    expect(localStorage.getItem(UI_EDITOR_THEME_KEY)).toBe('sumire')
  })

  it('書き出す週報JSONにはテーマ設定が含まれない', () => {
    saveEditorTheme('tigers')
    const json = serializeBulletinJson(createFactorySamplePreset(), true)
    expect(json).not.toContain('editorTheme')
    expect(json).not.toContain('tigers')
    expect(json).not.toContain('sumire')
  })

  it('デスクトップ・モバイルの各ヘッダーに教会ロゴを表示し、週報プレビュー・印刷には含めない', () => {
    const view = render(<App />)
    const desktopTitle = view.container.querySelector('.desktop-title') as HTMLElement
    const mobileIssue = view.container.querySelector('.mobile-issue') as HTMLElement

    const desktopLogo = within(desktopTitle).getByTestId('tottori-church-logo')
    const mobileLogo = within(mobileIssue).getByTestId('tottori-church-logo')

    expect(desktopLogo.getAttribute('aria-hidden')).toBe('true')
    expect(mobileLogo.getAttribute('aria-hidden')).toBe('true')

    const printOnly = view.container.querySelector('.print-only')
    expect(printOnly?.querySelector('[data-testid="tottori-church-logo"]')).toBeNull()

    const previewPages = view.container.querySelectorAll('.a5-page')
    previewPages.forEach((page) => {
      expect(page.querySelector('[data-testid="tottori-church-logo"]')).toBeNull()
    })
  })
})
