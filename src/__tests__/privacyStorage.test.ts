import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import * as XLSX from 'xlsx'
import { createFactorySamplePreset } from '../data/samplePreset'
import {
  clearSavedChurchHeaderLayoutDefault,
  DEFAULT_CHURCH_HEADER_LAYOUT,
  loadSavedChurchHeaderLayoutDefault,
  P1_ADJUST_DEFAULTS_STORAGE_KEY,
  saveChurchHeaderLayoutDefault,
} from '../utils/churchHeaderLayout'
import {
  clearCustomDefaults,
  createEmptyCustomDefaults,
  CUSTOM_DEFAULTS_STORAGE_KEY,
  loadCustomDefaults,
  saveCustomDefaults,
} from '../utils/customDefaults'
import {
  applyMasterDataToBulletin,
  createEmptyMasterData,
  detectAndParseExcelFile,
} from '../utils/excelMasterData'
import { getFontOption } from '../utils/fonts'
import {
  clearDraftFromSessionStorage,
  loadDraftFromSessionStorage,
  mergeWithPreset,
  saveDraftToSessionStorage,
  SESSION_DRAFT_STORAGE_KEY,
} from '../utils/storage'
import {
  LEGACY_CUSTOM_DEFAULTS_KEY,
  LEGACY_PREVIEW_MODE_KEY,
  loadPreviewMode,
  loadPreviewZoom,
  loadSharedPcMode,
  savePreviewMode,
  savePreviewZoom,
  saveSharedPcMode,
  UI_PREVIEW_MODE_KEY,
  UI_PREVIEW_ZOOM_KEY,
  UI_SHARED_PC_MODE_KEY,
  UI_STORAGE_PREFIX,
} from '../utils/uiStorage'

function buildFictionalAnniversaryXlsx(): ArrayBuffer {
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.aoa_to_sheet([
      ['月', '日', '氏名'],
      [12, 6, '架空 太郎', '架空 花子'],
    ]),
    '誕生',
  )
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.aoa_to_sheet([['月', '日', '氏名']]),
    '受洗',
  )
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.aoa_to_sheet([['月', '日', '氏名']]),
    '就眠',
  )
  const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer
  return buf
}

