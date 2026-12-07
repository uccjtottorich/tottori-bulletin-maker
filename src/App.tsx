import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertTriangle,
  CalendarPlus,
  Download,
  FileText,
  Printer,
  RotateCcw,
  Type,
  Undo2,
  Upload,
  WifiOff,
  X,
} from 'lucide-react'
import { CarryOverModal } from './components/CarryOverModal'
import { MasterDataControl } from './components/MasterDataControl'
import { PageDensityControl } from './components/PageDensityControl'
import { WorkspaceFolderControl } from './components/WorkspaceFolderControl'
import { Page1Editor } from './components/editor/Page1Editor'
import { Page2Editor } from './components/editor/Page2Editor'
import { Page3Editor } from './components/editor/Page3Editor'
import { Page4Editor } from './components/editor/Page4Editor'
import type { PageDOMRefs } from './components/preview/A5PageFrame'
import { PreviewPane } from './components/preview/PreviewPane'
import { PrintSheets } from './components/preview/PrintSheets'
import { createSamplePreset } from './data/samplePreset'
import type {
  BulletinDocument,
  FontFamilyKey,
  PageDensitySettings,
  PageKey,
  PageMeasurement,
  PreviewMode,
} from './types/bulletin'
import { computeAutoFit } from './utils/autoFit'
import { carryOverToNextWeek } from './utils/carryOver'
import {
  applyMasterDataToBulletin,
  detectAndParseExcelFile,
  loadMasterDataCache,
  saveMasterDataCache,
  type MasterApplyScope,
  type MasterDataCache,
} from './utils/excelMasterData'
import { FONT_OPTIONS } from './utils/fonts'
import type { WorkspaceExcelFileInfo } from './utils/workspaceFolder'
import {
  exportBulletinJson,
  loadFromLocalStorage,
  parseBulletinJson,
  saveToLocalStorage,
} from './utils/storage'
import { formatJapaneseDate } from './utils/textSanitize'

const PAGE_TABS: Array<{ key: PageKey; short: string; label: string }> = [
  { key: 'page1', short: '1面 表紙', label: '1面（表紙・礼拝式順）' },
  { key: 'page2', short: '2面 予定・お知らせ', label: '2面（集会予定・お知らせ前半）' },
  { key: 'page3', short: '3面 記念日・報告', label: '3面（お知らせ後半・記念日・報告）' },
  { key: 'page4', short: '4面 裏表紙', label: '4面（裏表紙・次週予告・説教メモ）' },
]

