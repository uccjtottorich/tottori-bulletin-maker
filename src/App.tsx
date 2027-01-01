import './styles/m3-tokens.css'
import './editorFinish.css'
import './mobileEditor.css'
import { useMobileFocus } from './hooks/useMobileFocus'
import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  AlertTriangle,
  CalendarPlus,
  Check,
  Download,
  FolderOpen,
  FolderSync,
  Loader2,
  Menu,
  ChevronRight,
  Printer,
  RefreshCw,
  Shield,
  Undo2,
  WifiOff,
  X,
} from 'lucide-react'
import { CarryOverModal } from './components/CarryOverModal'
import { DataArchiveDrawer } from './components/DataArchiveDrawer'
import { LegacyMigrationBanner } from './components/LegacyMigrationBanner'
import { PageDensityControl } from './components/PageDensityControl'
import { Page1Editor } from './components/editor/Page1Editor'
import { Page2Editor } from './components/editor/Page2Editor'
import { Page3Editor } from './components/editor/Page3Editor'
import { Page4Editor } from './components/editor/Page4Editor'
import type { PageDOMRefs } from './components/preview/A5PageFrame'
import { PreviewPane } from './components/preview/PreviewPane'
import { PrintSheets } from './components/preview/PrintSheets'
import { TottoriChurchLogo } from './components/TottoriChurchLogo'
import { YomiganaDictModal } from './components/YomiganaDictModal'
import { createSamplePreset } from './data/samplePreset'
import { useWorkspaceFolder } from './hooks/useWorkspaceFolder'
import type {
  BulletinDocument,
  ChurchHeaderLayout,
  CustomDefaultsStore,
  CustomLayoutDefault,
  EditorSectionId,
  FontFamilyKey,
  LeaderLineStyle,
  LongLabelStyle,
  NextWeekHymnsPsalmStyle,
  PageDensitySettings,
  PageKey,
  PageMeasurement,
  PreviewMode,
  RegularMeetingsDefaultPreset,
  ServiceTitleStyle,
  ServiceTitleStyleKey,
} from './types/bulletin'
import {
  computeAutoFit,
  isLongLabelStyleModified,
  normalizeRegularMeetings,
} from './utils/autoFit'
import { addDaysIso, carryOverToNextWeek } from './utils/carryOver'
import {
  clearSavedChurchHeaderLayoutDefault,
  loadSavedChurchHeaderLayoutDefault,
  saveChurchHeaderLayoutDefault,
} from './utils/churchHeaderLayout'
import {
  clearCustomDefaults,
  getBlockDefaultId,
  getEffectiveLeaderLineDefault,
  getEffectiveNextWeekHymnsPsalmDefault,
  getEffectiveRegularMeetingItemTuningDefault,
  getEffectiveRegularMeetingsLayoutDefault,
  getEffectiveRegularMeetingsStyleDefault,
  getEffectiveServiceTitleDefault,
  hasAnyCustomDefaults,
  loadCustomDefaults,
  saveCustomDefaults,
} from './utils/customDefaults'
import { getLongOrderLabelItems } from './utils/worshipOrder'
import {
  applyMasterDataToBulletin,
  applyNextWeekPreviewFromSchedule,
  createEmptyMasterData,
  detectAndParseExcelFile,
  type MasterApplyScope,
  type MasterDataCache,
  type ScheduleMasterData,
} from './utils/excelMasterData'
import {
  detectLegacyLocalStorageData,
  exportLegacyBackupJson,
  purgeLegacyLocalStorageData,
  type LegacyCacheSnapshot,
} from './utils/legacyMigration'
import {
  clearDraftFromSessionStorage,
  exportBulletinJson,
  extractYomiganaDictFromJson,
  getBulletinPrintTitle,
  loadDraftFromSessionStorageWithStatus,
  parseBulletinJson,
  saveDraftToSessionStorage,
  type SessionDraftLoadResult,
} from './utils/storage'
import {
  loadYomiganaDict,
  mergeYomiganaDict,
  saveYomiganaDict,
  type YomiganaDict,
} from './utils/yomiganaDict'
import { formatJapaneseDate } from './utils/textSanitize'
import {
  loadEditorTheme,
  loadPreviewMode,
  loadSharedPcMode,
  saveEditorTheme,
  savePreviewMode,
  saveSharedPcMode,
  type EditorTheme,
} from './utils/uiStorage'

const DEFAULT_DOCUMENT_TITLE = '主日礼拝週報エディタ'

const PAGE_TABS: Array<{
  key: PageKey
  num: string
  compact: string
  short: string
  label: string
}> = [
  { key: 'page1', num: '1', compact: '式順', short: '表紙・式順', label: '1面（表紙・礼拝式順）' },
  {
    key: 'page2',
    num: '2',
    compact: '予定',
    short: '予定・お知らせ',
    label: '2面（集会予定・お知らせ前半）',
  },
  {
    key: 'page3',
    num: '3',
    compact: '報告',
    short: '記念日・報告',
    label: '3面（お知らせ後半・記念日・報告）',
  },
  {
    key: 'page4',
    num: '4',
    compact: '予告',
    short: '裏表紙・予告',
    label: '4面（裏表紙・次週予告・説教メモ）',
  },
]

