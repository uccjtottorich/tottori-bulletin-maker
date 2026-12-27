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

const readTextFile = async (relativePath: string): Promise<string> => {
  const fsPromises = (await import(/* @vite-ignore */ `node:${'fs/promises'}`)) as {
    readFile: (path: string, encoding: 'utf8') => Promise<string>
  }
  return fsPromises.readFile(relativePath, 'utf8')
}

describe('M3 디자인 토큰・3종 테마 매핑・인쇄/미리보기 격리', () => {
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

  it('src/styles/m3-tokens.css 가 필수 M3 토큰과 3종 테마 셀렉터를 @media screen 및 .editor-theme-root 스코프로 정의한다', async () => {
    const css = await readTextFile('src/styles/m3-tokens.css')

    // Strictly scoped to @media screen and .editor-theme-root (never :root, @media print, .a5-page, or .print-only)
    expect(css).toContain('@media screen')
    expect(css).toContain('.editor-theme-root[data-theme="default"]')
    expect(css).toContain('.editor-theme-root[data-theme="sumire"]')
    expect(css).toContain('.editor-theme-root[data-theme="tigers"]')

    const uncommented = css.replace(/\/\*[\s\S]*?\*\//g, '')
    expect(uncommented).not.toMatch(/:root\b/)
    expect(uncommented).not.toContain('@media print')
    expect(uncommented).not.toContain('.a5-page')
    expect(uncommented).not.toContain('.print-only')

    // Required M3 color roles
    for (const token of [
      '--md-sys-color-primary',
      '--md-sys-color-on-primary',
      '--md-sys-color-primary-container',
      '--md-sys-color-on-primary-container',
      '--md-sys-color-secondary',
      '--md-sys-color-secondary-container',
      '--md-sys-color-surface',
      '--md-sys-color-surface-container-lowest',
      '--md-sys-color-surface-container-low',
      '--md-sys-color-surface-container',
      '--md-sys-color-surface-container-high',
      '--md-sys-color-surface-container-highest',
      '--md-sys-color-on-surface',
      '--md-sys-color-on-surface-variant',
      '--md-sys-color-outline',
      '--md-sys-color-outline-variant',
      '--md-sys-color-error',
    ]) {
      expect(uncommented).toContain(token)
    }

    // Shape tokens
    expect(uncommented).toContain('--md-sys-shape-corner-small: 8px;')
    expect(uncommented).toContain('--md-sys-shape-corner-medium: 12px;')
    expect(uncommented).toContain('--md-sys-shape-corner-large: 16px;')
    expect(uncommented).toContain('--md-sys-shape-corner-full: 9999px;')

    // Elevation tokens
    expect(uncommented).toContain('--md-sys-elevation-level1:')
    expect(uncommented).toContain('--md-sys-elevation-level2:')
    expect(uncommented).toContain('--md-sys-elevation-level3:')

    // State layer & motion tokens
    expect(uncommented).toContain('--md-sys-state-hover-opacity: 0.08;')
    expect(uncommented).toContain('--md-sys-state-focus-opacity: 0.12;')
    expect(uncommented).toContain('--md-sys-state-pressed-opacity: 0.12;')
    expect(uncommented).toContain('--md-sys-focus-ring:')
    expect(uncommented).toContain('--md-sys-motion-transition-fast:')
    expect(uncommented).toContain('--md-sys-motion-transition-standard:')

    // Step 2 high-emphasis header CTA tokens defined across all 3 themes
    expect(uncommented.match(/--md-sys-cta-bg:/g)?.length).toBe(3)
    expect(uncommented.match(/--md-sys-cta-text:/g)?.length).toBe(3)
  })

  it('상단 헤더 버튼 위계가 M3 토큰 기반으로 적용되고 次週へ繰越에 하드코딩 emerald 클래스가 제거되었다', () => {
    const view = render(<App />)
    const root = view.container.querySelector('.editor-theme-root') as HTMLElement

    const printBtn = view.getByRole('button', { name: /印刷 \/ PDF保存/ })
    const carryOverBtn = view.getByRole('button', { name: /次週へ繰越/ })
    const drawerBtn = view.getByRole('button', { name: /データ・保管庫/ })

    expect(printBtn.className).toContain('--md-sys-cta-bg')
    expect(printBtn.className).toContain('--md-sys-cta-text')
    expect(printBtn.className).toContain('--md-sys-shape-corner-full')

    expect(carryOverBtn.className).toContain('--md-sys-color-primary-container')
    expect(carryOverBtn.className).not.toContain('emerald')
    expect(carryOverBtn.className).not.toContain('teal')

    expect(drawerBtn.className).toContain('--md-sys-shape-corner-full')

    for (const theme of ['default', 'sumire', 'tigers'] as const) {
      root.setAttribute('data-theme', theme)
      expect(root.getAttribute('data-theme')).toBe(theme)
      expect(view.getByRole('button', { name: /印刷 \/ PDF保存/ })).toBeTruthy()
      expect(view.getByRole('button', { name: /次週へ繰越/ })).toBeTruthy()
      expect(view.getByRole('button', { name: /データ・保管庫/ })).toBeTruthy()
    }
  })

  it('データ・保管庫에서 기본(default)・すみれ(sumire)・タイガース(tigers) 3종 테마를 전환하고 유지하며 JSON에는 누출되지 않는다', () => {
    const view = render(<App />)
    const root = view.container.querySelector('.editor-theme-root') as HTMLElement
    expect(root.getAttribute('data-theme')).toBe('sumire')
    expect(loadEditorTheme()).toBe('sumire')

    fireEvent.click(view.getByRole('button', { name: /データ・保管庫/ }))
    const switcher = within(view.getByRole('group', { name: 'テーマ切替' }))

    const defaultBtn = switcher.getByRole('button', { name: /基本/ })
    const sumireBtn = switcher.getByRole('button', { name: /すみれ（標準）/ })
    const tigersBtn = switcher.getByRole('button', { name: /タイガース/ })

    expect(defaultBtn.getAttribute('aria-pressed')).toBe('false')
    expect(sumireBtn.getAttribute('aria-pressed')).toBe('true')
    expect(tigersBtn.getAttribute('aria-pressed')).toBe('false')

    fireEvent.click(defaultBtn)
    expect(root.getAttribute('data-theme')).toBe('default')
    expect(document.documentElement.dataset.theme).toBe('default')
    expect(defaultBtn.getAttribute('aria-pressed')).toBe('true')
    expect(localStorage.getItem(UI_EDITOR_THEME_KEY)).toBe('default')
    expect(UI_EDITOR_THEME_KEY.startsWith(UI_STORAGE_PREFIX)).toBe(true)

    cleanup()

    const reloaded = render(<App />)
    const reloadedRoot = reloaded.container.querySelector('.editor-theme-root') as HTMLElement
    expect(reloadedRoot.getAttribute('data-theme')).toBe('default')
    expect(loadEditorTheme()).toBe('default')

    fireEvent.click(reloaded.getByRole('button', { name: /データ・保管庫/ }))
    const reloadedSwitcher = within(reloaded.getByRole('group', { name: 'テーマ切替' }))
    fireEvent.click(reloadedSwitcher.getByRole('button', { name: /タイガース/ }))
    expect(reloadedRoot.getAttribute('data-theme')).toBe('tigers')
    expect(localStorage.getItem(UI_EDITOR_THEME_KEY)).toBe('tigers')

    saveEditorTheme('default')
    const json = serializeBulletinJson(createFactorySamplePreset(), true)
    expect(json).not.toContain('editorTheme')
    expect(json).not.toContain('sumire')
    expect(json).not.toContain('tigers')
  })

  it('인쇄 컨테이너(.print-only)는 .editor-theme-root 외부에 격리되고 data-theme을 갖지 않는다', () => {
    const view = render(<App />)
    const themeRoot = view.container.querySelector('.editor-theme-root') as HTMLElement
    const printOnly = view.container.querySelector('.print-only') as HTMLElement

    expect(themeRoot).not.toBeNull()
    expect(printOnly).not.toBeNull()
    expect(themeRoot.contains(printOnly)).toBe(false)
    expect(printOnly.closest('.editor-theme-root')).toBeNull()
    expect(printOnly.getAttribute('data-theme')).toBeNull()

    const printA5Pages = printOnly.querySelectorAll('.a5-page')
    expect(printA5Pages).toHaveLength(4)
  })
})
