import { useEffect, useRef, useState } from 'react'
import {
  AlertTriangle,
  BookOpen,
  Columns2,
  ListOrdered,
  Sparkles,
  ZoomIn,
} from 'lucide-react'
import type {
  BulletinDocument,
  PageKey,
  PageMeasurement,
  PreviewMode,
} from '../../types/bulletin'
import { getFontOption } from '../../utils/fonts'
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
  onPreviewModeChange: (mode: PreviewMode) => void
  onSelectPage: (page: PageKey) => void
  measurements: Partial<Record<PageKey, PageMeasurement>>
  onRegisterRefs: (pageKey: PageKey, refs: PageDOMRefs | null) => void
  onMeasure: (pageKey: PageKey, measurement: PageMeasurement) => void
  onAutoFit: (pageKey: PageKey) => void
}

export function PreviewPane({
  doc,
  activePage,
  previewMode,
  onPreviewModeChange,
  onSelectPage,
  measurements,
  onRegisterRefs,
  onMeasure,
  onAutoFit,
}: PreviewPaneProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [containerWidth, setContainerWidth] = useState(720)
  const [zoomSetting, setZoomSetting] = useState<'auto' | number>('auto')

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setContainerWidth(entry.contentRect.width)
      }
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const autoScale =
    previewMode === 'imposition'
      ? Math.min(0.92, Math.max(0.42, (containerWidth - 64) / (A5_W_PX * 2 + 12)))
      : Math.min(1.0, Math.max(0.55, (containerWidth - 64) / A5_W_PX))

  const scale = zoomSetting === 'auto' ? autoScale : zoomSetting
  const fontOption = getFontOption(doc.fontFamily)

  const renderPageContent = (pageKey: PageKey) => {
    switch (pageKey) {
      case 'page1':
        return <Page1Preview doc={doc} />
      case 'page2':
        return <Page2Preview doc={doc} />
      case 'page3':
        return <Page3Preview doc={doc} />
      case 'page4':
        return <Page4Preview doc={doc} />
    }
  }

  const renderSingleA5 = (pageKey: PageKey) => (
    <div
      style={{
        width: `${A5_W_PX * scale}px`,
        height: `${A5_H_PX * scale}px`,
      }}
      className="relative shrink-0 overflow-hidden bg-white shadow-md ring-1 ring-slate-300"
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
          pageKey={pageKey}
          density={doc.density[pageKey]}
          fontOption={fontOption}
          measurement={measurements[pageKey]}
          onRegisterRefs={onRegisterRefs}
          onMeasure={onMeasure}
        >
          {renderPageContent(pageKey)}
        </A5PageFrame>
      </div>
    </div>
  )

  const renderPageToolbar = (pageKey: PageKey) => {
    const m = measurements[pageKey]
    const pct = m ? Math.round(m.occupancy * 100) : null
    const isOverflow = Boolean(m?.isOverflowing)
    const isActive = activePage === pageKey

    return (
      <div className="mb-1.5 flex w-full items-center justify-between gap-2 text-xs">
        <button
          type="button"
          onClick={() => onSelectPage(pageKey)}
          className={`flex cursor-pointer items-center gap-1.5 rounded-md px-2 py-1 font-semibold transition ${
            isActive
              ? 'bg-indigo-600 text-white'
              : 'bg-white text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50'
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
            className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-white px-2 py-1 text-[11px] font-semibold text-indigo-700 ring-1 ring-indigo-300 transition hover:bg-indigo-50"
            title={`${PAGE_LABELS[pageKey]}の行間・文字サイズを自動調整`}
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
  ) => {
    const leftM = measurements[leftKey]
    const rightM = measurements[rightKey]

    return (
      <div className="flex flex-col items-center">
        <div className="mb-2 flex w-full max-w-full flex-wrap items-center justify-between gap-2 px-1 text-xs">
          <div className="flex items-center gap-2 font-bold text-slate-700">
            <BookOpen className="h-3.5 w-3.5 text-indigo-600" />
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
                        ? 'bg-indigo-600 text-white'
                        : 'bg-white text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50'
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
                        ? 'bg-red-600 text-white hover:bg-red-700'
                        : 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200 hover:bg-indigo-100'
                    }`}
                    title={`${pk.replace('page', '')}面を自動調整`}
                  >
                    自動
                  </button>
                </div>
              )
            })}
          </div>
        </div>

        <div className="relative flex bg-white shadow-lg ring-1 ring-slate-300">
          {renderSingleA5(leftKey)}
          {/* Center fold line indicator */}
          <div className="pointer-events-none relative z-10 w-0 border-l border-dashed border-indigo-400/80">
            <span className="absolute top-2 -left-3 rounded bg-indigo-50/90 px-1 text-[9px] font-semibold text-indigo-600 ring-1 ring-indigo-200">
              折線
            </span>
          </div>
          {renderSingleA5(rightKey)}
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
    <div className="flex h-full flex-col bg-slate-200/80">
      {/* Preview Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-300 bg-white px-3 py-2">
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5">
          <button
            type="button"
            onClick={() => onPreviewModeChange('sequential')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition ${
              previewMode === 'sequential'
                ? 'bg-white text-indigo-700 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ListOrdered className="h-3.5 w-3.5" />
            ページ順 (1→2→3→4)
          </button>
          <button
            type="button"
            onClick={() => onPreviewModeChange('imposition')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition ${
              previewMode === 'imposition'
                ? 'bg-white text-indigo-700 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Columns2 className="h-3.5 w-3.5" />
            印刷面付け ([4|1], [2|3])
          </button>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 text-xs text-slate-600">
            <ZoomIn className="h-3.5 w-3.5" />
            <select
              value={zoomSetting === 'auto' ? 'auto' : String(zoomSetting)}
              onChange={(e) => {
                const v = e.target.value
                setZoomSetting(v === 'auto' ? 'auto' : parseFloat(v))
              }}
              className="cursor-pointer rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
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
        className="flex-1 overflow-y-auto px-4 py-5"
      >
        {previewMode === 'sequential' ? (
          <div className="mx-auto flex flex-col items-center gap-6">
            {(['page1', 'page2', 'page3', 'page4'] as PageKey[]).map((pk) => (
              <div
                key={pk}
                style={{ width: `${A5_W_PX * scale}px` }}
                className="flex flex-col"
              >
                {renderPageToolbar(pk)}
                {renderSingleA5(pk)}
              </div>
            ))}
          </div>
        ) : (
          <div className="mx-auto flex flex-col items-center gap-8">
            {renderImpositionSheet(
              '1枚目（表面・外側）：左＝4面（裏表紙） ／ 右＝1面（表紙）',
              'page4',
              'page1',
            )}
            {renderImpositionSheet(
              '2枚目（裏面・内側）：左＝2面（中面左） ／ 右＝3面（中面右）',
              'page2',
              'page3',
            )}
          </div>
        )}
      </div>
    </div>
  )
}
