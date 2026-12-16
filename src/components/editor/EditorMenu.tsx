import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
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
}>({ active: null, viewMode: 'focus' })

export function EditorMenu({
  initial,
  items,
  expandRequest,
  pageControls,
  children,
}: EditorMenuProps) {
  const [active, setActive] = useState(initial)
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
    setViewMode(next)
    saveEditorViewMode(next)
    window.dispatchEvent(
      new CustomEvent<EditorViewMode>(EDITOR_VIEW_MODE_EVENT, { detail: next }),
    )
  }

  const select = (id: EditorSectionId) => {
    setActive(id)
    if (viewMode === 'all') {
      window.requestAnimationFrame(() => {
        const panel = document.getElementById(`panel-${id}`)
        panel?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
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

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-slate-100/80 px-2 py-0.5">
        <span className="text-[11px] font-semibold text-slate-600">
          セクション切替
        </span>
        <div
          role="group"
          aria-label="表示モード切替"
          className="inline-flex rounded-md border border-slate-200 bg-white p-px text-[11px]"
        >
          <button
            type="button"
            aria-pressed={viewMode === 'focus'}
            onClick={() => changeViewMode('focus')}
            className={`min-h-6 cursor-pointer rounded px-2 font-medium transition ${
              viewMode === 'focus'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            1項目ずつ
          </button>
          <button
            type="button"
            aria-pressed={viewMode === 'all'}
            onClick={() => changeViewMode('all')}
            className={`min-h-6 cursor-pointer rounded px-2 font-medium transition ${
              viewMode === 'all'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            すべて表示
          </button>
        </div>
      </div>

      <nav
        aria-label="編集メニュー"
        className="@container flex max-h-[34%] shrink-0 flex-wrap gap-x-0.75 gap-y-1 overflow-y-auto border-b border-slate-200 bg-slate-50 p-1"
      >
        {items.map(({ id, title, help, summary }) => (
          <button
            key={id}
            type="button"
            aria-label={title}
            title={help}
            aria-current={active === id ? 'true' : undefined}
            aria-controls={`panel-${id}`}
            aria-expanded={viewMode === 'all' || active === id}
            aria-describedby={summary ? `help-${id} summary-${id}` : `help-${id}`}
            onClick={() => select(id)}
            className={`inline-flex min-h-7 min-w-0 max-w-full shrink-0 cursor-pointer items-center gap-0.5 rounded-full border px-1 text-[11px] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-600 ${
              active === id
                ? 'border-indigo-600 bg-indigo-600 text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:bg-indigo-50'
            }`}
          >
            <span className="shrink-0 font-semibold">{title}</span>
            {summary && (
              <span
                id={`summary-${id}`}
                title={typeof summary === 'string' ? summary : undefined}
                className={`min-w-0 max-w-18 @min-[460px]:max-w-24 truncate rounded-full px-0.5 text-[10px] tabular-nums ${
                  active === id
                    ? 'bg-indigo-50 text-indigo-800'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {summary}
              </span>
            )}
            <span id={`help-${id}`} className="sr-only">
              {help}
            </span>
          </button>
        ))}
      </nav>

      {/* The existing jump target is the viewport so tall forms start at the top. */}
      <div
        ref={body}
        id={`editor-section-${active}`}
        className={`min-h-0 flex-1 overflow-y-auto p-3.5 ${viewMode === 'all' ? 'space-y-3.5' : ''}`}
      >
        {pageControls && <div ref={controls} className="mb-3.5">{pageControls}</div>}
        <ActiveSection.Provider value={{ active, viewMode }}>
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
  const { active, viewMode } = useContext(ActiveSection)
  return (
    <section
      id={`panel-${sectionId}`}
      data-editor-section={sectionId}
      hidden={viewMode !== 'all' && active !== sectionId}
      className={className}
    >
      {children}
    </section>
  )
}
