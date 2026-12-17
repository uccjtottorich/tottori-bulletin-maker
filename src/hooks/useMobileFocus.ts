import { useEffect, useLayoutEffect, useState } from 'react'

const compactScreen = '(max-width: 800px), (pointer: coarse) and (max-width: 960px)'

function activeField() {
  const el = document.activeElement
  if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) return null
  if (el.readOnly || !el.closest('.desk-panel .section-body')) return null
  if (el instanceof HTMLInputElement && !['text', 'number', 'search', 'tel', 'email', 'url'].includes(el.type)) return null
  return el
}

// Scroll just the editor, never the whole page or the textarea's internal caret.
function revealField() {
  const field = activeField()
  const pane = field?.closest<HTMLElement>('.section-body')
  if (!field || !pane || !window.matchMedia?.(compactScreen).matches) return
  const view = window.visualViewport
  const bounds = pane.getBoundingClientRect()
  const rect = field.getBoundingClientRect()
  const top = Math.max(bounds.top, view?.offsetTop ?? 0) + 8
  const bottom = Math.min(bounds.bottom, view ? view.offsetTop + view.height : innerHeight) - 8
  const label = field.closest('.memo-body')?.getBoundingClientRect()
  const start = label && rect.bottom - label.top <= bottom - top ? label.top : rect.top
  if (bottom > top && (start < top || rect.bottom > bottom)) {
    pane.scrollTop += start - top - Math.max(0, (bottom - top - (rect.bottom - start)) / 2)
  }
}

export function useMobileFocus() {
  const [section, setSection] = useState<string | null>(null)

  useEffect(() => {
    const view = window.visualViewport
    const visibleHeight = () => Math.min(innerHeight, view?.height ?? innerHeight)
    let baseline = visibleHeight()
    let width = innerWidth
    let frame = 0
    let restore = 0
    let keyboardOpen = false
    const editor = document.querySelector<HTMLElement>('.editor-theme-root')

    const update = () => {
      const height = visibleHeight()
      const field = activeField()
      const compact = window.matchMedia?.(compactScreen).matches
      if (!compact || Math.abs(innerWidth - width) > 60) {
        width = innerWidth
        baseline = height
        keyboardOpen = false
      }
      // A browser toolbar or pinch zoom alone must not start focus mode.
      if ((view?.scale ?? 1) === 1) {
        baseline = Math.max(baseline, height)
        keyboardOpen = compact && baseline - height >= (keyboardOpen ? 80 : 120)
        if (!keyboardOpen && !field) baseline = height
      }
      if (keyboardOpen && field) {
        editor?.style.setProperty('--typing-height', height + 'px')
      } else {
        editor?.style.removeProperty('--typing-height')
      }
      if (!keyboardOpen || !compact) {
        setSection(null)
      } else if (field) {
        setSection(field.closest<HTMLElement>('[data-section-label]')?.dataset.sectionLabel || 'ページ調整')
      }
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(revealField)
    }
    const onFocus = () => {
      if (!activeField()) return
      window.clearTimeout(restore)
      update()
    }
    const onBlur = () => {
      // Gboard briefly blurs the old field while moving to another input.
      window.clearTimeout(restore)
      restore = window.setTimeout(() => {
        if (!activeField()) setSection(null)
      }, 180)
    }
    document.addEventListener('focusin', onFocus)
    document.addEventListener('focusout', onBlur)
    window.addEventListener('resize', update)
    view?.addEventListener('resize', update)
    return () => {
      editor?.style.removeProperty('--typing-height')
      document.removeEventListener('focusin', onFocus)
      document.removeEventListener('focusout', onBlur)
      window.removeEventListener('resize', update)
      view?.removeEventListener('resize', update)
      cancelAnimationFrame(frame)
      window.clearTimeout(restore)
    }
  }, [])

  useLayoutEffect(() => {
    revealField()
  }, [section])

  function finishEditing() {
    activeField()?.blur()
    setSection(null)
  }

  return { section, finishEditing }
}
