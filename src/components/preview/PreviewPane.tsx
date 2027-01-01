import { useEffect, useRef, useState } from 'react'
import {
  AlertTriangle,
  BookOpen,
  Columns2,
  FileText,
  ListOrdered,
  Sparkles,
  ZoomIn,
} from 'lucide-react'
import type {
  BulletinDocument,
  EditorSectionId,
  PageKey,
  PageMeasurement,
  PreviewMode,
} from '../../types/bulletin'
import { getFontOption } from '../../utils/fonts'
import { loadPreviewZoom, savePreviewZoom, UI_STORAGE_PREFIX } from '../../utils/uiStorage'
import { A5PageFrame, type PageDOMRefs } from './A5PageFrame'
import { Page1Preview } from './Page1Preview'
import { Page2Preview } from './Page2Preview'
import { Page3Preview } from './Page3Preview'
import { Page4Preview } from './Page4Preview'

const PX_PER_MM = 96 / 25.4
const A5_W_PX = 148.5 * PX_PER_MM
const A5_H_PX = 210 * PX_PER_MM

const PAGE_LABELS: Record<PageKey, string> = {
  page1: '1面（表紙・礼拝式順）',
  page2: '2面（集会予定・お知らせ前半）',
  page3: '3面（お知らせ後半・記念日・報告）',
  page4: '4面（裏表紙・次週予告・説教メモ）',
}

interface PreviewPaneProps {
  doc: BulletinDocument
  activePage: PageKey
  previewMode: PreviewMode
  tabScrollSeq: number
  onPreviewModeChange: (mode: PreviewMode) => void
  onSelectPage: (page: PageKey) => void
  onSelectSection: (page: PageKey, sectionId: EditorSectionId) => void
  measurements: Partial<Record<PageKey, PageMeasurement>>
  onRegisterRefs: (pageKey: PageKey, refs: PageDOMRefs | null) => void
  onMeasure: (pageKey: PageKey, measurement: PageMeasurement) => void
  onAutoFit: (pageKey: PageKey) => void
  selectedPageImage?: { page: 'page2' | 'page3'; id: string } | null
  onSelectPageImage?: (
    selection: { page: 'page2' | 'page3'; id: string } | null,
  ) => void
  onMovePageImage?: (
    page: 'page2' | 'page3',
    id: string,
    pos: { x: number; y: number },
  ) => void
}

