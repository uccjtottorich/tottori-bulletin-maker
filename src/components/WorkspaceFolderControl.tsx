import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  Check,
  ChevronDown,
  FileJson,
  FolderCheck,
  FolderOpen,
  FolderSync,
  Loader2,
  RefreshCw,
  Save,
  Unlink,
} from 'lucide-react'
import type { BulletinDocument } from '../types/bulletin'
import { getBulletinJsonFilename } from '../utils/storage'
import {
  clearSavedWorkspaceHandle,
  getJapaneseFiscalYearLabel,
  getWorkspaceJsonRelativePath,
  isFileSystemAccessSupported,
  listWorkspaceExcelFiles,
  listWorkspaceJsonFiles,
  loadSavedWorkspaceHandle,
  pickWorkspaceDirectory,
  queryWorkspacePermission,
  readWorkspaceJsonFile,
  requestWorkspacePermission,
  writeWorkspaceJsonFile,
  type WorkspaceDirectoryHandle,
  type WorkspaceExcelFileInfo,
  type WorkspaceJsonFileInfo,
} from '../utils/workspaceFolder'

const AUTO_SAVE_DEBOUNCE_MS = 1500
const LEGACY_TAB_KEY = '__legacy__'

type AutoSaveStatus =
  | { state: 'idle' }
  | { state: 'pending' }
  | { state: 'saving' }
  | { state: 'saved'; timeLabel: string }
  | { state: 'error'; message: string }

function formatHHMM(date: Date): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

interface WorkspaceFolderControlProps {
  doc: BulletinDocument
  onLoadDocument: (loaded: BulletinDocument, filename: string) => void
  onWorkspaceExcelFiles?: (files: WorkspaceExcelFileInfo[]) => Promise<void>
  onToast: (message: string, tone?: 'info' | 'error') => void
}

