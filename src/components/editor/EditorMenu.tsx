import {
  createContext,
  isValidElement,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import { ChevronDown, List } from 'lucide-react'
import type { EditorSectionId } from '../../types/bulletin'
import {
  loadEditorViewMode,
  saveEditorViewMode,
  type EditorViewMode,
} from '../../utils/uiStorage'

interface MenuItem {
  id: EditorSectionId
  title: string
  help: string
  summary?: ReactNode
}

interface EditorMenuProps {
  initial: EditorSectionId
  items: MenuItem[]
  expandRequest?: { sectionId: EditorSectionId; seq: number } | null
  pageControls?: ReactNode
  children: ReactNode
}

const EDITOR_VIEW_MODE_EVENT = 'tottori-editor-view-mode-change'

const ActiveSection = createContext<{
  active: EditorSectionId | null
  viewMode: EditorViewMode
  items: MenuItem[]
}>({ active: null, viewMode: 'focus', items: [] })

function extractSummaryText(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') {
    return ''
  }
  if (typeof node === 'string' || typeof node === 'number') {
    return String(node)
  }
  if (Array.isArray(node)) {
    return node.map(extractSummaryText).join('')
  }
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return extractSummaryText(node.props.children)
  }
  return ''
}

export function EditorMenu({
  initial,
  items,
  expandRequest,
  pageControls,
  children,
}: EditorMenuProps) {
  const [active, setActive] = useState(initial)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuId = useId()
  const toggle = useRef<HTMLButtonElement>(null)
  const menuRegion = useRef<HTMLDivElement>(null)
  const navRef = useRef<HTMLElement>(null)
  const [viewMode, setViewMode] = useState<EditorViewMode>(() =>
    loadEditorViewMode(),
  )
  const body = useRef<HTMLDivElement>(null)
  const controls = useRef<HTMLDivElement>(null)
  const request = items.some(({ id }) => id === expandRequest?.sectionId)
    ? expandRequest
    : null

  useEffect(() => {
    const handleSync = (e: Event) => {
      const next = (e as CustomEvent<EditorViewMode>).detail
      if (next === 'focus' || next === 'all') {
        setViewMode(next)
      }
    }
    window.addEventListener(EDITOR_VIEW_MODE_EVENT, handleSync)
    return () => window.removeEventListener(EDITOR_VIEW_MODE_EVENT, handleSync)
  }, [])

  const changeViewMode = (next: EditorViewMode) => {
    setMenuOpen(false)
    setViewMode(next)
    saveEditorViewMode(next)
    window.dispatchEvent(
      new CustomEvent<EditorViewMode>(EDITOR_VIEW_MODE_EVENT, { detail: next }),
    )
  }

  const closeMenu = (restoreFocus = false) => {
    setMenuOpen(false)
    if (restoreFocus) {
      toggle.current?.focus({ preventScroll: true })
    }
  }

  useEffect(() => {
    if (!menuOpen) return
    const handlePointerDown = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !menuRegion.current?.contains(event.target)
      ) {
        setMenuOpen(false)
      }
    }
    const handleFocusIn = (event: FocusEvent) => {
      if (
        event.target instanceof Node &&
        !menuRegion.current?.contains(event.target)
      ) {
        setMenuOpen(false)
      }
    }
    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('focusin', handleFocusIn)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('focusin', handleFocusIn)
    }
  }, [menuOpen])

  const select = (id: EditorSectionId) => {
    setMenuOpen(false)
    setActive(id)
    if (viewMode === 'all') {
      window.requestAnimationFrame(() => {
        const pane = body.current
        const panel = document.getElementById(`panel-${id}`)
        if (pane && panel) {
          const paneRect = pane.getBoundingClientRect()
          const panelRect = panel.getBoundingClientRect()
          const targetTop = Math.max(
            0,
            pane.scrollTop + (panelRect.top - paneRect.top) - 14,
          )
          if (typeof pane.scrollTo === 'function') {
            pane.scrollTo({ top: targetTop, behavior: 'smooth' })
          } else {
            pane.scrollTop = targetTop
          }
        }
      })
      return
    }
    const pane = body.current
    if (!pane) return
    // Keep the chosen form in view even with page-wide adjustments expanded.
    const height = controls.current?.offsetHeight ?? 0
    pane.scrollTop = height > pane.clientHeight / 2 ? height : 0
  }

  useLayoutEffect(() => {
    if (request) select(request.sectionId)
  }, [request])

  const focusCardByIndex = (index: number) => {
    const buttons = Array.from(
      navRef.current?.querySelectorAll<HTMLButtonElement>('button') ?? [],
    )
    if (buttons.length === 0) return
    const clamped = Math.max(0, Math.min(buttons.length - 1, index))
    buttons[clamped]?.focus()
  }

  const handleTriggerKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowDown' && !menuOpen) {
      e.preventDefault()
      setMenuOpen(true)
      const activeIdx = Math.max(
        0,
        items.findIndex((item) => item.id === active),
      )
      window.requestAnimationFrame(() => focusCardByIndex(activeIdx))
    }
  }

  const handleNavKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    const buttons = Array.from(
      navRef.current?.querySelectorAll<HTMLButtonElement>('button') ?? [],
    )
    if (buttons.length === 0) return
    const currentIndex = buttons.indexOf(
      document.activeElement as HTMLButtonElement,
    )
    if (currentIndex === -1) return

    let nextIndex: number | null = null
    switch (e.key) {
      case 'ArrowRight':
        nextIndex = Math.min(buttons.length - 1, currentIndex + 1)
        break
      case 'ArrowLeft':
        nextIndex = Math.max(0, currentIndex - 1)
        break
      case 'ArrowDown':
        nextIndex = Math.min(buttons.length - 1, currentIndex + 2)
        break
      case 'ArrowUp':
        nextIndex = Math.max(0, currentIndex - 2)
        break
      case 'Home':
        nextIndex = 0
        break
      case 'End':
        nextIndex = buttons.length - 1
        break
      default:
        break
    }

    if (nextIndex !== null) {
      e.preventDefault()
      buttons[nextIndex]?.focus()
    }
  }

  const activeItem = items.find((item) => item.id === active) ?? items[0]
  const activeSummaryText = activeItem
    ? extractSummaryText(activeItem.summary).trim()
    : ''
  const activeTooltip = activeItem
    ? activeSummaryText
      ? `${activeItem.title}（${activeSummaryText}）— ${activeItem.help}`
      : `${activeItem.title} — ${activeItem.help}`
    : undefined

  return (
    <div
      className="section-editor flex h-full min-h-0 flex-col"
      data-open={menuOpen}
    >
      <div
        ref={menuRegion}
        className="section-menu-region relative shrink-0"
        onKeyDown={(e) => {
          if (e.key === 'Escape' && menuOpen) {
            e.preventDefault()
            e.stopPropagation()
            closeMenu(true)
          }
        }}
      >
        <div className="section-bar flex items-center justify-between gap-1.5 border-b border-[var(--md-sys-outline-hairline)] bg-[var(--md-sys-color-surface-container-low)] px-2 py-1">
          <button
            ref={toggle}
            type="button"
            aria-expanded={menuOpen}
            aria-controls={menuId}
            aria-haspopup="true"
            title={activeTooltip}
            onClick={() => setMenuOpen((open) => !open)}
            onKeyDown={handleTriggerKeyDown}
            className="section-picker flex h-7 min-w-0 flex-1 cursor-pointer items-center gap-1.5 rounded-[var(--md-sys-shape-corner-small)] border border-[var(--md-sys-outline-soft)] bg-[var(--md-sys-color-surface-container-lowest)] px-2 text-xs transition hover:border-[var(--theme-accent)] hover:bg-[var(--md-sys-state-hover-primary)]"
          >
            <span className="sr-only">セクション切替：</span>
            <List
              className="h-3.5 w-3.5 shrink-0 text-[var(--theme-primary)]"
              aria-hidden="true"
            />
            <span className="min-w-0 truncate font-bold text-[var(--md-sys-color-on-surface)]">
              {activeItem?.title}
            </span>
            {activeSummaryText && (
              <span className="picker-summary max-w-[44%] shrink truncate rounded-[var(--md-sys-shape-corner-full)] bg-[var(--md-sys-color-surface-container-high)] px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-[var(--md-sys-color-on-surface-variant)]">
                {activeSummaryText}
              </span>
            )}
            <ChevronDown
              className={`ml-auto h-3.5 w-3.5 shrink-0 text-[var(--md-sys-color-on-surface-variant)] transition-transform duration-150 ${
                menuOpen ? 'rotate-180 text-[var(--md-sys-color-primary)]' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          <div
            id={`${menuId}-mode`}
            role="group"
            aria-label="表示モード切替"
            className="inline-flex shrink-0 rounded-[var(--md-sys-shape-corner-full)] bg-[var(--md-sys-color-surface-container-high)] p-0.5 text-[11px]"
          >
            <button
              type="button"
              aria-pressed={viewMode === 'focus'}
              onClick={() => changeViewMode('focus')}
              className={`min-h-6 cursor-pointer rounded-[var(--md-sys-shape-corner-full)] px-2.5 font-semibold whitespace-nowrap transition ${
                viewMode === 'focus'
                  ? 'bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-primary)] shadow-[var(--md-sys-elevation-level1)]'
                  : 'text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-state-hover-on-surface)] hover:text-[var(--md-sys-color-on-surface)]'
              }`}
            >
              1項目ずつ
            </button>
            <button
              type="button"
              aria-pressed={viewMode === 'all'}
              onClick={() => changeViewMode('all')}
              className={`min-h-6 cursor-pointer rounded-[var(--md-sys-shape-corner-full)] px-2.5 font-semibold whitespace-nowrap transition ${
                viewMode === 'all'
                  ? 'bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-primary)] shadow-[var(--md-sys-elevation-level1)]'
                  : 'text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-state-hover-on-surface)] hover:text-[var(--md-sys-color-on-surface)]'
              }`}
            >
              すべて表示
            </button>
          </div>
        </div>

        <nav
          ref={navRef}
          id={menuId}
          aria-label="編集メニュー"
          onKeyDown={handleNavKeyDown}
          className="section-popover absolute top-full right-2 left-2 z-40 mt-1 grid max-h-[min(60vh,360px)] grid-cols-2 gap-1.5 overflow-y-auto overscroll-contain rounded-[var(--md-sys-shape-corner-medium)] border border-[var(--md-sys-outline-soft)] bg-[var(--md-sys-color-surface-container-low)] p-2 shadow-[var(--md-sys-elevation-level3)]"
        >
          {items.map(({ id, title, help, summary }) => {
            const isActive = active === id
            const summaryStr = extractSummaryText(summary).trim()
            const isMutedStatus =
              summaryStr === '非表示' || summaryStr === '未入力'
            return (
              <button
                key={id}
                type="button"
                aria-label={title}
                title={help}
                aria-current={isActive ? 'true' : undefined}
                aria-controls={`panel-${id}`}
                aria-expanded={viewMode === 'all' || isActive}
                aria-describedby={
                  summary ? `help-${id} summary-${id}` : `help-${id}`
                }
                onClick={() => {
                  select(id)
                  toggle.current?.focus({ preventScroll: true })
                }}
                className={`flex min-h-9 min-w-0 cursor-pointer items-center justify-between gap-1.5 rounded-[var(--md-sys-shape-corner-small)] border px-2.5 py-1.5 text-left text-[11.5px] transition ${
                  isActive
                    ? 'border-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]'
                    : 'border-[var(--md-sys-outline-hairline)] bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] hover:border-[var(--theme-accent)] hover:bg-[var(--md-sys-state-hover-primary)]'
                }`}
              >
                <span className="min-w-0 flex-1 truncate font-semibold">
                  {title}
                </span>
                {summary && (
                  <span
                    id={`summary-${id}`}
                    title={
                      typeof summary === 'string'
                        ? summary
                        : summaryStr || undefined
                    }
                    className={`max-w-[48%] shrink-0 truncate rounded-full px-1.5 py-0.5 text-[10px] font-medium tabular-nums ${
                      isActive
                        ? 'bg-[var(--theme-primary)] text-[var(--theme-primary-text)]'
                        : isMutedStatus
                          ? 'bg-[var(--theme-bg-subtle)] text-[var(--desk-muted,var(--theme-text-main))] opacity-75'
                          : 'bg-[var(--theme-bg-subtle)] text-[var(--desk-muted,var(--theme-text-main))]'
                    }`}
                  >
                    {summary}
                  </span>
                )}
                <span id={`help-${id}`} className="sr-only">
                  {help}
                </span>
              </button>
            )
          })}
        </nav>
      </div>

      {/* The existing jump target is the viewport so tall forms start at the top. */}
      <div
        ref={body}
        id={`editor-section-${active}`}
        className={`section-body min-h-0 flex-1 overflow-y-auto p-3.5 ${viewMode === 'all' ? 'space-y-3.5' : ''}`}
      >
        {pageControls && (
          <div ref={controls} className="section-controls mb-3.5">
            {pageControls}
          </div>
        )}
        <ActiveSection.Provider value={{ active, viewMode, items }}>
          {children}
        </ActiveSection.Provider>
      </div>
    </div>
  )
}

// Keep draft inputs and nested controls mounted across menu changes.
export function EditorSection({
  sectionId,
  className,
  children,
}: {
  sectionId: EditorSectionId
  className: string
  children: ReactNode
}) {
  const { active, viewMode, items } = useContext(ActiveSection)
  return (
    <section
      id={`panel-${sectionId}`}
      data-editor-section={sectionId}
      data-section-label={items.find(item => item.id === sectionId)?.title}
      hidden={viewMode !== 'all' && active !== sectionId}
      className={`scroll-mt-3.5 ${className}`}
    >
      {children}
    </section>
  )
}