export function PreviewPane({
  doc,
  activePage,
  previewMode,
  tabScrollSeq,
  onPreviewModeChange,
  onSelectPage,
  onSelectSection,
  measurements,
  onRegisterRefs,
  onMeasure,
  onAutoFit,
  selectedPageImage = null,
  onSelectPageImage,
  onMovePageImage,
}: PreviewPaneProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const pageAnchorRefs = useRef<Partial<Record<PageKey, HTMLDivElement | null>>>({})
  const sheet1Ref = useRef<HTMLDivElement | null>(null)
  const sheet2Ref = useRef<HTMLDivElement | null>(null)

  const artKey = UI_STORAGE_PREFIX + 'preview-art:v1'
  const [showArt, setShowArt] = useState(() => {
    try { return localStorage.getItem(artKey) !== 'off' }
    catch { return true }
  })
  const [containerWidth, setContainerWidth] = useState(720)
  const [zoomSetting, setZoomSetting] = useState<'auto' | number>(() =>
    loadPreviewZoom(),
  )

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    let rafId: number | null = null
    let pendingWidth: number | null = null
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const nextWidth = entry.contentRect.width
        if (nextWidth > 0) {
          pendingWidth = nextWidth
        }
      }
      if (pendingWidth === null || rafId !== null) return
      rafId = window.requestAnimationFrame(() => {
        rafId = null
        const width = pendingWidth
        pendingWidth = null
        if (width !== null && width > 0) {
          setContainerWidth((prev) => (Math.abs(prev - width) >= 2 ? width : prev))
        }
      })
    })
    ro.observe(el)
    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId)
        rafId = null
      }
      ro.disconnect()
    }
  }, [])

  // Sync scroll position when left page tabs are clicked in sequential or imposition mode
  useEffect(() => {
    if (tabScrollSeq === 0) return
    const container = containerRef.current
    if (!container) return
    const target =
      previewMode === 'sequential'
        ? pageAnchorRefs.current[activePage]
        : previewMode === 'imposition'
          ? activePage === 'page1' || activePage === 'page4'
            ? sheet1Ref.current
            : sheet2Ref.current
          : null
    if (!target) return
    const containerRect = container.getBoundingClientRect()
    const targetRect = target.getBoundingClientRect()
    const targetTop = Math.max(
      0,
      container.scrollTop + (targetRect.top - containerRect.top) - 16,
    )
    if (typeof container.scrollTo === 'function') {
      container.scrollTo({ top: targetTop, behavior: 'smooth' })
    } else {
      container.scrollTop = targetTop
    }
  }, [activePage, previewMode, tabScrollSeq])

  const autoScale =
    previewMode === 'imposition'
      ? Math.min(0.95, Math.max(0.25, (containerWidth - 40) / (A5_W_PX * 2 + 4)))
      : previewMode === 'single'
        ? Math.min(1.08, Math.max(0.45, (containerWidth - 48) / A5_W_PX))
        : Math.min(1.0, Math.max(0.45, (containerWidth - 48) / A5_W_PX))

  const scale = zoomSetting === 'auto' ? autoScale : zoomSetting
  const fontOption = getFontOption(doc.fontFamily)

  const renderPageContent = (pageKey: PageKey) => {
    switch (pageKey) {
      case 'page1':
        return <Page1Preview doc={doc} onSelectSection={onSelectSection} />
      case 'page2':
        return <Page2Preview doc={doc} onSelectSection={onSelectSection} />
      case 'page3':
        return <Page3Preview doc={doc} onSelectSection={onSelectSection} />
      case 'page4':
        return <Page4Preview doc={doc} onSelectSection={onSelectSection} />
    }
  }

  const renderSingleA5 = (pageKey: PageKey, highlightRing = false) => {
    const isImagePage = pageKey === 'page2' || pageKey === 'page3'
    const pageImages = isImagePage ? doc[pageKey].pageImages : undefined
    const selectedImageId =
      isImagePage && selectedPageImage?.page === pageKey
        ? selectedPageImage.id
        : null

    return (
      <div
        style={{
          width: `${A5_W_PX * scale}px`,
          height: `${A5_H_PX * scale}px`,
        }}
        className={`relative shrink-0 overflow-hidden overflow-clip bg-white shadow-md transition-shadow ${
          highlightRing
            ? 'ring-2 ring-[var(--theme-accent)]'
            : 'ring-1 ring-[var(--theme-border)]'
        }`}
      >
        <div
          style={{
            width: `${A5_W_PX}px`,
            height: `${A5_H_PX}px`,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
          }}
        >
          <A5PageFrame
            key={pageKey}
            pageKey={pageKey}
            density={doc.density[pageKey]}
            fontOption={fontOption}
            measurement={measurements[pageKey]}
            onRegisterRefs={onRegisterRefs}
            onMeasure={onMeasure}
            pageImages={pageImages}
            selectedImageId={selectedImageId}
            onSelectImage={
              isImagePage && onSelectPageImage
                ? (id) =>
                    onSelectPageImage(id ? { page: pageKey, id } : null)
                : undefined
            }
            onMoveImage={
              isImagePage && onMovePageImage
                ? (id, pos) => onMovePageImage(pageKey, id, pos)
                : undefined
            }
          >
            {renderPageContent(pageKey)}
          </A5PageFrame>
        </div>
      </div>
    )
  }

  const renderPageToolbar = (pageKey: PageKey) => {
    const m = measurements[pageKey]
    const pct = m ? Math.round(m.occupancy * 100) : null
    const isOverflow = Boolean(m?.isOverflowing)
    const isActive = activePage === pageKey

    return (
      <div className="sheet-tools mb-1.5 flex w-full items-center justify-between gap-2 text-xs">
        <button
          type="button"
          onClick={() => onSelectPage(pageKey)}
          className={`flex cursor-pointer items-center gap-1.5 rounded-md px-2 py-1 font-semibold transition ${
            isActive
              ? 'bg-[var(--theme-primary)] text-[var(--theme-primary-text)]'
              : 'bg-[var(--theme-bg-surface)] text-[var(--theme-text-main)] ring-1 ring-[var(--theme-border)] hover:bg-[var(--theme-bg-subtle)]'
          }`}
        >
          <span>{PAGE_LABELS[pageKey]}</span>
        </button>

        <div className="flex items-center gap-1.5">
          {pct !== null && (
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                isOverflow
                  ? 'bg-red-100 text-red-700 ring-1 ring-red-300'
                  : 'bg-slate-200 text-slate-700'
              }`}
            >
              {isOverflow && <AlertTriangle className="h-3 w-3" />}
              {pct}%
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              onSelectPage(pageKey)
              onAutoFit(pageKey)
            }}
            className="inline-flex cursor-pointer items-center gap-1 rounded-[var(--md-sys-shape-corner-full)] border border-transparent bg-[var(--md-sys-color-primary-container)] px-2.5 py-1 text-[11px] font-semibold text-[var(--md-sys-color-on-primary-container)] transition hover:brightness-95"
            title="文字サイズ・字間・横幅はそのままに、行間と間隔のみを自動調整します"
          >
            <Sparkles className="h-3 w-3" />
            自動調整
          </button>
        </div>
      </div>
    )
  }

  const renderImpositionSheet = (
    title: string,
    leftKey: PageKey,
    rightKey: PageKey,
    sheetRef: React.RefObject<HTMLDivElement | null>,
  ) => {
    const leftM = measurements[leftKey]
    const rightM = measurements[rightKey]

    return (
      <div ref={sheetRef} className="sheet-pair flex flex-col items-center scroll-mt-4">
        <div className="mb-2 flex w-full max-w-full flex-wrap items-center justify-between gap-2 px-1 text-xs">
          <div className="flex items-center gap-2 font-bold text-[var(--theme-text-main)]">
            <BookOpen className="h-3.5 w-3.5 text-[var(--theme-primary)]" />
            <span>{title}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {([leftKey, rightKey] as PageKey[]).map((pk) => {
              const m = measurements[pk]
              const pct = m ? Math.round(m.occupancy * 100) : null
              const over = Boolean(m?.isOverflowing)
              return (
                <div key={pk} className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onSelectPage(pk)}
                    className={`cursor-pointer rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                      activePage === pk
                        ? 'bg-[var(--theme-primary)] text-[var(--theme-primary-text)]'
                        : 'bg-[var(--theme-bg-surface)] text-[var(--theme-text-main)] ring-1 ring-[var(--theme-border)] hover:bg-[var(--theme-bg-subtle)]'
                    }`}
                  >
                    {pk.replace('page', '')}面
                    {pct !== null ? ` (${pct}%)` : ''}
                  </button>
                  <button
                    type="button"
                    onClick={() => onAutoFit(pk)}
                    className={`cursor-pointer rounded px-1.5 py-0.5 text-[11px] font-semibold transition ${
                      over
                        ? 'bg-[var(--theme-danger)] text-white hover:bg-red-700'
                        : 'bg-[var(--theme-primary-soft)] text-[var(--theme-primary)] ring-1 ring-[var(--theme-border)] hover:border-[var(--theme-accent)]'
                    }`}
                    title={`${pk.replace('page', '')}面: 文字サイズ・字間・横幅はそのままに、行間と間隔のみを自動調整します`}
                  >
                    自動
                  </button>
                </div>
              )
            })}
          </div>
        </div>

        <div className="relative flex bg-white shadow-lg ring-1 ring-[var(--theme-border)]">
          {renderSingleA5(leftKey, activePage === leftKey)}
          {/* Center fold line indicator */}
          <div className="pointer-events-none relative z-10 w-0 border-l border-dashed border-[var(--theme-accent)]">
            <span className="absolute top-2 -left-3 rounded bg-[var(--theme-primary-soft)] px-1 text-[9px] font-semibold text-[var(--theme-accent-text)] ring-1 ring-[var(--theme-accent)]">
              折線
            </span>
          </div>
          {renderSingleA5(rightKey, activePage === rightKey)}
        </div>

        {(leftM?.isOverflowing || rightM?.isOverflowing) && (
          <p className="mt-1.5 text-xs font-semibold text-red-600">
            ※ 赤枠のページがA5サイズから溢れています（「自動」ボタンまたは左ペインで調整してください）
          </p>
        )}
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col bg-[var(--md-sys-color-surface-container)]">
      {/* Preview Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--md-sys-outline-hairline)] bg-[var(--md-sys-color-surface-container-low)] px-3 py-2">
        <div
          role="tablist"
          aria-label="プレビュー表示モード"
          className="flex items-center gap-1 rounded-[var(--md-sys-shape-corner-full)] bg-[var(--md-sys-color-surface-container-high)] p-0.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={previewMode === 'single'}
            onClick={() => onPreviewModeChange('single')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--md-sys-shape-corner-full)] px-2.5 py-1 text-xs font-semibold transition ${
              previewMode === 'single'
                ? 'bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-primary)] shadow-[var(--md-sys-elevation-level1)]'
                : 'text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-state-hover-on-surface)] hover:text-[var(--md-sys-color-on-surface)]'
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            1ページ
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={previewMode === 'sequential'}
            onClick={() => onPreviewModeChange('sequential')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--md-sys-shape-corner-full)] px-2.5 py-1 text-xs font-semibold transition ${
              previewMode === 'sequential'
                ? 'bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-primary)] shadow-[var(--md-sys-elevation-level1)]'
                : 'text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-state-hover-on-surface)] hover:text-[var(--md-sys-color-on-surface)]'
            }`}
          >
            <ListOrdered className="h-3.5 w-3.5" />
            全体スクロール
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={previewMode === 'imposition'}
            onClick={() => onPreviewModeChange('imposition')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--md-sys-shape-corner-full)] px-2.5 py-1 text-xs font-semibold transition ${
              previewMode === 'imposition'
                ? 'bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-primary)] shadow-[var(--md-sys-elevation-level1)]'
                : 'text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-state-hover-on-surface)] hover:text-[var(--md-sys-color-on-surface)]'
            }`}
          >
            <Columns2 className="h-3.5 w-3.5" />
            2ページ見開き
          </button>
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden text-[11px] text-slate-500 xl:inline">
            ブロックをクリックで左側の編集欄へジャンプ
          </span>
          <button
            type="button"
            aria-pressed={showArt}
            title="プレビューの背景イラストを切り替えます（印刷には反映されません）"
            onClick={() => {
              setShowArt(!showArt)
              try { localStorage.setItem(artKey, showArt ? 'off' : 'on') }
              catch { /* Still usable when browser storage is disabled. */ }
            }}
            className="shrink-0 cursor-pointer rounded-[var(--md-sys-shape-corner-full)] border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] px-2.5 py-1 text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] transition hover:bg-[var(--md-sys-state-hover-primary)] aria-pressed:border-[var(--md-sys-color-primary)] aria-pressed:bg-[var(--md-sys-color-primary-container)] aria-pressed:text-[var(--md-sys-color-on-primary-container)]"
          >
            背景 {showArt ? 'ON' : 'OFF'}
          </button>
          <div className="flex items-center gap-1 text-xs text-[var(--md-sys-color-on-surface-variant)]">
            <ZoomIn className="h-3.5 w-3.5" />
            <select
              aria-label="プレビュー拡大率"
              value={zoomSetting === 'auto' ? 'auto' : String(zoomSetting)}
              onChange={(e) => {
                const v = e.target.value
                const next = v === 'auto' ? 'auto' : parseFloat(v)
                setZoomSetting(next)
                savePreviewZoom(next)
              }}
              className="cursor-pointer rounded-[var(--md-sys-shape-corner-small)] border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] px-2 py-1 text-xs font-medium text-[var(--md-sys-color-on-surface)] transition hover:border-[var(--md-sys-color-outline)] focus:border-[var(--md-sys-color-primary)] focus:ring-2 focus:ring-[var(--md-sys-focus-ring)] focus:outline-none"
            >
              <option value="auto">
                自動 ({Math.round(autoScale * 100)}%)
              </option>
              <option value="0.6">60%</option>
              <option value="0.75">75%</option>
              <option value="0.9">90%</option>
              <option value="1">100%</option>
              <option value="1.1">110%</option>
            </select>
          </div>
        </div>
      </div>

      {/* Scrollable Preview Canvas */}
      <div
        ref={containerRef}
        data-art={showArt ? previewMode : undefined}
        className={`preview-canvas flex-1 overflow-y-auto px-4 py-5 ${
          zoomSetting === 'auto' ? 'overflow-x-hidden' : 'overflow-x-auto'
        }`}
      >
        {previewMode === 'single' ? (
          <div className="mx-auto flex flex-col items-center">
            <div
              style={{ width: `${A5_W_PX * scale}px` }}
              className="flex flex-col"
            >
              {renderPageToolbar(activePage)}
              {renderSingleA5(activePage)}
            </div>
          </div>
        ) : previewMode === 'sequential' ? (
          <div className="mx-auto flex flex-col items-center gap-6">
            {(['page1', 'page2', 'page3', 'page4'] as PageKey[]).map((pk) => (
              <div
                key={pk}
                ref={(el) => {
                  pageAnchorRefs.current[pk] = el
                }}
                style={{ width: `${A5_W_PX * scale}px` }}
                className="flex scroll-mt-4 flex-col"
              >
                {renderPageToolbar(pk)}
                {renderSingleA5(pk, activePage === pk)}
              </div>
            ))}
          </div>
        ) : (
          <div className="mx-auto flex flex-col items-center gap-8">
            {renderImpositionSheet(
              '1枚目（表面・外側）：左＝4面（裏表紙） ／ 右＝1面（表紙）',
              'page4',
              'page1',
              sheet1Ref,
            )}
            {renderImpositionSheet(
              '2枚目（裏面・内側）：左＝2面（中面左） ／ 右＝3面（中面右）',
              'page2',
              'page3',
              sheet2Ref,
            )}
          </div>
        )}
      </div>
    </div>
  )
}