export function WorkspaceFolderControl({
  doc,
  onLoadDocument,
  onWorkspaceExcelFiles,
  onToast,
}: WorkspaceFolderControlProps) {
  const supported = isFileSystemAccessSupported()
  const [dirHandle, setDirHandle] = useState<WorkspaceDirectoryHandle | null>(
    null,
  )
  const [needsReconnect, setNeedsReconnect] = useState(false)
  const [fiscalYears, setFiscalYears] = useState<string[]>([])
  const [files, setFiles] = useState<WorkspaceJsonFileInfo[]>([])
  const [selectedTab, setSelectedTab] = useState<string>(() =>
    getJapaneseFiscalYearLabel(doc.date),
  )
  const [loadingFiles, setLoadingFiles] = useState(false)
  const [saving, setSaving] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [autoSaveStatus, setAutoSaveStatus] = useState<AutoSaveStatus>({
    state: 'idle',
  })

  const menuContainerRef = useRef<HTMLDivElement>(null)
  const lastSavedJsonRef = useRef<string | null>(null)
  const autoSaveTimerRef = useRef<number | null>(null)
  const writeInFlightRef = useRef<boolean>(false)
  const latestDocRef = useRef<BulletinDocument>(doc)
  latestDocRef.current = doc

  const currentFiscalYear = getJapaneseFiscalYearLabel(doc.date)
  const prevFiscalYearRef = useRef<string>(currentFiscalYear)

  useEffect(() => {
    if (prevFiscalYearRef.current !== currentFiscalYear) {
      prevFiscalYearRef.current = currentFiscalYear
      setSelectedTab(currentFiscalYear)
    }
  }, [currentFiscalYear])

  const clearAutoSaveTimer = useCallback(() => {
    if (autoSaveTimerRef.current !== null) {
      window.clearTimeout(autoSaveTimerRef.current)
      autoSaveTimerRef.current = null
    }
  }, [])

  const applyListing = useCallback(
    (listing: { fiscalYears: string[]; files: WorkspaceJsonFileInfo[] }) => {
      setFiscalYears(listing.fiscalYears)
      setFiles(listing.files)
    },
    [],
  )

  const refreshFiles = useCallback(
    async (handle: WorkspaceDirectoryHandle, scanExcel = true) => {
      setLoadingFiles(true)
      try {
        const listing = await listWorkspaceJsonFiles(handle)
        applyListing(listing)
        if (scanExcel && onWorkspaceExcelFiles) {
          const excelFiles = await listWorkspaceExcelFiles(handle)
          if (excelFiles.length > 0) {
            await onWorkspaceExcelFiles(excelFiles)
          }
        }
      } catch (err) {
        onToast(
          err instanceof Error
            ? `フォルダ一覧の取得に失敗しました: ${err.message}`
            : '作業フォルダ内のファイル一覧取得に失敗しました',
          'error',
        )
      } finally {
        setLoadingFiles(false)
      }
    },
    [applyListing, onToast, onWorkspaceExcelFiles],
  )

  useEffect(() => {
    if (!supported) return
    let cancelled = false
    loadSavedWorkspaceHandle().then(async (saved) => {
      if (cancelled || !saved) return
      const perm = await queryWorkspacePermission(saved, 'readwrite')
      if (cancelled) return
      if (perm === 'granted') {
        lastSavedJsonRef.current = JSON.stringify(latestDocRef.current)
        setAutoSaveStatus({ state: 'idle' })
        setDirHandle(saved)
        setNeedsReconnect(false)
        await refreshFiles(saved)
      } else if (perm === 'prompt') {
        setDirHandle(saved)
        setNeedsReconnect(true)
      }
    })
    return () => {
      cancelled = true
    }
  }, [refreshFiles, supported])

  useEffect(() => {
    if (!menuOpen) return
    const handleClickOutside = (e: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(e.target as Node)
      ) {
        setMenuOpen(false)
      }
    }
    window.addEventListener('mousedown', handleClickOutside)
    return () => window.removeEventListener('mousedown', handleClickOutside)
  }, [menuOpen])

  // Real-time debounced auto-save to json/<YYYY年度>/YYYY-MM-DD.json (1.5s)
  useEffect(() => {
    clearAutoSaveTimer()
    if (!supported || !dirHandle || needsReconnect) {
      return
    }

    const serialized = JSON.stringify(doc)
    if (lastSavedJsonRef.current === null) {
      lastSavedJsonRef.current = serialized
      return
    }
    if (serialized === lastSavedJsonRef.current) {
      return
    }

    setAutoSaveStatus({ state: 'pending' })

    const performAutoSave = async () => {
      if (writeInFlightRef.current) {
        autoSaveTimerRef.current = window.setTimeout(performAutoSave, 400)
        return
      }
      const snapshotDoc = latestDocRef.current
      const snapshotJson = JSON.stringify(snapshotDoc)
      const filename = getBulletinJsonFilename(snapshotDoc)

      writeInFlightRef.current = true
      setAutoSaveStatus({ state: 'saving' })
      try {
        await writeWorkspaceJsonFile(dirHandle, filename, snapshotDoc)
        lastSavedJsonRef.current = snapshotJson
        setAutoSaveStatus({
          state: 'saved',
          timeLabel: formatHHMM(new Date()),
        })
        const listing = await listWorkspaceJsonFiles(dirHandle)
        applyListing(listing)
      } catch (err) {
        setAutoSaveStatus({
          state: 'error',
          message:
            err instanceof Error
              ? err.message
              : '作業フォルダへの自動保存に失敗しました',
        })
      } finally {
        writeInFlightRef.current = false
      }
    }

    autoSaveTimerRef.current = window.setTimeout(
      performAutoSave,
      AUTO_SAVE_DEBOUNCE_MS,
    )

    return () => {
      clearAutoSaveTimer()
    }
  }, [applyListing, clearAutoSaveTimer, dirHandle, doc, needsReconnect, supported])

  useEffect(() => clearAutoSaveTimer, [clearAutoSaveTimer])

  if (!supported) {
    // Safari / iPad / unsupported browsers automatically fall back to JSON保存 / JSON読込
    return null
  }

  const targetFilename = getBulletinJsonFilename(doc)
  const targetRelativePath = getWorkspaceJsonRelativePath(doc)

  const handleConnect = async () => {
    try {
      const picked = await pickWorkspaceDirectory()
      if (!picked) return
      const perm = await queryWorkspacePermission(picked, 'readwrite')
      if (perm !== 'granted') {
        const req = await requestWorkspacePermission(picked, 'readwrite')
        if (req !== 'granted') {
          onToast('フォルダへの読み書き権限が許可されませんでした', 'error')
          return
        }
      }
      clearAutoSaveTimer()
      lastSavedJsonRef.current = JSON.stringify(latestDocRef.current)
      setAutoSaveStatus({ state: 'idle' })
      setSelectedTab(getJapaneseFiscalYearLabel(latestDocRef.current.date))
      setDirHandle(picked)
      setNeedsReconnect(false)
      await refreshFiles(picked)
      setMenuOpen(true)
      onToast(`作業フォルダ「${picked.name}」に接続しました`)
    } catch (err) {
      onToast(
        err instanceof Error
          ? `フォルダ選択に失敗しました: ${err.message}`
          : '作業フォルダに接続できませんでした',
        'error',
      )
    }
  }

  const handleReconnect = async () => {
    if (!dirHandle) {
      await handleConnect()
      return
    }
    const perm = await requestWorkspacePermission(dirHandle, 'readwrite')
    if (perm === 'granted') {
      clearAutoSaveTimer()
      lastSavedJsonRef.current = JSON.stringify(latestDocRef.current)
      setAutoSaveStatus({ state: 'idle' })
      setSelectedTab(getJapaneseFiscalYearLabel(latestDocRef.current.date))
      setNeedsReconnect(false)
      await refreshFiles(dirHandle)
      onToast(`作業フォルダ「${dirHandle.name}」に再接続しました`)
    } else {
      onToast(
        '再接続が許可されませんでした。別のフォルダを選択してください。',
        'error',
      )
    }
  }

  const handleDisconnect = async () => {
    clearAutoSaveTimer()
    lastSavedJsonRef.current = null
    setAutoSaveStatus({ state: 'idle' })
    await clearSavedWorkspaceHandle()
    setDirHandle(null)
    setNeedsReconnect(false)
    setFiscalYears([])
    setFiles([])
    setMenuOpen(false)
    onToast('作業フォルダとの接続を解除しました')
  }

  const handleSaveToFolder = async () => {
    if (!dirHandle || saving || writeInFlightRef.current) return
    clearAutoSaveTimer()
    writeInFlightRef.current = true
    setSaving(true)
    setAutoSaveStatus({ state: 'saving' })
    try {
      const serialized = JSON.stringify(doc)
      const { relativePath } = await writeWorkspaceJsonFile(
        dirHandle,
        targetFilename,
        doc,
      )
      lastSavedJsonRef.current = serialized
      setAutoSaveStatus({
        state: 'saved',
        timeLabel: formatHHMM(new Date()),
      })
      setSelectedTab(getJapaneseFiscalYearLabel(doc.date))
      await refreshFiles(dirHandle, false)
      onToast(`「${dirHandle.name}/${relativePath}」へ上書き保存しました`)
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : '作業フォルダへの保存に失敗しました'
      setAutoSaveStatus({ state: 'error', message: msg })
      onToast(`フォルダ保存に失敗しました: ${msg}`, 'error')
    } finally {
      setSaving(false)
      writeInFlightRef.current = false
    }
  }

  const handleOpenFile = async (item: WorkspaceJsonFileInfo) => {
    try {
      clearAutoSaveTimer()
      const loaded = await readWorkspaceJsonFile(item.handle)
      lastSavedJsonRef.current = JSON.stringify(loaded)
      setAutoSaveStatus({ state: 'idle' })
      setSelectedTab(
        item.fiscalYear ?? getJapaneseFiscalYearLabel(loaded.date),
      )
      onLoadDocument(loaded, item.name)
      setMenuOpen(false)
    } catch (err) {
      onToast(
        err instanceof Error
          ? `${item.name} の読込に失敗しました: ${err.message}`
          : `${item.name} の読み込みに失敗しました`,
        'error',
      )
    }
  }

  if (!dirHandle) {
    return (
      <button
        type="button"
        onClick={handleConnect}
        className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-teal-300 bg-teal-50 px-2.5 py-1.5 text-xs font-semibold text-teal-800 transition hover:bg-teal-100"
        title="Google Drive等の同期フォルダを指定し、json/YYYY年度/YYYY-MM-DD.json の自動保存と直下Excelの自動検知を行います"
      >
        <FolderOpen className="h-3.5 w-3.5" />
        作業フォルダ接続
      </button>
    )
  }

  if (needsReconnect) {
    return (
      <div className="inline-flex items-center gap-1">
        <button
          type="button"
          onClick={handleReconnect}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-900 transition hover:bg-amber-100"
          title={`保存済みの作業フォルダ「${dirHandle.name}」へのアクセスを再許可します`}
        >
          <FolderSync className="h-3.5 w-3.5" />
          再接続: {dirHandle.name}
        </button>
        <button
          type="button"
          onClick={handleDisconnect}
          className="cursor-pointer rounded-md border border-slate-300 bg-white p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
          title="接続を解除"
          aria-label="作業フォルダ接続を解除"
        >
          <Unlink className="h-3.5 w-3.5" />
        </button>
      </div>
    )
  }

  const legacyFiles = files.filter((f) => f.fiscalYear === null)
  const effectiveTab = (() => {
    if (selectedTab === LEGACY_TAB_KEY && legacyFiles.length > 0) {
      return LEGACY_TAB_KEY
    }
    if (fiscalYears.includes(selectedTab)) {
      return selectedTab
    }
    if (fiscalYears.includes(currentFiscalYear)) {
      return currentFiscalYear
    }
    if (fiscalYears.length > 0) {
      return fiscalYears[0]
    }
    return legacyFiles.length > 0 ? LEGACY_TAB_KEY : currentFiscalYear
  })()

  const visibleFiles =
    effectiveTab === LEGACY_TAB_KEY
      ? legacyFiles
      : files.filter((f) => f.fiscalYear === effectiveTab)

  return (
    <div ref={menuContainerRef} className="relative inline-flex items-center gap-1.5">
      <button
        type="button"
        onClick={handleSaveToFolder}
        disabled={saving}
        className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-teal-400 bg-teal-600 px-2.5 py-1.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-teal-700 disabled:cursor-wait disabled:opacity-60"
        title={`${dirHandle.name}/${targetRelativePath} に今すぐ上書き保存します（編集停止1.5秒後に自動保存も動作します）`}
      >
        <Save className="h-3.5 w-3.5" />
        {saving ? '保存中...' : 'フォルダ上書き保存'}
      </button>

      {/* Auto-save status indicator */}
      {autoSaveStatus.state === 'pending' || autoSaveStatus.state === 'saving' ? (
        <span
          className="inline-flex items-center gap-1 rounded-md border border-teal-200 bg-teal-50 px-2 py-1 text-[11px] font-medium text-teal-800"
          title={`${targetRelativePath} へ自動保存しています`}
        >
          <Loader2 className="h-3 w-3 animate-spin" />
          自動保存中...
        </span>
      ) : autoSaveStatus.state === 'saved' ? (
        <span
          className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-800"
          title={`${targetRelativePath} へ自動保存済み`}
        >
          <Check className="h-3 w-3" />
          自動保存済み ({autoSaveStatus.timeLabel})
        </span>
      ) : autoSaveStatus.state === 'error' ? (
        <span
          className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2 py-1 text-[11px] font-medium text-red-700"
          title={autoSaveStatus.message}
        >
          <AlertCircle className="h-3 w-3" />
          自動保存失敗
        </span>
      ) : (
        <span
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-600"
          title={`編集後1.5秒で ${targetRelativePath} へ自動保存されます`}
        >
          自動保存ON
        </span>
      )}

      <button
        type="button"
        onClick={() => {
          const next = !menuOpen
          setMenuOpen(next)
          if (next) refreshFiles(dirHandle)
        }}
        className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-teal-300 bg-teal-50 px-2.5 py-1.5 text-xs font-semibold text-teal-800 transition hover:bg-teal-100"
        title={`接続中: ${dirHandle.name}（クリックして年度別YYYY-MM-DD.json一覧を表示）`}
      >
        <FolderCheck className="h-3.5 w-3.5 text-teal-700" />
        <span className="max-w-[110px] truncate">{dirHandle.name}</span>
        <span className="rounded bg-teal-200/70 px-1 text-[10px] font-bold text-teal-900">
          {files.length}
        </span>
        <ChevronDown className="h-3 w-3" />
      </button>

      {menuOpen && (
        <div className="absolute top-full right-0 z-50 mt-1.5 w-80 rounded-lg border border-slate-200 bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2">
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-slate-800">
                {dirHandle.name}
              </p>
              <p className="truncate text-[10px] text-slate-500">
                保存先: {targetRelativePath}（1.5秒自動保存）
              </p>
            </div>
            <button
              type="button"
              onClick={() => refreshFiles(dirHandle)}
              disabled={loadingFiles}
              className="cursor-pointer rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800 disabled:opacity-50"
              title="一覧を更新"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loadingFiles ? 'animate-spin' : ''}`}
              />
            </button>
          </div>

          {/* Fiscal-year & legacy switcher tabs */}
          {(fiscalYears.length > 0 || legacyFiles.length > 0) && (
            <div className="flex flex-wrap gap-1 border-b border-slate-200 bg-slate-50 px-2.5 py-1.5">
              {fiscalYears.map((fy) => {
                const count = files.filter((f) => f.fiscalYear === fy).length
                const isSelected = effectiveTab === fy
                return (
                  <button
                    key={fy}
                    type="button"
                    onClick={() => setSelectedTab(fy)}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold transition ${
                      isSelected
                        ? 'bg-teal-600 text-white'
                        : 'bg-white text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    <span>{fy}</span>
                    <span className="opacity-80">({count})</span>
                  </button>
                )
              })}
              {legacyFiles.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedTab(LEGACY_TAB_KEY)}
                  className={`inline-flex cursor-pointer items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold transition ${
                    effectiveTab === LEGACY_TAB_KEY
                      ? 'bg-slate-700 text-white'
                      : 'bg-white text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  <span>旧配置</span>
                  <span className="opacity-80">({legacyFiles.length})</span>
                </button>
              )}
            </div>
          )}

          <div className="max-h-60 overflow-y-auto p-1.5">
            {visibleFiles.length === 0 ? (
              <p className="px-2 py-4 text-center text-[11px] text-slate-500">
                {loadingFiles
                  ? '読み込み中...'
                  : 'この年度にJSONファイルはありません。「フォルダ上書き保存」または編集時の自動保存でフォルダごと自動作成されます。'}
              </p>
            ) : (
              <ul className="space-y-0.5">
                {visibleFiles.map((item) => {
                  const isCurrent = item.relativePath === targetRelativePath
                  return (
                    <li key={item.relativePath}>
                      <button
                        type="button"
                        onClick={() => handleOpenFile(item)}
                        className={`flex w-full cursor-pointer items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs transition ${
                          isCurrent
                            ? 'bg-teal-50 font-bold text-teal-900'
                            : 'text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-1.5">
                          <FileJson className="h-3.5 w-3.5 shrink-0 text-teal-600" />
                          <span className="truncate">{item.name}</span>
                          {item.location === 'json-root' && (
                            <span className="shrink-0 rounded bg-slate-200 px-1 py-0.5 text-[9px] font-medium text-slate-600">
                              json直下
                            </span>
                          )}
                          {item.location === 'root' && (
                            <span className="shrink-0 rounded bg-slate-200 px-1 py-0.5 text-[9px] font-medium text-slate-600">
                              直下
                            </span>
                          )}
                        </span>
                        {isCurrent && (
                          <span className="ml-2 shrink-0 rounded bg-teal-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                            編集中
                          </span>
                        )}
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-2.5 py-2">
            <button
              type="button"
              onClick={handleConnect}
              className="cursor-pointer rounded px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-200"
            >
              フォルダ変更...
            </button>
            <button
              type="button"
              onClick={handleDisconnect}
              className="inline-flex cursor-pointer items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-red-600 hover:bg-red-50"
            >
              <Unlink className="h-3 w-3" />
              接続解除
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
