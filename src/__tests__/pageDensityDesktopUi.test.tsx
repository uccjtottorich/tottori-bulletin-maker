import { cleanup, fireEvent, render, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { App } from '../App'
import { PageDensityControl } from '../components/PageDensityControl'
import { CardTuningToggleButton } from '../components/editor/CardTuningPanel'
import { DEFAULT_DENSITY_BY_PAGE } from '../utils/autoFit'

const PX_PER_MM = 96 / 25.4

describe('デスクトップ UI 1次改善（1行ステータスバー・詳細案内・設定区分・面タブ）', () => {
  afterEach(() => {
    cleanup()
  })

  it('正常状態では1行に占有率・余白mm・自動調整（有効）・ページ調整・詳細案内ボタンを表示する', () => {
    const onAutoFit = vi.fn()
    const availableHeight = 718
    const usedHeight = 675 // ~94%, margin ~43px (~11.4mm)
    const view = render(
      <PageDensityControl
        pageKey="page2"
        pageLabel="2面（集会予定・お知らせ前半）"
        density={DEFAULT_DENSITY_BY_PAGE.page2}
        measurement={{
          usedHeight,
          availableHeight,
          occupancy: usedHeight / availableHeight,
          overflowPx: 0,
          isOverflowing: false,
        }}
        onChange={vi.fn()}
        onAutoFit={onAutoFit}
      />,
    )

    expect(view.getByText('94%')).toBeTruthy()
    const expectedMarginMm = ((availableHeight - usedHeight) / PX_PER_MM).toFixed(1)
    expect(view.getByText(`余白 約${expectedMarginMm}mm`)).toBeTruthy()

    const autoFitBtn = view.getByRole('button', { name: '自動調整' }) as HTMLButtonElement
    expect(autoFitBtn.disabled).toBe(false)
    fireEvent.click(autoFitBtn)
    expect(onAutoFit).toHaveBeenCalledTimes(1)

    const pageAdjustBtn = view.getByRole('button', { name: 'ページ調整' })
    expect(pageAdjustBtn.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(pageAdjustBtn)
    expect(pageAdjustBtn.getAttribute('aria-expanded')).toBe('true')
    expect(view.getByText('ページ全体の基準レイアウト設定')).toBeTruthy()
  })

  it('溢れ状態ではインライン警告枠で高さを増やさず、1行表示とポップオーバー詳細案内を提供する', () => {
    const onAutoFit = vi.fn()
    const availableHeight = 718
    const overflowPx = Math.round(3.4 * PX_PER_MM)
    const usedHeight = availableHeight + overflowPx
    const view = render(
      <PageDensityControl
        pageKey="page2"
        pageLabel="2面（集会予定・お知らせ前半）"
        density={DEFAULT_DENSITY_BY_PAGE.page2}
        measurement={{
          usedHeight,
          availableHeight,
          occupancy: usedHeight / availableHeight,
          overflowPx,
          isOverflowing: true,
        }}
        onChange={vi.fn()}
        onAutoFit={onAutoFit}
      />,
    )

    const expectedMm = (overflowPx / PX_PER_MM).toFixed(1)
    expect(view.getByText(`約${expectedMm}mm 溢れ`)).toBeTruthy()
    // 初期状態では対処案内ポップオーバーは閉じている（インライン展開で編集高さを圧迫しない）
    expect(view.queryByRole('region', { name: /対処案内/ })).toBeNull()

    const autoFitBtn = view.getByRole('button', { name: '自動調整' }) as HTMLButtonElement
    expect(autoFitBtn.disabled).toBe(false)
    fireEvent.click(autoFitBtn)
    expect(onAutoFit).toHaveBeenCalledTimes(1)

    // クリックおよびフォーカスで開き、Escapeで閉じてボタンへフォーカスが戻る
    const infoBtn = view.getByRole('button', { name: /状態詳細と対処案内/ })
    fireEvent.click(infoBtn)
    const region = view.getByRole('region', { name: /対処案内/ })
    expect(region.textContent).toContain(`A5ページの高さから約${expectedMm}mm溢れています。`)
    expect(region.textContent).toContain('お知らせの掲載面を変更してください')

    fireEvent.keyDown(region, { key: 'Escape' })
    expect(view.queryByRole('region', { name: /対処案内/ })).toBeNull()
    expect(document.activeElement).toBe(infoBtn)

    // キーボードフォーカスでも確認可能
    fireEvent.focus(infoBtn)
    expect(view.getByRole('region', { name: /対処案内/ })).toBeTruthy()
  })

  it('面別の対処案内はその面で可能な操作のみを案内する', () => {
    const availableHeight = 718
    const overflowPx = 15
    const commonProps = {
      density: DEFAULT_DENSITY_BY_PAGE.page1,
      measurement: {
        usedHeight: availableHeight + overflowPx,
        availableHeight,
        occupancy: (availableHeight + overflowPx) / availableHeight,
        overflowPx,
        isOverflowing: true,
      },
      onChange: vi.fn(),
      onAutoFit: vi.fn(),
    }

    const p1 = render(
      <PageDensityControl pageKey="page1" pageLabel="1面（表紙・礼拝式順）" {...commonProps} />,
    )
    fireEvent.click(p1.getByRole('button', { name: /状態詳細と対処案内/ }))
    const p1Text = p1.getByRole('region', { name: /対処案内/ }).textContent ?? ''
    expect(p1Text).toContain('式順の項目や下部注記')
    expect(p1Text).not.toContain('お知らせの掲載面')
    cleanup()

    const p4 = render(
      <PageDensityControl pageKey="page4" pageLabel="4面（裏表紙・次週予告・説教メモ）" {...commonProps} />,
    )
    fireEvent.click(p4.getByRole('button', { name: /状態詳細と対処案内/ }))
    const p4Text = p4.getByRole('region', { name: /対処案内/ }).textContent ?? ''
    expect(p4Text).toContain('集会報告を3面へ戻すか')
    expect(p4Text).not.toContain('お知らせの掲載面')
  })

  it('個別項目の設定ボタンは既存の「微調整」ラベルを維持し、ページ全体の「ページ調整」と区別される', () => {
    const view = render(
      <CardTuningToggleButton open={false} onToggle={vi.fn()} />,
    )
    expect(view.getByRole('button').textContent).toContain('微調整')
  })

  it('1〜4面タブは4つの日本語ラベル・aria-current="page"・選択状態を維持する', () => {
    const view = render(<App />)
    const nav = within(view.getByRole('navigation', { name: '編集ページ切替' }))
    const buttons = nav.getAllByRole('button')
    expect(buttons).toHaveLength(4)
    expect(buttons.map((b) => b.textContent)).toEqual([
      expect.stringContaining('表紙・式順'),
      expect.stringContaining('予定・お知らせ'),
      expect.stringContaining('記念日・報告'),
      expect.stringContaining('裏表紙・予告'),
    ])
    expect(buttons[0].getAttribute('aria-current')).toBe('page')
    expect(buttons[1].getAttribute('aria-current')).toBeNull()

    fireEvent.click(buttons[1])
    expect(buttons[0].getAttribute('aria-current')).toBeNull()
    expect(buttons[1].getAttribute('aria-current')).toBe('page')
  })
})