describe('個人情報の永続保存防止・UI設定分離・共有PCモード', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
  })

  afterEach(() => {
    localStorage.clear()
    sessionStorage.clear()
  })

  it('UI設定（表示モード・倍率・共有PCモード・微調整初期値）のみが tottori-bulletin-ui: プレフィックスで localStorage に保存される', () => {
    savePreviewMode('imposition')
    savePreviewZoom(0.9)
    saveSharedPcMode(true)
    const defaults = createEmptyCustomDefaults()
    defaults.leaderLineStyle = 'dotted'
    saveCustomDefaults(defaults)

    expect(loadPreviewMode()).toBe('imposition')
    expect(loadPreviewZoom()).toBe(0.9)
    expect(loadSharedPcMode()).toBe(true)
    expect(loadCustomDefaults().leaderLineStyle).toBe('dotted')

    const keys = Object.keys(localStorage)
    expect(keys.sort()).toEqual([
      CUSTOM_DEFAULTS_STORAGE_KEY,
      UI_PREVIEW_MODE_KEY,
      UI_PREVIEW_ZOOM_KEY,
      UI_SHARED_PC_MODE_KEY,
    ])
    for (const k of keys) {
      expect(k.startsWith(UI_STORAGE_PREFIX)).toBe(true)
    }

    clearCustomDefaults()
    expect(localStorage.getItem(CUSTOM_DEFAULTS_STORAGE_KEY)).toBeNull()
  })

  it('旧UI専用キーが新プレフィックスへ移行され旧キーが削除される', () => {
    localStorage.setItem(LEGACY_PREVIEW_MODE_KEY, 'single')
    localStorage.setItem(
      LEGACY_CUSTOM_DEFAULTS_KEY,
      JSON.stringify({ version: 1, leaderLineStyle: 'solid' }),
    )

    expect(loadPreviewMode()).toBe('single')
    expect(loadCustomDefaults().leaderLineStyle).toBe('solid')

    expect(localStorage.getItem(LEGACY_PREVIEW_MODE_KEY)).toBeNull()
    expect(localStorage.getItem(LEGACY_CUSTOM_DEFAULTS_KEY)).toBeNull()
    expect(localStorage.getItem(UI_PREVIEW_MODE_KEY)).toBe('single')
    expect(localStorage.getItem(CUSTOM_DEFAULTS_STORAGE_KEY)).not.toBeNull()
  })

  it('週報本文と教会員記念日データは sessionStorage/メモリ のみに保持され localStorage に保存されない', () => {
    const doc = mergeWithPreset({
      ...createFactorySamplePreset(),
      issueNumber: 88,
      date: '2026-12-06',
      churchHeader: {
        ...createFactorySamplePreset().churchHeader,
        churchName: '架空テスト教会',
        pastors: '牧師 架空 牧師',
      },
      page4: {
        ...createFactorySamplePreset().page4,
        sermonMemoBody: '個人情報を含むテスト説教メモ本文',
      },
    })

    const parsed = detectAndParseExcelFile(
      buildFictionalAnniversaryXlsx(),
      '架空記念日.xlsx',
    )
    expect(parsed.kind).toBe('anniversaries')

    const master = createEmptyMasterData()
    if (parsed.kind === 'anniversaries') {
      master.anniversaries = parsed.data
    }

    const applied = applyMasterDataToBulletin(doc, master, 'anniversaries')
    saveDraftToSessionStorage(applied.nextDoc)

    expect(sessionStorage.getItem(SESSION_DRAFT_STORAGE_KEY)).toContain(
      '架空テスト教会',
    )
    expect(sessionStorage.getItem(SESSION_DRAFT_STORAGE_KEY)).toContain(
      '架空 太郎',
    )

    // localStorage には一切の個人情報・週報本文・Excelデータが存在しない
    expect(localStorage.length).toBe(0)
    const lsSerialized = JSON.stringify(localStorage)
    expect(lsSerialized).not.toContain('架空テスト教会')
    expect(lsSerialized).not.toContain('架空 太郎')
    expect(lsSerialized).not.toContain('架空 花子')
    expect(lsSerialized).not.toContain('テスト説教メモ本文')

    const reloadedDraft = loadDraftFromSessionStorage()
    expect(reloadedDraft.churchHeader.churchName).toBe('架空テスト教会')
    expect(reloadedDraft.page3.anniversaries.birth[0]?.names).toContain(
      '架空 太郎',
    )
  })

  it('共有PCモード有効時は sessionStorage の既存一時データを即座にクリアできる', () => {
    const doc = createFactorySamplePreset()
    doc.churchHeader.churchName = '一時保存テスト教会'
    saveDraftToSessionStorage(doc)
    expect(sessionStorage.length).toBe(1)

    saveSharedPcMode(true)
    expect(loadSharedPcMode()).toBe(true)

    clearDraftFromSessionStorage()
    expect(sessionStorage.length).toBe(0)
    expect(localStorage.getItem(UI_SHARED_PC_MODE_KEY)).toBe('true')
    expect(loadDraftFromSessionStorage().churchHeader.churchName).toBe(
      '〇〇教会',
    )
  })

  it('標準フォント設定が UD デジタル 教科書体 N-R / N-B を最優先に指定している', () => {
    const def = getFontOption('ud-kyokasho')
    expect(def.cssFamily.trimStart().startsWith("'UD デジタル 教科書体 N-R'")).toBe(
      true,
    )
    expect(def.cssFamily).toContain("'UD Digi Kyokasho N-R'")
    expect(def.cssFamily).toContain("'UDDigiKyokashoN-R'")
    expect(def.cssFamily).not.toContain('Klee One')

    expect(
      def.cssBoldFamily.trimStart().startsWith("'UD デジタル 教科書体 N-B'"),
    ).toBe(true)
    expect(def.cssBoldFamily).toContain("'UD Digi Kyokasho N-B'")
    expect(def.cssBoldFamily).toContain("'UDDigiKyokashoN-B'")
    expect(def.cssBoldFamily).not.toContain('Klee One')
  })

  it('1面サイズ・位置の独立調整デフォルトも tottori-bulletin-ui: プレフィックスで数値のみ保存され個人情報を含まない', () => {
    saveChurchHeaderLayoutDefault({
      ...DEFAULT_CHURCH_HEADER_LAYOUT,
      illustration: { scale: 120, offsetX: 2.5, offsetY: -1 },
    })

    expect(P1_ADJUST_DEFAULTS_STORAGE_KEY.startsWith(UI_STORAGE_PREFIX)).toBe(
      true,
    )
    expect(Object.keys(localStorage)).toEqual([P1_ADJUST_DEFAULTS_STORAGE_KEY])
    expect(loadSavedChurchHeaderLayoutDefault()?.illustration).toEqual({
      scale: 120,
      offsetX: 2.5,
      offsetY: -1,
    })

    clearSavedChurchHeaderLayoutDefault()
    expect(localStorage.getItem(P1_ADJUST_DEFAULTS_STORAGE_KEY)).toBeNull()
  })
})
