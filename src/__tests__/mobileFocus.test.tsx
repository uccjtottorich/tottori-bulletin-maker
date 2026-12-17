// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { useMobileFocus } from '../hooks/useMobileFocus'

function TestEditor() {
  const { section, finishEditing } = useMobileFocus()
  return (
    <div className="desk-panel">
      <div className="section-body">
        <section data-section-label="礼拝式順">
          <input aria-label="式順名" />
          <input aria-label="担当" />
        </section>
        <section data-section-label="説教メモ">
          <textarea aria-label="本文" />
        </section>
      </div>
      <button onClick={finishEditing}>{section ?? '通常'}</button>
    </div>
  )
}

function setup() {
  vi.useFakeTimers()
  const viewport = Object.assign(new EventTarget(), { height: 760, offsetTop: 0, scale: 1 })
  vi.stubGlobal('visualViewport', viewport)
  vi.stubGlobal('innerHeight', 760)
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  const screen = render(<TestEditor />)
  const resize = (height: number) => act(() => {
    viewport.height = height
    viewport.dispatchEvent(new Event('resize'))
  })
  const focus = (name: string) => act(() => screen.getByLabelText(name).focus())
  return { screen, resize, focus, bar: screen.getByRole('button') }
}

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('キーボードだけ閉じたときも、フォーカスと選択を保ったまま通常表示に戻る', () => {
  const { screen, resize, focus, bar } = setup()
  const input = screen.getByLabelText('式順名') as HTMLInputElement
  focus('式順名')
  fireEvent.change(input, { target: { value: '讃美歌' } })
  input.setSelectionRange(1, 2)
  resize(705)
  expect(bar.textContent).toBe('通常')
  resize(340)
  expect(bar.textContent).toBe('礼拝式順')
  resize(760)
  expect(bar.textContent).toBe('通常')
  expect(document.activeElement).toBe(input)
  expect([input.selectionStart, input.selectionEnd]).toEqual([1, 2])
  resize(340)
  fireEvent.click(bar)
  expect(bar.textContent).toBe('通常')
  expect(document.activeElement).not.toBe(input)
})

it('項目間の一時的なblurで戻らず、すべて表示でも入力先の見出しを使う', () => {
  const { screen, resize, focus, bar } = setup()
  focus('式順名')
  resize(340)
  act(() => screen.getByLabelText('式順名').blur())
  act(() => vi.advanceTimersByTime(120))
  expect(bar.textContent).toBe('礼拝式順')
  focus('担当')
  act(() => vi.advanceTimersByTime(200))
  expect(bar.textContent).toBe('礼拝式順')
  focus('本文')
  expect(bar.textContent).toBe('説教メモ')
  act(() => screen.getByLabelText('本文').blur())
  act(() => vi.advanceTimersByTime(200))
  expect(bar.textContent).toBe('通常')
})
