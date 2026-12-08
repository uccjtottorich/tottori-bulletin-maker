import React, { useEffect, useRef } from 'react'
import {
  Download,
  FileJson,
  FolderOpen,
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
} from '../utils/excelMasterData'
import { FONT_OPTIONS } from '../utils/fonts'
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
  onExportJson: () => void
  onImportJson: (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => Promise<boolean> | boolean
  onFontChange: (fontFamily: FontFamilyKey) => void
  onResetSample: () => void
  hasCustomDefaults: boolean
  onResetCustomDefaults: () => void
  sharedPcMode: boolean
  onToggleSharedPcMode: (enabled: boolean) => void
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
  onExportJson,
  onImportJson,
  onFontChange,
  onResetSample,
  hasCustomDefaults,
  onResetCustomDefaults,
  sharedPcMode,
  onToggleSharedPcMode,
  onClearMemory,
  onToast,
}: DataArchiveDrawerProps) {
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
        className="absolute inset-0 bg-slate-900/35 backdrop-blur-[1px]"
      />

      {/* Slide-over Drawer */}
      <aside
        role="dialog"
        aria-modal={open}
        aria-label="データ・保管庫"
        className={`absolute top-0 right-0 flex h-full w-full max-w-[420px] flex-col border-l border-slate-200 bg-slate-100 shadow-2xl transition-transform duration-200 ease-out ${
          open ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-indigo-50 text-indigo-700">
              <FolderOpen className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                データ・保管庫
              </h2>
              <p className="text-[11px] text-slate-500">
                フォルダ連動・年度別アーカイブ・Excel連携・全体設定
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-md p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
            aria-label="管理ドロワーを閉じる"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {/* 1. Workspace Folder & Fiscal-year JSON archive */}
          <WorkspaceFolderControl workspace={workspace} onFileLoaded={onClose} />

          {/* 2. Excel Master Data */}
          <MasterDataControl
            doc={doc}
            master={masterData}
            onUpdateMaster={onUpdateMaster}
            onApplyMaster={onApplyMaster}
            onToast={onToast}
            onApplied={onClose}
          />

          {/* 3. Manual JSON Backup / Fallback */}
          <section className="rounded-lg border border-slate-200 bg-white p-3.5 shadow-2xs">
            <h3 className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
              <FileJson className="h-4 w-4 text-slate-600" />
              JSONファイル手動保存・読込
            </h3>
            <p className="mt-1 text-[11px] text-slate-500">
              作業フォルダ非対応ブラウザや個別バックアップ用の書き出し・読み込みです。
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
          </section>

          {/* 4. Global Font & Sample Reset */}
          <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-3.5 shadow-2xs">
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-800">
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
          <section className="space-y-2.5 rounded-lg border border-slate-200 bg-white p-3.5 shadow-2xs">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  <ShieldAlert className="h-4 w-4 text-indigo-600" />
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
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-1 ${
                  sharedPcMode ? 'bg-indigo-600' : 'bg-slate-300'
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