export function App() {
  const [customDefaults, setCustomDefaults] = useState<CustomDefaultsStore>(() =>
    loadCustomDefaults(),
  )
  const [savedChurchHeaderLayoutDefault, setSavedChurchHeaderLayoutDefault] =
    useState<ChurchHeaderLayout | null>(() =>
      loadSavedChurchHeaderLayoutDefault(),
    )
  const [sharedPcMode, setSharedPcMode] = useState<boolean>(() =>
    loadSharedPcMode(),
  )
  const [initialDraftLoad] = useState<SessionDraftLoadResult>(() => {
    if (sharedPcMode) {
      clearDraftFromSessionStorage()
      return {
        doc: createSamplePreset(customDefaults),
        unsupportedSchemaError: null,
      }
    }
    return loadDraftFromSessionStorageWithStatus(customDefaults)
  })
  const [doc, setDoc] = useState<BulletinDocument>(() => initialDraftLoad.doc)
  const [
    sessionSaveBlockedByUnsupportedSchema,
    setSessionSaveBlockedByUnsupportedSchema,
  ] = useState<boolean>(() => Boolean(initialDraftLoad.unsupportedSchemaError))
  const [mobilePreview, setMobilePreview] = useState(false)
  const [mobileMenu, setMobileMenu] = useState(false)
  const [activePage, setActivePage] = useState<PageKey>('page1')
  const [previewMode, setPreviewMode] = useState<PreviewMode>(() =>
    loadPreviewMode(),
  )
  const [editorTheme, setEditorTheme] = useState<EditorTheme>(() =>
    loadEditorTheme(),
  )
  const [tabScrollSeq, setTabScrollSeq] = useState(0)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [yomiganaDict, setYomiganaDict] = useState<YomiganaDict>(() =>
    loadYomiganaDict(),
  )
  const [yomiganaDictModalOpen, setYomiganaDictModalOpen] = useState(false)

  const [measurements, setMeasurements] = useState<
    Partial<Record<PageKey, PageMeasurement>>
  >({})
  const [toast, setToast] = useState<{
    id: number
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
    createEmptyMasterData(),
  )
  const [legacySnapshot, setLegacySnapshot] =
    useState<LegacyCacheSnapshot | null>(() => detectLegacyLocalStorageData())
  const [legacyBackupSaved, setLegacyBackupSaved] = useState(false)
  const [highlightedSection, setHighlightedSection] =
    useState<EditorSectionId | null>(null)
  const [expandRequest, setExpandRequest] = useState<{
    sectionId: EditorSectionId
    seq: number
  } | null>(null)
  const [selectedPageImage, setSelectedPageImage] = useState<{
    page: 'page2' | 'page3'
    id: string
  } | null>(null)
  const selectedPageImageRef = useRef(selectedPageImage)
  selectedPageImageRef.current = selectedPageImage

  const pageRefs = useRef<Partial<Record<PageKey, PageDOMRefs>>>({})
  const highlightTimerRef = useRef<number | null>(null)
  const suppressNextSessionSaveRef = useRef(false)

  const showToast = useCallback(
    (message: string, tone: 'info' | 'error' = 'info') => {
      setToast({ id: Date.now() + Math.random(), message, tone })
    },
    [],
  )

  const { section: focusedSection, finishEditing } = useMobileFocus()
  const currentTab = PAGE_TABS.find(tab => tab.key === activePage)!

  useEffect(() => {
    if (initialDraftLoad.unsupportedSchemaError) {
      showToast(initialDraftLoad.unsupportedSchemaError.message, 'error')
    }
  }, [initialDraftLoad.unsupportedSchemaError, showToast])

  useEffect(() => {
    if (!toast) return
    const delayMs = toast.tone === 'error' ? 6500 : 2500
    const timer = window.setTimeout(() => {
      setToast(null)
    }, delayMs)
    return () => {
      window.clearTimeout(timer)
    }
  }, [toast])

  useEffect(() => {
    savePreviewMode(previewMode)
  }, [previewMode])

  useEffect(() => {
    document.documentElement.dataset.theme = editorTheme
  }, [editorTheme])

  const handleThemeChange = useCallback((next: EditorTheme) => {
    setEditorTheme(next)
    saveEditorTheme(next)
  }, [])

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

  useEffect(() => {
    const handleBeforePrint = () => {
      document.title = getBulletinPrintTitle({ date: doc.date })
    }
    const handleAfterPrint = () => {
      document.title = DEFAULT_DOCUMENT_TITLE
    }
    window.addEventListener('beforeprint', handleBeforePrint)
    window.addEventListener('afterprint', handleAfterPrint)
    return () => {
      window.removeEventListener('beforeprint', handleBeforePrint)
      window.removeEventListener('afterprint', handleAfterPrint)
      document.title = DEFAULT_DOCUMENT_TITLE
    }
  }, [doc.date])

  const handlePrint = useCallback(() => {
    document.title = getBulletinPrintTitle({ date: doc.date })
    try {
      window.print()
    } catch {
      document.title = DEFAULT_DOCUMENT_TITLE
    }
  }, [doc.date])

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current) {
        window.clearTimeout(highlightTimerRef.current)
      }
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
          current.availableHeight === measurement.availableHeight &&
          current.overflowPx === measurement.overflowPx &&
          current.isOverflowing === measurement.isOverflowing &&
          Math.abs(current.occupancy - measurement.occupancy) < 1e-4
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

  const updateCustomDefaults = useCallback(
    (updater: (prev: CustomDefaultsStore) => CustomDefaultsStore) => {
      setCustomDefaults((prev) => {
        const next = updater(prev)
        saveCustomDefaults(next)
        return next
      })
    },
    [],
  )

  const handleSavePageDefault = useCallback(
    (pageKey: PageKey, layout: CustomLayoutDefault) => {
      updateCustomDefaults((prev) => ({
        ...prev,
        pages: {
          ...(prev.pages ?? {}),
          [pageKey]: { ...layout },
        },
      }))
    },
    [updateCustomDefaults],
  )

  const handleSaveBlockDefault = useCallback(
    (pageKey: PageKey, blockKey: string, layout: CustomLayoutDefault) => {
      const id = getBlockDefaultId(pageKey, blockKey)
      updateCustomDefaults((prev) => ({
        ...prev,
        blocks: {
          ...(prev.blocks ?? {}),
          [id]: { ...layout },
        },
      }))
    },
    [updateCustomDefaults],
  )

  const handleSaveServiceTitleStyleDefault = useCallback(
    (key: ServiceTitleStyleKey, style: ServiceTitleStyle) => {
      updateCustomDefaults((prev) => ({
        ...prev,
        serviceTitleStyles: {
          ...(prev.serviceTitleStyles ?? {}),
          [key]: { ...style },
        },
      }))
    },
    [updateCustomDefaults],
  )

  const handleSaveNextWeekHymnsPsalmStyleDefault = useCallback(
    (style: NextWeekHymnsPsalmStyle) => {
      updateCustomDefaults((prev) => ({
        ...prev,
        nextWeekHymnsPsalmStyle: { ...style },
      }))
    },
    [updateCustomDefaults],
  )

  const handleSaveRegularMeetingsDefault = useCallback(
    (preset: RegularMeetingsDefaultPreset) => {
      updateCustomDefaults((prev) => ({
        ...prev,
        regularMeetingsStyle: { ...preset.style },
        regularMeetingsPreset: {
          style: { ...preset.style },
          columns: preset.columns,
          position: preset.position,
          labelStyle: preset.labelStyle,
          items: normalizeRegularMeetings(preset.items, []),
        },
      }))
    },
    [updateCustomDefaults],
  )

  const handleSaveLeaderLineDefault = useCallback(
    (style: LeaderLineStyle) => {
      updateCustomDefaults((prev) => ({
        ...prev,
        leaderLineStyle: style,
      }))
    },
    [updateCustomDefaults],
  )

  const handleSaveLongLabelDefault = useCallback(
    (rowKey: string, style: LongLabelStyle) => {
      updateCustomDefaults((prev) => ({
        ...prev,
        longLabelOverrides: {
          ...(prev.longLabelOverrides ?? {}),
          [rowKey]: { ...style },
        },
      }))
    },
    [updateCustomDefaults],
  )

  const handleSaveOfferingLongLabelDefault = useCallback(
    (style: LongLabelStyle) => {
      updateCustomDefaults((prev) => ({
        ...prev,
        offeringLongLabel: { ...style },
      }))
    },
    [updateCustomDefaults],
  )

  const handleSaveChurchHeaderLayoutDefault = useCallback(
    (layout: ChurchHeaderLayout) => {
      setSavedChurchHeaderLayoutDefault(saveChurchHeaderLayoutDefault(layout))
    },
    [],
  )

  const handleResetCustomDefaults = useCallback(() => {
    if (
      window.confirm(
        '保存されている微調整のデフォルト基準値をすべて工場出荷時の初期値に戻しますか？',
      )
    ) {
      setCustomDefaults(clearCustomDefaults())
      clearSavedChurchHeaderLayoutDefault()
      setSavedChurchHeaderLayoutDefault(null)
      showToast('微調整の基準値を初期値に戻しました')
    }
  }, [showToast])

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
        customDefaults,
      )
      handleDensityChange(pageKey, result.next)

      const pageNum = pageKey.replace('page', '')
      const pct = Math.round(result.measurement.occupancy * 100)
      if (result.status === 'overflow-at-min') {
        showToast(
          `${pageNum}面: 行間・間隔の最小値でも収まりきりませんでした（${pct}%）。文字サイズや文章量を調整してください。`,
        )
      } else if (result.status === 'at-max') {
        showToast(`${pageNum}面: 調整上限に達しました（占有率 ${pct}%）`)
      } else if (result.status === 'already-optimal') {
        showToast(
          `${pageNum}面: 行間・間隔はすでに最適なバランスです（占有率 ${pct}%）`,
        )
      } else {
        showToast(`${pageNum}面の行間・間隔を自動調整しました（占有率 ${pct}%）`)
      }
    },
    [customDefaults, doc.density, handleDensityChange, showToast],
  )

  const handleChangeYomiganaDict = useCallback((next: YomiganaDict) => {
    setYomiganaDict(next)
    saveYomiganaDict(next)
  }, [])

  const handleExportJson = () => {
    const filename = exportBulletinJson(doc, yomiganaDict)
    showToast(`${filename} を保存しました`)
  }

  const handleImportJson = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ): Promise<boolean> => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return false

    if (!file.name.toLowerCase().endsWith('.json')) {
      showToast('JSONファイル（.json）を選択してください', 'error')
      return false
    }

    try {
      const text = await file.text()
      let parsed: BulletinDocument
      try {
        parsed = parseBulletinJson(text)
      } catch (err) {
        if (err instanceof SyntaxError) {
          showToast('JSONファイル（.json）を選択してください', 'error')
          return false
        }
        throw err
      }
      const importedDict = extractYomiganaDictFromJson(text)
      let dictMsg = ''
      if (importedDict && Object.keys(importedDict).length > 0) {
        const merged = mergeYomiganaDict(yomiganaDict, importedDict)
        setYomiganaDict(merged)
        saveYomiganaDict(merged)
        dictMsg = `（ふりがな辞書 ${Object.keys(importedDict).length}件を統合）`
      }
      setUndoSnapshot({
        doc,
        label: `JSON読込前の状態（No.${doc.issueNumber}）`,
      })
      setSessionSaveBlockedByUnsupportedSchema(false)
      setSelectedPageImage(null)
      setDoc(parsed)
      setMeasurements({})
      showToast(`${file.name} を読み込みました${dictMsg}`)
      return true
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'JSONファイルの読み込みに失敗しました',
        'error',
      )
      return false
    }
  }

  const handleLoadFromWorkspace = useCallback(
    (loaded: BulletinDocument, filename: string) => {
      setUndoSnapshot({
        doc,
        label: `読込前の状態（No.${doc.issueNumber}）`,
      })
      setSessionSaveBlockedByUnsupportedSchema(false)
      setSelectedPageImage(null)
      setDoc(loaded)
      setMeasurements({})
      showToast(`${filename} を作業フォルダから読み込みました`)
    },
    [doc, showToast],
  )

  const handleWorkspaceExcelFiles = useCallback(
    async (
      excelFiles: Array<{
        name: string
        relativePath: string
        handle: { getFile: () => Promise<File> }
      }>,
    ) => {
      let parsedSchedule: MasterDataCache['schedule'] = null
      let parsedAnniversaries: MasterDataCache['anniversaries'] = null
      const detected: string[] = []

      for (const item of excelFiles) {
        if (parsedSchedule && parsedAnniversaries) break
        try {
          const file = await item.handle.getFile()
          const buf = await file.arrayBuffer()
          const parsed = detectAndParseExcelFile(buf, item.name)
          if (parsed.kind === 'schedule' && !parsedSchedule) {
            parsedSchedule = parsed.data
            detected.push(`月予定表(${item.relativePath})`)
          } else if (parsed.kind === 'anniversaries' && !parsedAnniversaries) {
            parsedAnniversaries = parsed.data
            detected.push(`記念日(${item.relativePath})`)
          }
        } catch {
          // Skip unrecognized Excel workbooks silently during folder scan
        }
      }

      if (detected.length > 0) {
        setMasterData((prev) => ({
          schedule: parsedSchedule ?? prev.schedule,
          anniversaries: parsedAnniversaries ?? prev.anniversaries,
        }))
        showToast(
          `作業フォルダからマスターExcelをメモリへ自動読込しました: ${detected.join('・')}`,
        )
      }
    },
    [showToast],
  )

  const handleClearPersonalMemory = useCallback(() => {
    suppressNextSessionSaveRef.current = true
    setSessionSaveBlockedByUnsupportedSchema(false)
    clearDraftFromSessionStorage()
    setMasterData(createEmptyMasterData())
    setSelectedPageImage(null)
    setDoc(createSamplePreset(customDefaults))
    setUndoSnapshot(null)
    setMeasurements({})
  }, [customDefaults])

  const workspace = useWorkspaceFolder({
    doc,
    onLoadDocument: handleLoadFromWorkspace,
    onWorkspaceExcelFiles: handleWorkspaceExcelFiles,
    onSaveSuccess: clearDraftFromSessionStorage,
    onDisconnectCleanup: handleClearPersonalMemory,
    onToast: showToast,
  })

  const isWorkspaceConnected =
    workspace.supported &&
    Boolean(workspace.dirHandle) &&
    !workspace.needsReconnect

  useEffect(() => {
    if (sharedPcMode) {
      setSessionSaveBlockedByUnsupportedSchema(false)
      clearDraftFromSessionStorage()
      return
    }
    if (sessionSaveBlockedByUnsupportedSchema) {
      return
    }
    if (!workspace.initialized) return
    if (isWorkspaceConnected) {
      clearDraftFromSessionStorage()
      return
    }
    if (suppressNextSessionSaveRef.current) {
      suppressNextSessionSaveRef.current = false
      return
    }
    saveDraftToSessionStorage(doc)
  }, [
    doc,
    isWorkspaceConnected,
    sessionSaveBlockedByUnsupportedSchema,
    sharedPcMode,
    workspace.initialized,
  ])

  const handleToggleSharedPcMode = useCallback(
    (enabled: boolean) => {
      setSharedPcMode(enabled)
      saveSharedPcMode(enabled)
      if (enabled) {
        clearDraftFromSessionStorage()
        showToast(
          '共有PCモードを有効にしました（sessionStorageへの一時保存を停止・消去）',
        )
      } else {
        saveDraftToSessionStorage(doc)
        showToast('共有PCモードを解除しました（フォルダ未接続時はタブ内一時保存ON）')
      }
    },
    [doc, showToast],
  )

  const handleDownloadLegacyBackup = useCallback(() => {
    if (!legacySnapshot) return
    const filename = exportLegacyBackupJson(legacySnapshot)
    setLegacyBackupSaved(true)
    showToast(`旧データのバックアップ「${filename}」を保存しました`)
  }, [legacySnapshot, showToast])

  const handleRestoreLegacyDoc = useCallback(() => {
    const parsedDoc = legacySnapshot?.docSummary?.parsedDoc
    if (!parsedDoc) return
    setUndoSnapshot({
      doc,
      label: `旧データ読込前の状態（No.${doc.issueNumber}）`,
    })
    setSessionSaveBlockedByUnsupportedSchema(false)
    setDoc(parsedDoc)
    setMeasurements({})
    showToast(
      `旧キャッシュの週報（No.${parsedDoc.issueNumber}）を編集画面へ読み込みました`,
    )
  }, [doc, legacySnapshot, showToast])

  const handlePurgeLegacyCache = useCallback(() => {
    if (!legacySnapshot) return
    const count = purgeLegacyLocalStorageData(legacySnapshot)
    setLegacySnapshot(null)
    setLegacyBackupSaved(false)
    showToast(`旧バージョンの localStorage キャッシュ（${count}件）を消去しました`)
  }, [legacySnapshot, showToast])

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
      setMeasurements({})
      if (appliedItems.length > 0) {
        const suffix = warnings.length > 0 ? `（※${warnings.join(' / ')}）` : ''
        showToast(`補完完了: ${appliedItems.join('・')}${suffix}`)
      } else if (warnings.length > 0) {
        showToast(warnings.join(' / '), 'error')
      }
    },
    [doc, masterData, showToast],
  )

  const handleScheduleLoaded = useCallback(
    (schedule: ScheduleMasterData): boolean => {
      const { nextDoc, applied } = applyNextWeekPreviewFromSchedule(
        doc,
        schedule,
        { onlyFillEmpty: true },
      )
      if (!applied) return false
      setUndoSnapshot({
        doc,
        label: `月予定表読込前の状態（No.${doc.issueNumber}）`,
      })
      setDoc(nextDoc)
      setMeasurements({})
      return true
    },
    [doc],
  )

  const handleResetSample = () => {
    if (
      window.confirm(
        '現在の編集内容を破棄して、初期サンプルデータに戻しますか？',
      )
    ) {
      setSessionSaveBlockedByUnsupportedSchema(false)
      setSelectedPageImage(null)
      setDoc(createSamplePreset(customDefaults))
      setMeasurements({})
      setUndoSnapshot(null)
      showToast('初期サンプルデータを復元しました')
    }
  }

  const handleConfirmCarryOver = () => {
    setUndoSnapshot({
      doc,
      label: `繰越前の状態（No.${doc.issueNumber}）`,
    })
    setSessionSaveBlockedByUnsupportedSchema(false)
    const nextDoc = carryOverToNextWeek(doc, customDefaults, masterData.schedule)
    const hasNextWeekSchedule = Boolean(
      masterData.schedule?.weeks[addDaysIso(nextDoc.date, 7)],
    )
    setSelectedPageImage(null)
    setDoc(nextDoc)
    setMeasurements({})
    setCarryOverOpen(false)
    setActivePage('page1')
    setTabScrollSeq((s) => s + 1)
    showToast(
      `No.${nextDoc.issueNumber}（${formatJapaneseDate(nextDoc.date)}）へ繰り越しました${
        hasNextWeekSchedule ? '（次週礼拝予告の奉仕者を月予定表から補完）' : ''
      }`,
    )
  }

  const handleBeforeBulkChange = (undoLabel: string, toastMessage?: string) => {
    setUndoSnapshot({ doc, label: undoLabel })
    if (toastMessage) showToast(toastMessage)
  }

  const handleUndoSnapshot = () => {
    if (!undoSnapshot) return
    setDoc(undoSnapshot.doc)
    setMeasurements({})
    showToast(`${undoSnapshot.label} に戻しました`)
    setUndoSnapshot(null)
  }

  const handleLeftTabClick = (page: PageKey) => {
    setActivePage(page)
    setMobileMenu(false)
    setTabScrollSeq((s) => s + 1)
  }

  const handleSelectPreviewSection = useCallback(
    (page: PageKey, sectionId: EditorSectionId) => {
      setSelectedPageImage(null)
      setActivePage(page)
      setMobilePreview(false)
      setExpandRequest({ sectionId, seq: Date.now() })

      if (highlightTimerRef.current) {
        window.clearTimeout(highlightTimerRef.current)
      }
      setHighlightedSection(sectionId)
      highlightTimerRef.current = window.setTimeout(() => {
        setHighlightedSection(null)
      }, 1650)
    },
    [],
  )

  const handleSelectPageImage = useCallback(
    (selection: { page: 'page2' | 'page3'; id: string } | null) => {
      const prev = selectedPageImageRef.current
      if (!selection) {
        if (prev !== null) setSelectedPageImage(null)
        return
      }
      if (prev?.page === selection.page && prev.id === selection.id) {
        return
      }
      selectedPageImageRef.current = selection
      setSelectedPageImage(selection)
      const targetSection: EditorSectionId =
        selection.page === 'page2' ? 'p2-images' : 'p3-images'
      setActivePage(selection.page)
      setExpandRequest({ sectionId: targetSection, seq: Date.now() })
    },
    [],
  )

  const handleMovePageImage = useCallback(
    (page: 'page2' | 'page3', id: string, pos: { x: number; y: number }) => {
      setDoc((prev) => ({
        ...prev,
        [page]: {
          ...prev[page],
          pageImages: (prev[page].pageImages ?? []).map((img) =>
            img.id === id ? { ...img, x: pos.x, y: pos.y } : img,
          ),
        },
      }))
    },
    [],
  )

  const overflowPages = (Object.keys(measurements) as PageKey[]).filter(
    (k) => measurements[k]?.isOverflowing,
  )

  const renderAutoSaveBadge = () => {
    if (!workspace.supported || !workspace.dirHandle) {
      if (sharedPcMode) {
        return (
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-indigo-300 bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-800 transition hover:bg-indigo-100"
            title="共有PCモードが有効です。編集内容はブラウザメモリのみに保持され、sessionStorage等への一時保存は行いません。"
          >
            <Shield className="h-3 w-3" />
            共有PCモード（一時保存オフ）
          </button>
        )
      }
      return (
        <span
          className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600"
          title="作業フォルダ未接続のため、編集内容は現在のタブのみ（sessionStorage）に一時保持されます。タブを閉じると消去されますので、長期保存は「データ・保管庫」からフォルダ接続またはJSON保存をご利用ください。"
        >
          <Check className="h-3 w-3 text-slate-500" />
          一時保存（タブ終了で消去）
        </span>
      )
    }

    if (workspace.needsReconnect) {
      const isDenied = workspace.permissionState === 'denied'
      return (
        <button
          type="button"
          onClick={() =>
            isDenied ? setDrawerOpen(true) : workspace.handleReconnect()
          }
          className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
            isDenied
              ? 'border-red-300 bg-red-50 text-red-800 hover:bg-red-100'
              : 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
          }`}
          title={
            isDenied
              ? `保存済みの作業フォルダ「${workspace.dirHandle.name}」への権限が拒否されています（「データ・保管庫」から確認・解除できます）`
              : `保存済みの作業フォルダ「${workspace.dirHandle.name}」へのアクセスを再許可します`
          }
        >
          {isDenied ? (
            <AlertCircle className="h-3 w-3" />
          ) : (
            <FolderSync className="h-3 w-3" />
          )}
          {isDenied
            ? `権限エラー: ${workspace.dirHandle.name}`
            : `再接続: ${workspace.dirHandle.name}`}
        </button>
      )
    }

    const st = workspace.autoSaveStatus
    if (st.state === 'pending' || st.state === 'saving') {
      return (
        <span
          className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-medium text-teal-800"
          title={`${workspace.targetRelativePath} へ自動保存しています`}
        >
          <Loader2 className="h-3 w-3 animate-spin" />
          自動保存中...
        </span>
      )
    }
    if (st.state === 'saved') {
      return (
        <span
          className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-800"
          title={`${workspace.targetRelativePath} へ自動保存済み`}
        >
          <Check className="h-3 w-3" />
          自動保存済み ({st.timeLabel})
        </span>
      )
    }
    if (st.state === 'error') {
      return (
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-red-400 bg-red-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-2xs transition hover:bg-red-700"
          title={st.message}
        >
          <AlertCircle className="h-3 w-3" />
          自動保存失敗（要確認）
        </button>
      )
    }
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50/70 px-2.5 py-1 text-[11px] font-medium text-teal-800"
        title={`編集後1.5秒で ${workspace.dirHandle.name}/${workspace.targetRelativePath} へ自動保存されます`}
      >
        <Check className="h-3 w-3 text-teal-600" />
        自動保存ON
      </span>
    )
  }

  return (
    <>
      <div
        data-theme={editorTheme}
        data-typing={focusedSection !== null && !mobilePreview}
        data-view={mobilePreview ? 'preview' : 'edit'}
        className="editor-theme-root no-print relative flex h-screen flex-col overflow-hidden bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface)]"
      >
        {/* Simplified Global Top Header */}
        <header onKeyDown={e => {
          if (mobileMenu && e.key === 'Escape') {
            setMobileMenu(false)
            e.currentTarget.querySelector<HTMLButtonElement>('[aria-controls="file-actions"]')?.focus()
          }
        }} className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--md-sys-outline-hairline)] bg-[var(--md-sys-color-surface-container-lowest)] px-4 py-2 shadow-2xs">
          <div className="header-info flex flex-wrap items-center gap-3">
            <div className="desktop-title flex items-center gap-2.5">
              <TottoriChurchLogo className="church-logo h-9 w-9 shrink-0" />
              <div>
                <h1 className="text-sm font-bold tracking-tight text-[var(--theme-text-main)]">
                  主日礼拝週報エディタ
                </h1>
                <p className="text-[11px] text-slate-500">
                  No.{doc.issueNumber} / {formatJapaneseDate(doc.date)}
                </p>
              </div>
            </div>

            <div className="phone-only mobile-issue min-w-0 items-center gap-1.5 text-white">
              <TottoriChurchLogo className="church-logo h-7 w-7 shrink-0" />
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="flex w-full items-center gap-1 text-sm font-bold">
                  <span className="truncate">週報 No.{doc.issueNumber}</span>
                  {isOffline && <WifiOff aria-label="オフライン" className="h-4 w-4 shrink-0" />}
                </span>
                <span className="w-full truncate text-[11px]">{formatJapaneseDate(doc.date)}</span>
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

          {focusedSection && (
            <div className="mobile-focus-bar">
              <span className="flex shrink-0 items-center gap-1.5 font-semibold">
                <span className="focus-page">{currentTab.num}</span>
                {currentTab.compact}
              </span>
              <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 opacity-70" />
              <span className="min-w-0 flex-1 truncate">{focusedSection}</span>
              <button
                type="button"
                className="flex items-center justify-center gap-1 px-3 font-bold"
                onPointerDown={e => e.preventDefault()}
                onClick={finishEditing}
              >
                完了 <Check className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}
          <div className="phone-only view-switch gap-1" role="group" aria-label="表示切替">
            {['編集', 'プレビュー'].map((label, i) => (
              <button
                key={label}
                type="button"
                aria-pressed={mobilePreview === Boolean(i)}
                className="px-2 text-sm font-semibold"
                onClick={() => {
                  setMobileMenu(false)
                  setMobilePreview(Boolean(i))
                  if (i) setTabScrollSeq(s => s + 1)
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="phone-only mobile-menu-toggle relative justify-center text-white"
            aria-expanded={mobileMenu}
            aria-controls="file-actions"
            aria-label={mobileMenu ? 'メニューを閉じる' : overflowPages.length ? 'メニュー、溢れあり' : 'メニュー'}
            onClick={() => setMobileMenu(!mobileMenu)}
          >
            {mobileMenu ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
            {!mobileMenu && overflowPages.length > 0 && <span aria-hidden="true" />}
          </button>
          <div id="file-actions" data-open={mobileMenu} onClick={() => setMobileMenu(false)}
            className="flex flex-wrap items-center gap-2">
            {undoSnapshot && (
              <button
                type="button"
                onClick={handleUndoSnapshot}
                className="inline-flex cursor-pointer items-center gap-1 rounded-[var(--md-sys-shape-corner-full)] border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-100"
                title={`${undoSnapshot.label} に戻します`}
              >
                <Undo2 className="h-3.5 w-3.5" />
                元に戻す
              </button>
            )}

            <button
              type="button"
              onClick={() => setCarryOverOpen(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--md-sys-shape-corner-full)] border border-transparent bg-[var(--md-sys-color-primary-container)] px-3 py-1.5 text-xs font-semibold text-[var(--md-sys-color-on-primary-container)] transition hover:brightness-95"
              title="今週の内容を元に次週の週報ドラフトを一括生成します"
            >
              <CalendarPlus className="h-3.5 w-3.5" />
              次週へ繰越
            </button>

            {renderAutoSaveBadge()}

            {workspace.dirHandle && sharedPcMode && (
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2 py-1 text-[11px] font-semibold text-indigo-800 transition hover:bg-indigo-100"
                title="共有PCモード（一時保存オフ）が有効です"
              >
                <Shield className="h-3 w-3" />
                共有PC
              </button>
            )}

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--md-sys-shape-corner-full)] bg-[var(--md-sys-cta-bg)] px-3.5 py-1.5 text-xs font-bold text-[var(--md-sys-cta-text)] shadow-[var(--md-sys-elevation-level2)] transition"
              title="A4横・両面面付け（[4|1]・[2|3]）で印刷またはPDF保存します"
            >
              <Printer className="h-3.5 w-3.5" />
              印刷 / PDF保存
            </button>

            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--md-sys-shape-corner-full)] border border-white/30 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20"
              title="作業フォルダ連動・Excelマスター・年度別JSON保管庫・全体設定を開く"
            >
              <FolderOpen className="h-3.5 w-3.5 opacity-90" />
              データ・保管庫
              {workspace.dirHandle && !workspace.needsReconnect && (
                <span className="h-2 w-2 rounded-full bg-teal-500" />
              )}
            </button>
          </div>
        </header>

        {legacySnapshot && (
          <LegacyMigrationBanner
            snapshot={legacySnapshot}
            backupSaved={legacyBackupSaved}
            onDownloadBackup={handleDownloadLegacyBackup}
            onRestoreLegacyDoc={handleRestoreLegacyDoc}
            onPurgeLegacy={handlePurgeLegacyCache}
          />
        )}

        {workspace.autoSaveStatus.state === 'error' && (
          <div
            role="alert"
            className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-red-300 bg-red-50 px-4 py-2 text-xs text-red-950"
          >
            <div className="flex min-w-0 items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
              <span className="font-bold text-red-800">
                作業フォルダへの自動保存に失敗しました:
              </span>
              <span className="truncate text-red-900">
                {workspace.autoSaveStatus.message}（保存先:{' '}
                {workspace.targetRelativePath}）
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={workspace.handleSaveToFolder}
                disabled={workspace.saving}
                className="inline-flex cursor-pointer items-center gap-1 rounded border border-red-400 bg-red-600 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
              >
                <RefreshCw className="h-3 w-3" />
                再試行
              </button>
              <button
                type="button"
                onClick={handleExportJson}
                className="inline-flex cursor-pointer items-center gap-1 rounded border border-red-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-red-800 transition hover:bg-red-100"
              >
                <Download className="h-3 w-3" />
                JSONバックアップ保存
              </button>
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-100"
              >
                データ・保管庫を開く
              </button>
              <button
                type="button"
                onClick={workspace.dismissAutoSaveError}
                className="cursor-pointer rounded p-1 text-red-600 hover:bg-red-100"
                aria-label="エラー警告を閉じる"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Main 2-Pane Split Workspace */}
        <main
          className="flex min-h-0 flex-1 overflow-hidden"
          onClick={mobileMenu ? () => setMobileMenu(false) : undefined}
        >
          {/* Left Pane: Section-Based Editor */}
          <div className="desk-panel flex w-[47%] min-w-[420px] max-w-[650px] flex-col border-r border-[var(--md-sys-outline-soft)] bg-[var(--md-sys-color-surface-container-low)]">
            {/* Refined 1-4 Page Tabs */}
            <nav
              aria-label="編集ページ切替"
              data-all-overflow={overflowPages.length === PAGE_TABS.length}
              className="grid grid-cols-4 gap-1 border-b border-[var(--md-sys-outline-hairline)] bg-[var(--md-sys-color-surface-container)] px-2 pt-2 pb-1.5"
            >
              {PAGE_TABS.map((tab, idx) => {
                const isActive = activePage === tab.key
                const m = measurements[tab.key]
                const isOver = Boolean(m?.isOverflowing)
                const pct = m ? Math.round(m.occupancy * 100) : null
                const overflowMm =
                  m && m.overflowPx > 0
                    ? (m.overflowPx / (96 / 25.4)).toFixed(1)
                    : null
                const overflowDetail =
                  isOver && pct !== null && overflowMm !== null
                    ? `${pct}%・約${overflowMm}mm溢れ`
                    : null
                const tooltipAlign =
                  idx === 0
                    ? 'left-0'
                    : idx === PAGE_TABS.length - 1
                      ? 'right-0'
                      : 'left-1/2 -translate-x-1/2'

                return (
                  <button
                    key={tab.key}
                    type="button"
                    aria-current={isActive ? 'page' : undefined}
                    aria-label={
                      overflowDetail
                        ? `${tab.label}（${overflowDetail}）`
                        : tab.label
                    }
                    title={
                      overflowDetail
                        ? `${tab.label} — A5サイズから約${overflowMm}mm溢れています（${pct}%）`
                        : tab.label
                    }
                    onClick={() => handleLeftTabClick(tab.key)}
                    className={`group relative flex min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-[var(--md-sys-shape-corner-full)] px-2 py-2 text-xs font-bold transition focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--md-sys-color-primary)] ${
                      isActive
                        ? 'bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]'
                        : isOver
                          ? 'bg-red-50/70 text-[var(--md-sys-color-on-surface)] ring-1 ring-red-200 hover:bg-red-50'
                          : 'text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-state-hover-on-surface)] hover:text-[var(--md-sys-color-on-surface)]'
                    }`}
                  >
                    <span
                      className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                        isActive
                          ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                          : 'bg-[var(--md-sys-color-surface-container-highest)] text-[var(--md-sys-color-on-surface-variant)]'
                      }`}
                    >
                      {tab.num}
                    </span>
                    <span className="tab-label min-w-0 truncate">{tab.short}</span>
                    <span className="phone-only" aria-hidden="true">{tab.compact}</span>
                    {isOver ? (
                      <span
                        className="tab-overflow ml-0.5 h-2 w-2 shrink-0 rounded-full bg-[var(--theme-danger)] ring-2 ring-white"
                        aria-hidden="true"
                      />
                    ) : null}
                    {overflowDetail && (
                      <span
                        role="tooltip"
                        className={`pointer-events-none invisible absolute top-full z-30 mt-1 rounded bg-slate-900 px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap text-white opacity-0 shadow-md transition-opacity group-hover:visible group-hover:opacity-100 group-focus-visible:visible group-focus-visible:opacity-100 ${tooltipAlign}`}
                      >
                        {overflowDetail}
                      </span>
                    )}
                  </button>
                )
              })}
            </nav>

            {/* Editor Body: keep all 4 pages mounted and toggle visibility via CSS */}
            <div className="editor-pages min-h-0 flex-1 overflow-hidden">
              {/* Page 1 */}
              <div hidden={activePage !== 'page1'} className="h-full">
                <Page1Editor
                  doc={doc}
                  customDefaults={customDefaults}
                  onUpdateDoc={setDoc}
                  onChangeDensity={(next) => handleDensityChange('page1', next)}
                  onSaveBlockDefault={handleSaveBlockDefault}
                  onSaveServiceTitleStyleDefault={
                    handleSaveServiceTitleStyleDefault
                  }
                  onSaveLeaderLineDefault={handleSaveLeaderLineDefault}
                  onSaveLongLabelDefault={handleSaveLongLabelDefault}
                  savedChurchHeaderLayoutDefault={savedChurchHeaderLayoutDefault}
                  onSaveChurchHeaderLayoutDefault={
                    handleSaveChurchHeaderLayoutDefault
                  }
                  onBeforeBulkChange={handleBeforeBulkChange}
                  highlightedSection={highlightedSection}
                  expandRequest={expandRequest}
                >
                  <PageDensityControl
                    pageKey="page1"
                    pageLabel={PAGE_TABS[0].label}
                    density={doc.density.page1}
                    measurement={measurements.page1}
                    customDefaults={customDefaults}
                    onChange={(next) => handleDensityChange('page1', next)}
                    onAutoFit={() => handleAutoFit('page1')}
                    onSavePageDefault={(layout) =>
                      handleSavePageDefault('page1', layout)
                    }
                    onLongLabelOverridesReset={() =>
                      setDoc((prev) => {
                        const nextOverrides: Record<string, LongLabelStyle> = {}
                        for (const item of getLongOrderLabelItems(prev.page1)) {
                          const saved =
                            customDefaults.longLabelOverrides?.[item.key]
                          if (
                            saved &&
                            isLongLabelStyleModified(saved, item.charCount)
                          ) {
                            nextOverrides[item.key] = { ...saved }
                          }
                        }
                        return {
                          ...prev,
                          page1: {
                            ...prev.page1,
                            longLabelOverrides: nextOverrides,
                          },
                        }
                      })
                    }
                    onLeaderLineStyleReset={() =>
                      setDoc((prev) => ({
                        ...prev,
                        page1: {
                          ...prev.page1,
                          leaderLineStyle:
                            getEffectiveLeaderLineDefault(customDefaults),
                        },
                      }))
                    }
                    onServiceTitleStyleReset={() =>
                      setDoc((prev) => ({
                        ...prev,
                        page1: {
                          ...prev.page1,
                          serviceTitleStyle: getEffectiveServiceTitleDefault(
                            'page1.serviceTitleStyle',
                            customDefaults,
                          ),
                        },
                      }))
                    }
                    onScriptureStyleReset={() =>
                      setDoc((prev) => ({
                        ...prev,
                        page1: {
                          ...prev.page1,
                          scriptureStyle: getEffectiveServiceTitleDefault(
                            'page1.scriptureStyle',
                            customDefaults,
                          ),
                        },
                      }))
                    }
                  />
                </Page1Editor>
              </div>

              {/* Page 2 */}
              <div hidden={activePage !== 'page2'} className="h-full">
                <Page2Editor
                  doc={doc}
                  customDefaults={customDefaults}
                  onUpdateDoc={setDoc}
                  onChangeDensity={(next) => handleDensityChange('page2', next)}
                  onSaveBlockDefault={handleSaveBlockDefault}
                  onBeforeBulkChange={handleBeforeBulkChange}
                  highlightedSection={highlightedSection}
                  expandRequest={expandRequest}
                  selectedImageId={
                    selectedPageImage?.page === 'page2'
                      ? selectedPageImage.id
                      : null
                  }
                  onSelectImage={(id) =>
                    setSelectedPageImage(id ? { page: 'page2', id } : null)
                  }
                  onToast={showToast}
                >
                  <PageDensityControl
                    pageKey="page2"
                    pageLabel={PAGE_TABS[1].label}
                    density={doc.density.page2}
                    measurement={measurements.page2}
                    customDefaults={customDefaults}
                    onChange={(next) => handleDensityChange('page2', next)}
                    onAutoFit={() => handleAutoFit('page2')}
                    onSavePageDefault={(layout) =>
                      handleSavePageDefault('page2', layout)
                    }
                  />
                </Page2Editor>
              </div>

              {/* Page 3 */}
              <div hidden={activePage !== 'page3'} className="h-full">
                <Page3Editor
                  doc={doc}
                  customDefaults={customDefaults}
                  onUpdateDoc={setDoc}
                  onChangeDensity={(next) => handleDensityChange('page3', next)}
                  onSaveBlockDefault={handleSaveBlockDefault}
                  onSaveOfferingLongLabelDefault={
                    handleSaveOfferingLongLabelDefault
                  }
                  onJumpToPage2Notices={() => {
                    handleLeftTabClick('page2')
                    setExpandRequest({ sectionId: 'p2-notices', seq: Date.now() })
                  }}
                  yomiganaDict={yomiganaDict}
                  onChangeYomiganaDict={handleChangeYomiganaDict}
                  onOpenYomiganaDictModal={() => setYomiganaDictModalOpen(true)}
                  onBeforeBulkChange={handleBeforeBulkChange}
                  onToast={showToast}
                  expandRequest={expandRequest}
                  highlightedSection={highlightedSection}
                  selectedImageId={
                    selectedPageImage?.page === 'page3'
                      ? selectedPageImage.id
                      : null
                  }
                  onSelectImage={(id) =>
                    setSelectedPageImage(id ? { page: 'page3', id } : null)
                  }
                >
                  <PageDensityControl
                    pageKey="page3"
                    pageLabel={PAGE_TABS[2].label}
                    density={doc.density.page3}
                    measurement={measurements.page3}
                    customDefaults={customDefaults}
                    onChange={(next) => handleDensityChange('page3', next)}
                    onAutoFit={() => handleAutoFit('page3')}
                    onSavePageDefault={(layout) =>
                      handleSavePageDefault('page3', layout)
                    }
                    onOfferingLongLabelChange={(patch) =>
                      setDoc((prev) => ({
                        ...prev,
                        page3: { ...prev.page3, ...patch },
                      }))
                    }
                  />
                </Page3Editor>
              </div>

              {/* Page 4 */}
              <div hidden={activePage !== 'page4'} className="h-full">
                <Page4Editor
                  doc={doc}
                  customDefaults={customDefaults}
                  onUpdateDoc={setDoc}
                  onChangeDensity={(next) => handleDensityChange('page4', next)}
                  onSaveBlockDefault={handleSaveBlockDefault}
                  onSaveServiceTitleStyleDefault={
                    handleSaveServiceTitleStyleDefault
                  }
                  onSaveNextWeekHymnsPsalmStyleDefault={
                    handleSaveNextWeekHymnsPsalmStyleDefault
                  }
                  onSaveRegularMeetingsDefault={
                    handleSaveRegularMeetingsDefault
                  }
                  onBeforeBulkChange={handleBeforeBulkChange}
                  highlightedSection={highlightedSection}
                  expandRequest={expandRequest}
                >
                  <PageDensityControl
                    pageKey="page4"
                    pageLabel={PAGE_TABS[3].label}
                    density={doc.density.page4}
                    measurement={measurements.page4}
                    customDefaults={customDefaults}
                    onChange={(next) => handleDensityChange('page4', next)}
                    onAutoFit={() => handleAutoFit('page4')}
                    onSavePageDefault={(layout) =>
                      handleSavePageDefault('page4', layout)
                    }
                    onServiceTitleStyleReset={() =>
                      setDoc((prev) => ({
                        ...prev,
                        page4: {
                          ...prev.page4,
                          serviceTitleStyle: getEffectiveServiceTitleDefault(
                            'page4.serviceTitleStyle',
                            customDefaults,
                          ),
                        },
                      }))
                    }
                    onNextWeekHymnsPsalmStyleReset={() =>
                      setDoc((prev) => ({
                        ...prev,
                        page4: {
                          ...prev.page4,
                          nextWeekHymnsPsalmStyle:
                            getEffectiveNextWeekHymnsPsalmDefault(
                              customDefaults,
                            ),
                        },
                      }))
                    }
                    onRegularMeetingsStyleReset={() => {
                      const layoutDef =
                        getEffectiveRegularMeetingsLayoutDefault(customDefaults)
                      setDoc((prev) => ({
                        ...prev,
                        page4: {
                          ...prev.page4,
                          regularMeetingsStyle:
                            getEffectiveRegularMeetingsStyleDefault(
                              customDefaults,
                            ),
                          regularMeetingsColumns: layoutDef.columns,
                          regularMeetingsPosition: layoutDef.position,
                          regularMeetingsLabelStyle: layoutDef.labelStyle,
                          regularMeetings: prev.page4.regularMeetings.map(
                            (rm) => ({
                              ...rm,
                              ...getEffectiveRegularMeetingItemTuningDefault(
                                rm,
                                customDefaults,
                              ),
                            }),
                          ),
                        },
                      }))
                    }}
                  />
                </Page4Editor>
              </div>
            </div>
          </div>

          {/* Right Pane: Real-Time A5 x 4 Preview */}
          <div className="preview-pane min-w-0 flex-1">
            <PreviewPane
              doc={doc}
              activePage={activePage}
              previewMode={previewMode}
              tabScrollSeq={tabScrollSeq}
              onPreviewModeChange={setPreviewMode}
              onSelectPage={handleLeftTabClick}
              onSelectSection={handleSelectPreviewSection}
              measurements={measurements}
              onRegisterRefs={handleRegisterRefs}
              onMeasure={handleMeasure}
              onAutoFit={handleAutoFit}
              selectedPageImage={selectedPageImage}
              onSelectPageImage={handleSelectPageImage}
              onMovePageImage={handleMovePageImage}
            />
          </div>
        </main>

        {/* Management Drawer */}
        <DataArchiveDrawer
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          doc={doc}
          workspace={workspace}
          masterData={masterData}
          onUpdateMaster={setMasterData}
          onApplyMaster={handleApplyMasterData}
          onScheduleLoaded={handleScheduleLoaded}
          onExportJson={handleExportJson}
          onImportJson={handleImportJson}
          onFontChange={(fontFamily: FontFamilyKey) =>
            setDoc((prev) => ({ ...prev, fontFamily }))
          }
          onResetSample={handleResetSample}
          hasCustomDefaults={
            hasAnyCustomDefaults(customDefaults) ||
            Boolean(savedChurchHeaderLayoutDefault)
          }
          onResetCustomDefaults={handleResetCustomDefaults}
          yomiganaCount={Object.keys(yomiganaDict).length}
          onOpenYomiganaDictModal={() => setYomiganaDictModalOpen(true)}
          sharedPcMode={sharedPcMode}
          onToggleSharedPcMode={handleToggleSharedPcMode}
          editorTheme={editorTheme}
          onThemeChange={handleThemeChange}
          onClearMemory={() => {
            handleClearPersonalMemory()
            showToast('メモリ上およびsessionStorageの個人情報を消去しました')
          }}
          onToast={showToast}
        />

        {/* Toast Notification */}
        {toast && (
          <div
            role="status"
            onClick={() => setToast(null)}
            title="クリックして閉じる"
            className={`fixed right-5 bottom-5 z-50 flex max-w-md cursor-pointer items-start gap-2 rounded-[var(--md-sys-shape-corner-small)] px-4 py-2.5 text-xs font-medium shadow-[var(--md-sys-elevation-level3)] transition hover:opacity-95 ${
              toast.tone === 'error'
                ? 'bg-[var(--md-sys-color-error)] text-[var(--md-sys-color-on-error)]'
                : 'bg-[var(--md-sys-color-inverse-surface)] text-[var(--md-sys-color-inverse-on-surface)]'
            }`}
          >
            <span className="leading-relaxed">{toast.message}</span>
            {toast.tone === 'error' && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  setToast(null)
                }}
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

        {yomiganaDictModalOpen && (
          <YomiganaDictModal
            dict={yomiganaDict}
            onChangeDict={handleChangeYomiganaDict}
            onClose={() => setYomiganaDictModalOpen(false)}
            onToast={showToast}
          />
        )}
      </div>

      {/* Print-only A4 Landscape Duplex Imposition Sheets */}
      <PrintSheets doc={doc} />
    </>
  )
}

export default App
