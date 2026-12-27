import React, { useEffect, useRef } from 'react'
import {
  BookOpen,
  Download,
  FileJson,
  FolderOpen,
  Palette,
  RotateCcw,
  ShieldAlert,
  Trash2,
  Type,
  Upload,
  X,
} from 'lucide-react'
import type { UseWorkspaceFolderReturn } from '../hooks/useWorkspaceFolder'
import type { BulletinDocument, FontFamilyKey } from '../types/bulletin'
import type {
  MasterApplyScope,
  MasterDataCache,
  ScheduleMasterData,
} from '../utils/excelMasterData'
import { FONT_OPTIONS } from '../utils/fonts'
import type { EditorTheme } from '../utils/uiStorage'
import { MasterDataControl } from './MasterDataControl'
import { WorkspaceFolderControl } from './WorkspaceFolderControl'

interface DataArchiveDrawerProps {
  open: boolean
  onClose: () => void
  doc: BulletinDocument
  workspace: UseWorkspaceFolderReturn
  masterData: MasterDataCache
  onUpdateMaster: (updater: (prev: MasterDataCache) => MasterDataCache) => void
  onApplyMaster: (scope: MasterApplyScope) => void
  onScheduleLoaded?: (schedule: ScheduleMasterData) => boolean
  onExportJson: () => void
  onImportJson: (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => Promise<boolean> | boolean
  onFontChange: (fontFamily: FontFamilyKey) => void
  onResetSample: () => void
  hasCustomDefaults: boolean
  onResetCustomDefaults: () => void
  yomiganaCount: number
  onOpenYomiganaDictModal: () => void
  sharedPcMode: boolean
  onToggleSharedPcMode: (enabled: boolean) => void
  editorTheme: EditorTheme
  onThemeChange: (theme: EditorTheme) => void
  onClearMemory: () => void
  onToast: (message: string, tone?: 'info' | 'error') => void
}

export function DataArchiveDrawer({
  open,
  onClose,
  doc,
  workspace,
  masterData,
  onUpdateMaster,
  onApplyMaster,
  onScheduleLoaded,
  onExportJson,
  onImportJson,
  onFontChange,
  onResetSample,
  hasCustomDefaults,
  onResetCustomDefaults,
  yomiganaCount,
  onOpenYomiganaDictModal,
  sharedPcMode,
  onToggleSharedPcMode,
  editorTheme,
  onThemeChange,
  onClearMemory,
  onToast,
}: DataArchiveDrawerProps) {
  const [wordBusy, setWordBusy] = React.useState(false)
  const [wordError, setWordError] = React.useState(false)
  async function saveWord() {
    setWordBusy(true)
    setWordError(false)
    try {
      const { downloadReadingWord } = await import('../utils/readingWord')
      await downloadReadingWord(doc)
    } catch {
      setWordError(true)
    } finally {
      setWordBusy(false)
    }
  }

  const fileInputRef = useRef<HTMLInputElement>(null)
  const { refreshPermissionState } = workspace

  useEffect(() => {
    if (!open) return
    void refreshPermissionState()
  }, [open, refreshPermissionState])

  useEffect(() => {
    if (!open) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose, open])

  return (
    <div
      className={`no-print fixed inset-0 z-50 transition-opacity duration-200 ${
        open
          ? 'pointer-events-auto opacity-100'
          : 'pointer-events-none opacity-0'
      }`}
      aria-hidden={!open}
    >
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-[var(--md-sys-color-scrim)]/35 backdrop-blur-[1px]"
      />

      {/* Slide-over Drawer */}
      <aside
        role="dialog"
        aria-modal={open}
        aria-label="データ・保管庫"
        className={`absolute top-0 right-0 flex h-full w-full max-w-[420px] flex-col border-l border-[var(--md-sys-outline-soft)] bg-[var(--md-sys-color-surface-container-low)] shadow-[var(--md-sys-elevation-level4)] transition-transform duration-200 ease-out ${
          open ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-[var(--md-sys-outline-hairline)] bg-[var(--md-sys-color-surface-container-lowest)] px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-[var(--md-sys-shape-corner-small)] bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]">
              <FolderOpen className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                データ・保管庫
              </h2>
              <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                フォルダ連動・年度別アーカイブ・Excel連携・全体設定
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-[var(--md-sys-shape-corner-small)] p-1.5 text-[var(--md-sys-color-on-surface-variant)] transition hover:bg-[var(--md-sys-state-hover-on-surface)] hover:text-[var(--md-sys-color-on-surface)]"
            aria-label="管理ドロワーを閉じる"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-3.5 overflow-y-auto p-4">
          {/* Compact Theme Switcher */}
          <section className="flex items-center justify-between gap-2 rounded-[var(--md-sys-shape-corner-medium)] border border-[var(--md-sys-outline-hairline)] bg-[var(--md-sys-color-surface-container-lowest)] px-3.5 py-2.5 shadow-[var(--md-sys-elevation-level1)]">
            <span className="flex shrink-0 items-center gap-1.5 text-xs font-bold text-[var(--md-sys-color-on-surface)]">
              <Palette className="h-4 w-4 text-[var(--md-sys-color-primary)]" />
              テーマ
            </span>
            <div
              role="group"
              aria-label="テーマ切替"
              className="inline-flex rounded-[var(--md-sys-shape-corner-full)] bg-[var(--md-sys-color-surface-container-high)] p-0.5"
            >
              <button
                type="button"
                aria-pressed={editorTheme === 'default'}
                onClick={() => onThemeChange('default')}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-[var(--md-sys-shape-corner-full)] px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap transition ${
                  editorTheme === 'default'
                    ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] shadow-[var(--md-sys-elevation-level1)]'
                    : 'text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-state-hover-on-surface)] hover:text-[var(--md-sys-color-on-surface)]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="inline-flex h-2.5 w-2.5 shrink-0 overflow-hidden rounded-full ring-1 ring-black/15"
                >
                  <span className="h-full w-1/2 bg-[#3B5BA9]" />
                  <span className="h-full w-1/2 bg-[#DCE4FA]" />
                </span>
                <span>基本</span>
              </button>
              <button
                type="button"
                aria-pressed={editorTheme === 'sumire'}
                onClick={() => onThemeChange('sumire')}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-[var(--md-sys-shape-corner-full)] px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap transition ${
                  editorTheme === 'sumire'
                    ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] shadow-[var(--md-sys-elevation-level1)]'
                    : 'text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-state-hover-on-surface)] hover:text-[var(--md-sys-color-on-surface)]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="inline-flex h-2.5 w-2.5 shrink-0 overflow-hidden rounded-full ring-1 ring-black/15"
                >
                  <span className="h-full w-1/2 bg-[#674B8E]" />
                  <span className="h-full w-1/2 bg-[#C5A25D]" />
                </span>
                <span>すみれ（標準）</span>
              </button>
              <button
                type="button"
                aria-pressed={editorTheme === 'tigers'}
                onClick={() => onThemeChange('tigers')}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-[var(--md-sys-shape-corner-full)] px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap transition ${
                  editorTheme === 'tigers'
                    ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] shadow-[var(--md-sys-elevation-level1)]'
                    : 'text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-state-hover-on-surface)] hover:text-[var(--md-sys-color-on-surface)]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="inline-flex h-2.5 w-2.5 shrink-0 overflow-hidden rounded-full ring-1 ring-black/15"
                >
                  <span className="h-full w-1/2 bg-[#2B2A27]" />
                  <span className="h-full w-1/2 bg-[#D4A600]" />
                </span>
                <span>タイガース</span>
              </button>
            </div>
          </section>

          {/* 1. Workspace Folder & Fiscal-year JSON archive */}
          <WorkspaceFolderControl workspace={workspace} onFileLoaded={onClose} />

          {/* 2. Excel Master Data */}
          <MasterDataControl
            doc={doc}
            master={masterData}
            onUpdateMaster={onUpdateMaster}
            onApplyMaster={onApplyMaster}
            onScheduleLoaded={onScheduleLoaded}
            onToast={onToast}
            onApplied={onClose}
          />

          <section className="rounded-[var(--md-sys-shape-corner-medium)] border border-[var(--md-sys-outline-hairline)] bg-[var(--md-sys-color-surface-container-lowest)] p-3.5 shadow-[var(--md-sys-elevation-level1)]">
            <button type="button" onClick={saveWord} disabled={wordBusy}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-md border border-slate-300 px-3 py-2 text-sm font-semibold hover:bg-slate-50">
              <Download aria-hidden="true" className="h-4 w-4" />
              {wordBusy ? 'Wordを作成中…' : '読み上げ用Wordを保存（.docx）'}
            </button>
            <p className="mt-2 text-xs text-slate-600">編集中の週報を読み上げ用に保存します。個人情報を含む場合は共有先をご確認ください。</p>
            {wordError && <p role="alert">Wordの作成に失敗しました。もう一度お試しください。</p>}
          </section>

          {/* 3. Manual JSON Backup / Fallback */}
          <section className="rounded-[var(--md-sys-shape-corner-medium)] border border-[var(--md-sys-outline-hairline)] bg-[var(--md-sys-color-surface-container-lowest)] p-3.5 shadow-[var(--md-sys-elevation-level1)]">
            <h3 className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
              <FileJson className="h-4 w-4 text-slate-600" />
              JSONファイル手動保存・読込
            </h3>
            <p className="mt-1 text-[11px] text-slate-500">
              作業フォルダ非対応ブラウザや個別バックアップ用の書き出し・読み込みです（ふりがな辞書も連動して保存・復元されます）。
            </p>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onExportJson}
                className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                JSON保存
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <Upload className="h-3.5 w-3.5" />
                JSON読込
              </button>
              <input
                ref={fileInputRef}
                type="file"
                onChange={async (e) => {
                  const ok = await onImportJson(e)
                  if (ok) onClose()
                }}
                className="hidden"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                onClose()
                onOpenYomiganaDictModal()
              }}
              className="mt-2 inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border border-indigo-200 bg-indigo-50/70 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
            >
              <BookOpen className="h-3.5 w-3.5" />
              ふりがな辞書管理（{yomiganaCount}件）
            </button>
          </section>

          {/* 4. Global Font & Sample Reset */}
          <section className="space-y-3 rounded-[var(--md-sys-shape-corner-medium)] border border-[var(--md-sys-outline-hairline)] bg-[var(--md-sys-color-surface-container-lowest)] p-3.5 shadow-[var(--md-sys-elevation-level1)]">
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[var(--theme-text-main)]">
                <Type className="h-4 w-4 text-slate-600" />
                統一フォント（全4面）
              </label>
              <select
                value={doc.fontFamily}
                onChange={(e) => onFontChange(e.target.value as FontFamilyKey)}
                className="w-full cursor-pointer rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-800 focus:border-indigo-500 focus:outline-none"
              >
                {FONT_OPTIONS.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2 border-t border-slate-200 pt-2.5">
              {!workspace.dirHandle && (
                <button
                  type="button"
                  onClick={() => {
                    onClearMemory()
                    onClose()
                  }}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 transition hover:bg-red-100"
                  title="編集中の週報・読み込んだExcelマスター・sessionStorageの一時バッファを即座に消去します"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  メモリ上の個人情報を消去（共有PC終了用）
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onResetSample()
                  onClose()
                }}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                初期サンプルデータを復元
              </button>
              <button
                type="button"
                disabled={!hasCustomDefaults}
                onClick={onResetCustomDefaults}
                title={
                  hasCustomDefaults
                    ? '保存されている各ブロック・ページの微調整デフォルト基準値を工場出荷時の初期値に戻します'
                    : '保存済みの微調整デフォルト基準値はありません'
                }
                className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-800 disabled:cursor-default disabled:opacity-45"
              >
                <RotateCcw className="h-3 w-3" />
                微調整の基準値を初期値に戻す
              </button>
            </div>
          </section>

          {/* 5. Shared PC Mode & Privacy notice */}
          <section className="space-y-2.5 rounded-[var(--md-sys-shape-corner-medium)] border border-[var(--md-sys-outline-hairline)] bg-[var(--md-sys-color-surface-container-lowest)] p-3.5 shadow-[var(--md-sys-elevation-level1)]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="flex items-center gap-1.5 text-xs font-bold text-[var(--theme-text-main)]">
                  <ShieldAlert className="h-4 w-4 text-[var(--theme-primary)]" />
                  共有PCモード（一時保存オフ）
                </p>
                <p className="mt-1 text-[10px] leading-relaxed text-slate-600">
                  有効時はタブ内の一時保存（sessionStorage）も一切行わず、既存の一時データも即座に消去します（この設定のみUI設定として保存）。
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={sharedPcMode}
                aria-label="共有PCモード（一時保存オフ）"
                onClick={() => onToggleSharedPcMode(!sharedPcMode)}
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)] focus:ring-offset-1 ${
                  sharedPcMode ? 'bg-[var(--theme-primary)]' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
                    sharedPcMode ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
            <p className="border-t border-slate-100 pt-2 text-[10px] leading-relaxed text-slate-500">
              教会員記念日・月予定表・週報本文は外部サーバーへ送信されず、localStorage にも永続保存されません。作業フォルダ保存完了時も不要な一時データは自動消去されます。
            </p>
          </section>
        </div>
      </aside>
    </div>
  )
}
