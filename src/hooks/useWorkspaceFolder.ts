import { useCallback, useEffect, useRef, useState } from 'react'
import type { BulletinDocument } from '../types/bulletin'
import {
  getBulletinJsonFilename,
  serializeBulletinJson,
} from '../utils/storage'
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
  type WorkspacePermissionState,
} from '../utils/workspaceFolder'

const AUTO_SAVE_DEBOUNCE_MS = 1500
export const LEGACY_TAB_KEY = '__legacy__'

export type AutoSaveStatus =
  | { state: 'idle' }
  | { state: 'pending' }
  | { state: 'saving' }
  | { state: 'saved'; timeLabel: string }
  | { state: 'error'; message: string }

function formatHHMM(date: Date): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

export interface UseWorkspaceFolderOptions {
  doc: BulletinDocument
  onLoadDocument: (loaded: BulletinDocument, filename: string) => void
  onWorkspaceExcelFiles?: (files: WorkspaceExcelFileInfo[]) => Promise<void>
  onSaveSuccess?: () => void
  onDisconnectCleanup?: () => void
  onToast: (message: string, tone?: 'info' | 'error') => void
}

export function useWorkspaceFolder({
  doc,
  onLoadDocument,
  onWorkspaceExcelFiles,
  onSaveSuccess,
  onDisconnectCleanup,
  onToast,
}: UseWorkspaceFolderOptions) {
  const supported = isFileSystemAccessSupported()
  const [initialized, setInitialized] = useState(!supported)
  const [dirHandle, setDirHandle] = useState<WorkspaceDirectoryHandle | null>(
    null,
  )
  const [permissionState, setPermissionState] = useState<
    WorkspacePermissionState | 'none'
  >('none')
  const [needsReconnect, setNeedsReconnect] = useState(false)
  const [fiscalYears, setFiscalYears] = useState<string[]>([])
  const [files, setFiles] = useState<WorkspaceJsonFileInfo[]>([])
  const [selectedTab, setSelectedTab] = useState<string>(() =>
    getJapaneseFiscalYearLabel(doc.date),
  )
  const [loadingFiles, setLoadingFiles] = useState(false)
  const [saving, setSaving] = useState(false)
  const [autoSaveStatus, setAutoSaveStatus] = useState<AutoSaveStatus>({
    state: 'idle',
  })

  const lastSavedJsonRef = useRef<string | null>(null)
  const autoSaveTimerRef = useRef<number | null>(null)
  const writeInFlightRef = useRef<boolean>(false)
  const latestDocRef = useRef<BulletinDocument>(doc)
  latestDocRef.current = doc
  const onSaveSuccessRef = useRef(onSaveSuccess)
  onSaveSuccessRef.current = onSaveSuccess
  const onDisconnectCleanupRef = useRef(onDisconnectCleanup)
  onDisconnectCleanupRef.current = onDisconnectCleanup
  const onToastRef = useRef(onToast)
  onToastRef.current = onToast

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

  const refreshFilesRef = useRef(refreshFiles)
  refreshFilesRef.current = refreshFiles

  useEffect(() => {
    if (!supported) {
      setInitialized(true)
      return
    }
    let cancelled = false
    loadSavedWorkspaceHandle()
      .then(async (saved) => {
        if (cancelled) return
        if (!saved) {
          setPermissionState('none')
          return
        }
        const perm = await queryWorkspacePermission(saved, 'readwrite')
        if (cancelled) return
        setPermissionState(perm)
        if (perm === 'granted') {
          lastSavedJsonRef.current = serializeBulletinJson(latestDocRef.current)
          setAutoSaveStatus({ state: 'idle' })
          setDirHandle(saved)
          setNeedsReconnect(false)
          await refreshFilesRef.current(saved)
        } else {
          setDirHandle(saved)
          setNeedsReconnect(true)
        }
      })
      .finally(() => {
        if (!cancelled) {
          setInitialized(true)
        }
      })
    return () => {
      cancelled = true
    }
  }, [supported])

  // Real-time debounced auto-save to json/<YYYY年度>/主日週報_YYYY-MM-DD.json (1.5s)
  useEffect(() => {
    clearAutoSaveTimer()
    if (!supported || !dirHandle || needsReconnect) {
      return
    }

    const serialized = serializeBulletinJson(doc)
    if (lastSavedJsonRef.current === null) {
      lastSavedJsonRef.current = serialized
      return
    }
    if (serialized === lastSavedJsonRef.current) {
      return
    }

    setAutoSaveStatus({ state: 'pending' })

    const performAutoSave = async () => {
      autoSaveTimerRef.current = null
      if (writeInFlightRef.current) {
        autoSaveTimerRef.current = window.setTimeout(performAutoSave, 400)
        return
      }
      const snapshotDoc = latestDocRef.current
      const snapshotJson = serializeBulletinJson(snapshotDoc)
      const filename = getBulletinJsonFilename(snapshotDoc)

      writeInFlightRef.current = true
      setAutoSaveStatus({ state: 'saving' })
      try {
        await writeWorkspaceJsonFile(dirHandle, filename, snapshotDoc)
        lastSavedJsonRef.current = snapshotJson
        onSaveSuccessRef.current?.()
        const latestSerialized = serializeBulletinJson(latestDocRef.current)
        if (latestSerialized === snapshotJson) {
          setAutoSaveStatus({
            state: 'saved',
            timeLabel: formatHHMM(new Date()),
          })
        } else {
          setAutoSaveStatus({ state: 'pending' })
          if (autoSaveTimerRef.current === null) {
            autoSaveTimerRef.current = window.setTimeout(
              performAutoSave,
              AUTO_SAVE_DEBOUNCE_MS,
            )
          }
        }
        try {
          const listing = await listWorkspaceJsonFiles(dirHandle)
          applyListing(listing)
        } catch {
          // Ignore directory listing refresh error after successful write
        }
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : '作業フォルダへの自動保存に失敗しました'
        try {
          const currentPerm = await queryWorkspacePermission(
            dirHandle,
            'readwrite',
          )
          setPermissionState(currentPerm)
        } catch {
          // Ignore permission re-query failure
        }
        setAutoSaveStatus({
          state: 'error',
          message,
        })
        onToastRef.current(
          `作業フォルダへの自動保存に失敗しました: ${message}`,
          'error',
        )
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

  const targetFilename = getBulletinJsonFilename(doc)
  const targetRelativePath = getWorkspaceJsonRelativePath(doc)

  const refreshPermissionState = useCallback(async () => {
    if (!supported || !dirHandle) {
      setPermissionState('none')
      return
    }
    const perm = await queryWorkspacePermission(dirHandle, 'readwrite')
    setPermissionState(perm)
    setNeedsReconnect(perm !== 'granted')
  }, [dirHandle, supported])

  const dismissAutoSaveError = useCallback(() => {
    setAutoSaveStatus((prev) =>
      prev.state === 'error' ? { state: 'idle' } : prev,
    )
  }, [])

  const handleConnect = useCallback(async () => {
    if (!supported) return
    try {
      const picked = await pickWorkspaceDirectory()
      if (!picked) return
      let perm = await queryWorkspacePermission(picked, 'readwrite')
      if (perm !== 'granted') {
        perm = await requestWorkspacePermission(picked, 'readwrite')
        if (perm !== 'granted') {
          setPermissionState(perm)
          setDirHandle(picked)
          setNeedsReconnect(true)
          onToast('フォルダへの読み書き権限が許可されませんでした', 'error')
          return
        }
      }
      clearAutoSaveTimer()
      lastSavedJsonRef.current = serializeBulletinJson(latestDocRef.current)
      setAutoSaveStatus({ state: 'idle' })
      setPermissionState('granted')
      setSelectedTab(getJapaneseFiscalYearLabel(latestDocRef.current.date))
      setDirHandle(picked)
      setNeedsReconnect(false)
      await refreshFiles(picked)
      onToast(`作業フォルダ「${picked.name}」に接続しました`)
    } catch (err) {
      onToast(
        err instanceof Error
          ? `フォルダ選択に失敗しました: ${err.message}`
          : '作業フォルダに接続できませんでした',
        'error',
      )
    }
  }, [clearAutoSaveTimer, onToast, refreshFiles, supported])

  const handleReconnect = useCallback(async () => {
    if (!dirHandle) {
      await handleConnect()
      return
    }
    const perm = await requestWorkspacePermission(dirHandle, 'readwrite')
    setPermissionState(perm)
    if (perm === 'granted') {
      clearAutoSaveTimer()
      lastSavedJsonRef.current = serializeBulletinJson(latestDocRef.current)
      setAutoSaveStatus({ state: 'idle' })
      setSelectedTab(getJapaneseFiscalYearLabel(latestDocRef.current.date))
      setNeedsReconnect(false)
      await refreshFiles(dirHandle)
      onToast(`作業フォルダ「${dirHandle.name}」に再接続しました`)
    } else {
      onToast(
        '再接続が許可されませんでした。別のフォルダを選択するか接続を解除してください。',
        'error',
      )
    }
  }, [clearAutoSaveTimer, dirHandle, handleConnect, onToast, refreshFiles])

  const handleDisconnect = useCallback(async () => {
    clearAutoSaveTimer()
    lastSavedJsonRef.current = null
    setAutoSaveStatus({ state: 'idle' })
    await clearSavedWorkspaceHandle()
    setDirHandle(null)
    setPermissionState('none')
    setNeedsReconnect(false)
    setFiscalYears([])
    setFiles([])
    onDisconnectCleanupRef.current?.()
    onToast(
      '作業フォルダの接続を解除し、ハンドルとメモリ上の個人情報を消去しました',
    )
  }, [clearAutoSaveTimer, onToast])

  const handleSaveToFolder = useCallback(async () => {
    if (!dirHandle || saving || writeInFlightRef.current) return
    clearAutoSaveTimer()
    writeInFlightRef.current = true
    setSaving(true)
    setAutoSaveStatus({ state: 'saving' })
    try {
      const serialized = serializeBulletinJson(doc)
      const { relativePath } = await writeWorkspaceJsonFile(
        dirHandle,
        targetFilename,
        doc,
      )
      lastSavedJsonRef.current = serialized
      onSaveSuccessRef.current?.()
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
  }, [clearAutoSaveTimer, dirHandle, doc, onToast, refreshFiles, saving, targetFilename])

  const handleOpenFile = useCallback(
    async (item: WorkspaceJsonFileInfo): Promise<boolean> => {
      try {
        clearAutoSaveTimer()
        const loaded = await readWorkspaceJsonFile(item.handle)
        lastSavedJsonRef.current = serializeBulletinJson(loaded)
        setAutoSaveStatus({ state: 'idle' })
        setSelectedTab(
          item.fiscalYear ?? getJapaneseFiscalYearLabel(loaded.date),
        )
        onLoadDocument(loaded, item.name)
        return true
      } catch (err) {
        onToast(
          err instanceof Error
            ? `${item.name} の読込に失敗しました: ${err.message}`
            : `${item.name} の読み込みに失敗しました`,
          'error',
        )
        return false
      }
    },
    [clearAutoSaveTimer, onLoadDocument, onToast],
  )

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

  return {
    supported,
    initialized,
    dirHandle,
    permissionState,
    needsReconnect,
    fiscalYears,
    files,
    legacyFiles,
    effectiveTab,
    visibleFiles,
    setSelectedTab,
    loadingFiles,
    saving,
    autoSaveStatus,
    targetFilename,
    targetRelativePath,
    refreshFiles,
    refreshPermissionState,
    dismissAutoSaveError,
    handleConnect,
    handleReconnect,
    handleDisconnect,
    handleSaveToFolder,
    handleOpenFile,
  }
}

export type UseWorkspaceFolderReturn = ReturnType<typeof useWorkspaceFolder>