export function App() {
  const [doc, setDoc] = useState<BulletinDocument>(() => loadFromLocalStorage())
  const [activePage, setActivePage] = useState<PageKey>('page1')
  const [previewMode, setPreviewMode] = useState<PreviewMode>('sequential')
  const [measurements, setMeasurements] = useState<
    Partial<Record<PageKey, PageMeasurement>>
  >({})
  const [toast, setToast] = useState<{
    message: string
    tone: 'info' | 'error'
  } | null>(null)
  const [carryOverOpen, setCarryOverOpen] = useState(false)
  const [undoSnapshot, setUndoSnapshot] = useState<{
    doc: BulletinDocument
    label: string
  } | null>(null)
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  )
  const [masterData, setMasterData] = useState<MasterDataCache>(() =>
    loadMasterDataCache(),
  )

  const pageRefs = useRef<Partial<Record<PageKey, PageDOMRefs>>>({})
  const fileInputRef = useRef<HTMLInputElement>(null)
  const toastTimerRef = useRef<number | null>(null)

  const showToast = useCallback(
    (message: string, tone: 'info' | 'error' = 'info') => {
      setToast({ message, tone })
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current)
      }
      toastTimerRef.current = window.setTimeout(
        () => {
          setToast(null)
        },
        tone === 'error' ? 6500 : 3200,
      )
    },
    [],
  )

  useEffect(() => {
    saveToLocalStorage(doc)
  }, [doc])

  useEffect(() => {
    saveMasterDataCache(masterData)
  }, [masterData])

  useEffect(() => {
    const goOnline = () => setIsOffline(false)
    const goOffline = () => setIsOffline(true)
    window.addEventListener('online', goOnline)
    window.addEventListener('offline', goOffline)
    return () => {
      window.removeEventListener('online', goOnline)
      window.removeEventListener('offline', goOffline)
    }
  }, [])

  const handleRegisterRefs = useCallback(
    (pageKey: PageKey, refs: PageDOMRefs | null) => {
      if (refs) {
        pageRefs.current[pageKey] = refs
      } else {
        delete pageRefs.current[pageKey]
      }
    },
    [],
  )

  const handleMeasure = useCallback(
    (pageKey: PageKey, measurement: PageMeasurement) => {
      setMeasurements((prev) => {
        const current = prev[pageKey]
        if (
          current &&
          current.usedHeight === measurement.usedHeight &&
          current.availableHeight === measurement.availableHeight
        ) {
          return prev
        }
        return { ...prev, [pageKey]: measurement }
      })
    },
    [],
  )

  const handleDensityChange = useCallback(
    (pageKey: PageKey, next: PageDensitySettings) => {
      setDoc((prev) => ({
        ...prev,
        density: { ...prev.density, [pageKey]: next },
      }))
    },
    [],
  )

  const handleAutoFit = useCallback(
    (pageKey: PageKey) => {
      const refs = pageRefs.current[pageKey]
      if (!refs) {
        showToast('プレビュー要素の計測準備中です')
        return
      }
      const result = computeAutoFit(
        pageKey,
        refs.pageEl,
        refs.contentBoxEl,
        refs.contentFlowEl,
        doc.density[pageKey],
      )
      handleDensityChange(pageKey, result.next)

      const pageNum = pageKey.replace('page', '')
      const pct = Math.round(result.measurement.occupancy * 100)
      if (result.status === 'overflow-at-min') {
        showToast(
          `${pageNum}面: 最小値まで縮小しましたが収まりきりません（${pct}%）。お知らせの移動や文章短縮をご検討ください。`,
        )
      } else if (result.status === 'already-optimal') {
        showToast(`${pageNum}面: すでに最適なバランスです（占有率 ${pct}%）`)
      } else {
        showToast(`${pageNum}面を自動調整しました（占有率 ${pct}%）`)
      }
    },
    [doc.density, handleDensityChange, showToast],
  )

  const handleExportJson = () => {
    const filename = exportBulletinJson(doc)
    showToast(`${filename} を保存しました`)
  }

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const text = await file.text()
      const parsed = parseBulletinJson(text)
      setUndoSnapshot({
        doc,
        label: `JSON読込前の状態（No.${doc.issueNumber}）`,
      })
      setDoc(parsed)
      showToast(`${file.name} を読み込みました`)
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'JSONファイルの読み込みに失敗しました',
        'error',
      )
    }
  }

  const handleLoadFromWorkspace = useCallback(
    (loaded: BulletinDocument, filename: string) => {
      setUndoSnapshot({
        doc,
        label: `読込前の状態（No.${doc.issueNumber}）`,
      })
      setDoc(loaded)
      showToast(`${filename} を作業フォルダから読み込みました`)
    },
    [doc, showToast],
  )

  const handleWorkspaceExcelFiles = useCallback(
    async (excelFiles: WorkspaceExcelFileInfo[]) => {
      let nextSchedule = masterData.schedule
      let nextAnniversaries = masterData.anniversaries
      const detected: string[] = []

      for (const item of excelFiles) {
        try {
          const file = await item.handle.getFile()
          const buf = await file.arrayBuffer()
          const parsed = detectAndParseExcelFile(buf, item.name)
          if (parsed.kind === 'schedule') {
            nextSchedule = parsed.data
            detected.push(`月予定表(${item.name})`)
          } else {
            nextAnniversaries = parsed.data
            detected.push(`記念日(${item.name})`)
          }
        } catch {
          // Skip unrecognized Excel workbooks silently during folder scan
        }
      }

      if (detected.length > 0) {
        setMasterData({
          schedule: nextSchedule,
          anniversaries: nextAnniversaries,
        })
        showToast(
          `作業フォルダからマスターExcelを自動読込しました: ${detected.join('・')}`,
        )
      }
    },
    [masterData.anniversaries, masterData.schedule, showToast],
  )

  const handleApplyMasterData = useCallback(
    (scope: MasterApplyScope) => {
      setUndoSnapshot({
        doc,
        label: `自動補完前の状態（No.${doc.issueNumber}）`,
      })
      const { nextDoc, appliedItems, warnings } = applyMasterDataToBulletin(
        doc,
        masterData,
        scope,
      )
      setDoc(nextDoc)
      if (appliedItems.length > 0) {
        const suffix = warnings.length > 0 ? `（※${warnings.join(' / ')}）` : ''
        showToast(`補完完了: ${appliedItems.join('・')}${suffix}`)
      } else if (warnings.length > 0) {
        showToast(warnings.join(' / '), 'error')
      }
    },
    [doc, masterData, showToast],
  )

  const handleResetSample = () => {
    if (
      window.confirm(
        '現在の編集内容を破棄して、初期サンプルデータに戻しますか？',
      )
    ) {
      setDoc(createSamplePreset())
      setUndoSnapshot(null)
      showToast('初期サンプルデータを復元しました')
    }
  }

  const handleConfirmCarryOver = () => {
    setUndoSnapshot({
      doc,
      label: `繰越前の状態（No.${doc.issueNumber}）`,
    })
    const nextDoc = carryOverToNextWeek(doc)
    setDoc(nextDoc)
    setCarryOverOpen(false)
    setActivePage('page1')
    showToast(
      `No.${nextDoc.issueNumber}（${formatJapaneseDate(nextDoc.date)}）へ繰り越しました`,
    )
  }

  const handleBeforeBulkChange = (undoLabel: string, toastMessage?: string) => {
    setUndoSnapshot({ doc, label: undoLabel })
    if (toastMessage) showToast(toastMessage)
  }

  const handleUndoSnapshot = () => {
    if (!undoSnapshot) return
    setDoc(undoSnapshot.doc)
    showToast(`${undoSnapshot.label} に戻しました`)
    setUndoSnapshot(null)
  }

  const activeTabMeta =
    PAGE_TABS.find((t) => t.key === activePage) ?? PAGE_TABS[0]

  const overflowPages = (Object.keys(measurements) as PageKey[]).filter(
    (k) => measurements[k]?.isOverflowing,
  )

  return (
    <>
      <div className="no-print flex h-screen flex-col overflow-hidden bg-slate-100 text-slate-900">
        {/* Global Top Header */}
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-300 bg-white px-4 py-2 shadow-2xs">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-indigo-600" />
              <div>
                <h1 className="text-sm font-bold tracking-tight text-slate-900">
                  主日礼拝週報エディタ
                </h1>
                <p className="text-[11px] text-slate-500">
                  No.{doc.issueNumber} / {formatJapaneseDate(doc.date)}（A5×4面・A4横両面面付け）
                </p>
              </div>
            </div>

            {isOffline && (
              <span
                className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-semibold text-slate-700"
                title="オフライン環境です。編集内容の自動保存・印刷・作業フォルダ操作は引き続き利用できます。"
              >
                <WifiOff className="h-3.5 w-3.5" />
                オフライン動作中
              </span>
            )}

            {overflowPages.length > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-700">
                <AlertTriangle className="h-3.5 w-3.5" />
                {overflowPages.map((p) => `${p.replace('page', '')}面`).join('・')}
                溢れあり
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Global Font Selector */}
            <div className="flex items-center gap-1.5 rounded-md border border-slate-300 bg-slate-50 px-2 py-1">
              <Type className="h-3.5 w-3.5 text-slate-500" />
              <span className="text-[11px] font-medium text-slate-600">
                統一フォント:
              </span>
              <select
                value={doc.fontFamily}
                onChange={(e) =>
                  setDoc((prev) => ({
                    ...prev,
                    fontFamily: e.target.value as FontFamilyKey,
                  }))
                }
                className="cursor-pointer bg-transparent text-xs font-bold text-slate-800 focus:outline-none"
              >
                {FONT_OPTIONS.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <WorkspaceFolderControl
              doc={doc}
              onLoadDocument={handleLoadFromWorkspace}
              onWorkspaceExcelFiles={handleWorkspaceExcelFiles}
              onToast={showToast}
            />

            <MasterDataControl
              doc={doc}
              master={masterData}
              onUpdateMaster={setMasterData}
              onApplyMaster={handleApplyMasterData}
              onToast={showToast}
            />

            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              JSON保存
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <Upload className="h-3.5 w-3.5" />
              JSON読込
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportJson}
              className="hidden"
            />

            <button
              type="button"
              onClick={handleResetSample}
              className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50"
              title="初期サンプルデータに戻す"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              サンプル復元
            </button>

            <button
              type="button"
              onClick={() => setCarryOverOpen(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100"
              title="今週の内容を元に次週の週報ドラフトを一括生成します"
            >
              <CalendarPlus className="h-3.5 w-3.5" />
              次週へ繰越
            </button>

            {undoSnapshot && (
              <button
                type="button"
                onClick={handleUndoSnapshot}
                className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-100"
                title={`${undoSnapshot.label} に戻します`}
              >
                <Undo2 className="h-3.5 w-3.5" />
                元に戻す (Undo)
              </button>
            )}

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-indigo-700"
              title="A4横・両面面付け（[4|1]・[2|3]）で印刷またはPDF保存します"
            >
              <Printer className="h-3.5 w-3.5" />
              印刷 / PDF保存
            </button>
          </div>
        </header>

        {/* Main 2-Pane Split Workspace */}
        <main className="flex min-h-0 flex-1 overflow-hidden">
          {/* Left Pane: Section-Based Editor */}
          <div className="flex w-[47%] min-w-[420px] max-w-[650px] flex-col border-r border-slate-300 bg-slate-100">
            {/* Page Tabs */}
            <nav className="grid grid-cols-4 border-b border-slate-300 bg-white">
              {PAGE_TABS.map((tab) => {
                const isActive = activePage === tab.key
                const isOver = Boolean(measurements[tab.key]?.isOverflowing)
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActivePage(tab.key)}
                    className={`relative flex cursor-pointer items-center justify-center gap-1 border-b-2 px-2 py-2.5 text-xs font-bold transition ${
                      isActive
                        ? 'border-indigo-600 bg-indigo-50/60 text-indigo-700'
                        : 'border-transparent text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <span className="truncate">{tab.short}</span>
                    {isOver && (
                      <span
                        className="h-2 w-2 shrink-0 rounded-full bg-red-600"
                        title="A5サイズから溢れています"
                      />
                    )}
                  </button>
                )
              })}
            </nav>

            {/* Editor Body */}
            <div className="flex-1 space-y-4 overflow-y-auto p-3.5">
              <PageDensityControl
                pageKey={activePage}
                pageLabel={activeTabMeta.label}
                density={doc.density[activePage]}
                measurement={measurements[activePage]}
                onChange={(next) => handleDensityChange(activePage, next)}
                onAutoFit={() => handleAutoFit(activePage)}
                leaderLineStyle={
                  activePage === 'page1' ? doc.page1.leaderLineStyle : undefined
                }
                onLeaderLineStyleChange={
                  activePage === 'page1'
                    ? (style) =>
                        setDoc((prev) => ({
                          ...prev,
                          page1: { ...prev.page1, leaderLineStyle: style },
                        }))
                    : undefined
                }
                longLabelScaleX={
                  activePage === 'page1' ? doc.page1.longLabelScaleX : undefined
                }
                longLabelLetterSpacingEm={
                  activePage === 'page1'
                    ? doc.page1.longLabelLetterSpacingEm
                    : undefined
                }
                onLongLabelChange={
                  activePage === 'page1'
                    ? (patch) =>
                        setDoc((prev) => ({
                          ...prev,
                          page1: { ...prev.page1, ...patch },
                        }))
                    : undefined
                }
                offeringLongLabelScaleX={
                  activePage === 'page3'
                    ? doc.page3.offeringLongLabelScaleX
                    : undefined
                }
                offeringLongLabelLetterSpacingEm={
                  activePage === 'page3'
                    ? doc.page3.offeringLongLabelLetterSpacingEm
                    : undefined
                }
                onOfferingLongLabelChange={
                  activePage === 'page3'
                    ? (patch) =>
                        setDoc((prev) => ({
                          ...prev,
                          page3: { ...prev.page3, ...patch },
                        }))
                    : undefined
                }
                serviceTitleStyle={
                  activePage === 'page1'
                    ? doc.page1.serviceTitleStyle
                    : activePage === 'page4'
                      ? doc.page4.serviceTitleStyle
                      : undefined
                }
                onServiceTitleStyleChange={
                  activePage === 'page1'
                    ? (next) =>
                        setDoc((prev) => ({
                          ...prev,
                          page1: { ...prev.page1, serviceTitleStyle: next },
                        }))
                    : activePage === 'page4'
                      ? (next) =>
                          setDoc((prev) => ({
                            ...prev,
                            page4: { ...prev.page4, serviceTitleStyle: next },
                          }))
                      : undefined
                }
                scriptureStyle={
                  activePage === 'page1' ? doc.page1.scriptureStyle : undefined
                }
                onScriptureStyleChange={
                  activePage === 'page1'
                    ? (next) =>
                        setDoc((prev) => ({
                          ...prev,
                          page1: { ...prev.page1, scriptureStyle: next },
                        }))
                    : undefined
                }
              />

              {activePage === 'page1' && (
                <Page1Editor doc={doc} onUpdateDoc={setDoc} />
              )}
              {activePage === 'page2' && (
                <Page2Editor
                  doc={doc}
                  onUpdateDoc={setDoc}
                  onBeforeBulkChange={handleBeforeBulkChange}
                />
              )}
              {activePage === 'page3' && (
                <Page3Editor
                  doc={doc}
                  onUpdateDoc={setDoc}
                  onJumpToPage2Notices={() => setActivePage('page2')}
                />
              )}
              {activePage === 'page4' && (
                <Page4Editor doc={doc} onUpdateDoc={setDoc} />
              )}
            </div>
          </div>

          {/* Right Pane: Real-Time A5 x 4 Preview */}
          <div className="min-w-0 flex-1">
            <PreviewPane
              doc={doc}
              activePage={activePage}
              previewMode={previewMode}
              onPreviewModeChange={setPreviewMode}
              onSelectPage={setActivePage}
              measurements={measurements}
              onRegisterRefs={handleRegisterRefs}
              onMeasure={handleMeasure}
              onAutoFit={handleAutoFit}
            />
          </div>
        </main>

        {/* Toast Notification */}
        {toast && (
          <div
            className={`fixed right-5 bottom-5 z-50 flex max-w-md items-start gap-2 rounded-lg px-4 py-2.5 text-xs font-medium shadow-lg ${
              toast.tone === 'error'
                ? 'bg-red-700 text-white'
                : 'bg-slate-900/95 text-white'
            }`}
          >
            <span className="leading-relaxed">{toast.message}</span>
            {toast.tone === 'error' && (
              <button
                type="button"
                onClick={() => setToast(null)}
                className="mt-0.5 shrink-0 cursor-pointer rounded p-0.5 text-white/80 hover:bg-white/15 hover:text-white"
                aria-label="閉じる"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}

        {carryOverOpen && (
          <CarryOverModal
            doc={doc}
            onCancel={() => setCarryOverOpen(false)}
            onConfirm={handleConfirmCarryOver}
          />
        )}
      </div>

      {/* Print-only A4 Landscape Duplex Imposition Sheets */}
      <PrintSheets doc={doc} />
    </>
  )
}

export default App
