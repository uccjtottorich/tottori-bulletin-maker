import { act, cleanup, fireEvent, render, waitFor, within } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { YomiganaDictModal } from '../components/YomiganaDictModal'
import { createFactorySamplePreset } from '../data/samplePreset'
import {
  exportBulletinJson,
  extractYomiganaDictFromJson,
  parseBulletinJson,
} from '../utils/storage'
import {
  extractRepresentativeName,
  findUnregisteredOfferingNames,
  loadYomiganaDict,
  lookupYomigana,
  mergeYomiganaDict,
  saveYomiganaDict,
  sortOfferingFieldText,
  YOMIGANA_DICT_STORAGE_KEY,
  type YomiganaDict,
} from '../utils/yomiganaDict'

function readBlobText(blob: Blob): Promise<string> {
  if (typeof blob.text === 'function') return blob.text()
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? ''))
    reader.onerror = () => reject(reader.error)
    reader.readAsText(blob, 'utf-8')
  })
}

describe('【献金報告】50音順並べ替え・ローカルふりがな辞書', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    localStorage.clear()
    sessionStorage.clear()
  })

  it('初期状態では空の辞書を返し、専用キー bulletin_yomigana_dict にのみ保存される', () => {
    expect(loadYomiganaDict()).toEqual({})
    expect(localStorage.getItem(YOMIGANA_DICT_STORAGE_KEY)).toBeNull()

    saveYomiganaDict({ '架空 太郎': 'かくうたろう' })
    expect(localStorage.getItem(YOMIGANA_DICT_STORAGE_KEY)).toBe(
      JSON.stringify({ '架空 太郎': 'かくうたろう' }),
    )
    expect(loadYomiganaDict()).toEqual({ '架空 太郎': 'かくうたろう' })
  })

  it('括弧内テキストは辞書登録・照合・並べ替え対象から完全に除外され、元表記のまま保持される', () => {
    expect(extractRepresentativeName('架空太郎（太郎・花子・次郎）')).toBe(
      '架空太郎',
    )
    expect(extractRepresentativeName('試作政代(正男)')).toBe('試作政代')
    expect(extractRepresentativeName('架空太郎(入学：美穂)')).toBe('架空太郎')
    expect(extractRepresentativeName('仮名 茂(感謝)')).toBe('仮名 茂')

    const raw =
      '試作政代(正男)　架空太郎（太郎・花子・次郎）　架空太郎(入学：美穂)　仮名 茂(感謝)　無記名（感謝）'
    const missing = findUnregisteredOfferingNames([raw], {})

    // 括弧内の別名や「感謝」「入学：美穂」「無記名」は未登録リストに入らない
    expect(missing.map((m) => m.displayName)).toEqual([
      '試作政代',
      '架空太郎',
      '仮名 茂',
    ])

    const dict: YomiganaDict = {
      試作政代: 'しさくまさよ',
      架空太郎: 'かくうたろう',
      '仮名 茂': 'かなしげる',
    }
    const sorted = sortOfferingFieldText(raw, dict)
    expect(sorted).toBe(
      '架空太郎（太郎・花子・次郎）　架空太郎(入学：美穂)　仮名 茂(感謝)　試作政代(正男)　無記名（感謝）',
    )
  })

  it('空白正規化・夫婦連名・カナ自動変換・無記名末尾固定・未登録スキップ時配置が正しく動作する', () => {
    const dict: YomiganaDict = {
      '森 遥': 'もりはるか',
      試作誠: 'しさくまこと',
      青木太郎: 'あおきたろう',
    }

    // 全角/半角/空白なしで同一エントリ照合
    expect(lookupYomigana(dict, '森　遥')).toBe('もりはるか')
    expect(lookupYomigana(dict, '森 遥')).toBe('もりはるか')
    expect(lookupYomigana(dict, '森遥')).toBe('もりはるか')
    // 連名は先頭代表名で照合
    expect(lookupYomigana(dict, '試作 誠・千恵美')).toBe('しさくまこと')

    const raw =
      '森　遥　無記名　未登録花子　チャノ チェオン　試作 誠・千恵美　青木太郎'
    // カナのみ・無記名・登録済は未登録リストに出ない
    expect(findUnregisteredOfferingNames([raw], dict)).toEqual([
      { key: '未登録花子', displayName: '未登録花子' },
    ])

    // 読み確定(あ→し→ち→も) → 未登録(スキップ) → 無記名(常に末尾)
    const sorted = sortOfferingFieldText(raw, dict)
    expect(sorted).toBe(
      '青木太郎　試作 誠・千恵美　チャノ チェオン　森　遥　未登録花子　無記名',
    )

    // mergeYomiganaDict は空白違いの同一キーを上書きし重複させない
    const merged = mergeYomiganaDict(dict, { 森遥: 'もりはるか改' })
    expect(
      Object.keys(merged).filter((k) => k.replace(/\s+/g, '') === '森遥'),
    ).toHaveLength(1)
    expect(lookupYomigana(merged, '森　遥')).toBe('もりはるか改')
  })

  it('App 上で「50音順に並べる」→未登録名登録モーダル→localStorage保存＆ソート→Undo復元が連動する', () => {
    const appView = render(<App />)
    const pageNav = appView.getByRole('navigation', { name: '編集ページ切替' })
    fireEvent.click(within(pageNav).getByRole('button', { name: /記念日・報告/ }))
    fireEvent.click(appView.getByRole('button', { name: '献金報告' }))

    // 誕生欄に未登録名・無記名・カナ名を入力
    const birthSortBtn = appView.getByRole('button', {
      name: '（誕　生）を50音順に並べる',
    })
    const birthRow = birthSortBtn.closest('div') as HTMLElement
    const birthInput = within(birthRow).getByPlaceholderText(
      '氏名（空欄で非表示）',
    ) as HTMLInputElement
    const originalText = '仮名次郎(感謝)　無記名　チャノ　架空太郎'
    fireEvent.change(birthInput, { target: { value: originalText } })

    // 個別の50音順並べ替えボタンをクリック
    fireEvent.click(birthSortBtn)

    // 未登録名モーダルが表示され、カナ名と無記名は含まれない
    const dialog = appView.getByRole('dialog', {
      name: 'ふりがなが未登録の名前があります',
    })
    expect(within(dialog).queryByLabelText('無記名のふりがな')).toBeNull()
    expect(within(dialog).queryByLabelText('チャノのふりがな')).toBeNull()

    const kanaInput = within(dialog).getByLabelText(
      '仮名次郎のふりがな',
    ) as HTMLInputElement
    const kakuInput = within(dialog).getByLabelText(
      '架空太郎のふりがな',
    ) as HTMLInputElement
    fireEvent.change(kanaInput, { target: { value: 'かなじろう' } })
    fireEvent.change(kakuInput, { target: { value: 'かくうたろう' } })

    fireEvent.click(
      within(dialog).getByRole('button', { name: '登録して50音順に並べる' }),
    )

    // localStorage へ保存され、即座に50音順（かくう→かな→ちゃの→無記名）になる
    expect(loadYomiganaDict()).toEqual({
      仮名次郎: 'かなじろう',
      架空太郎: 'かくうたろう',
    })
    expect(birthInput.value).toBe(
      '架空太郎　仮名次郎(感謝)　チャノ　無記名',
    )

    // Undo で並べ替え直前の元テキストに戻る
    fireEvent.click(appView.getByRole('button', { name: /元に戻す/ }))
    expect(birthInput.value).toBe(originalText)
  })

  it('辞書管理モーダルの手動追加・検索・編集・削除・単体JSON読込が正しく動作する', async () => {
    let currentDict: YomiganaDict = {}
    const onToast = vi.fn()
    const onClose = vi.fn()

    function DictHarness() {
      const [dict, setDict] = useState<YomiganaDict>({})
      return (
        <YomiganaDictModal
          dict={dict}
          onChangeDict={(next) => {
            currentDict = next
            setDict(next)
          }}
          onClose={onClose}
          onToast={onToast}
        />
      )
    }

    const { getByLabelText, getByRole, queryByText, getByText } = render(
      <DictHarness />,
    )

    // 空状態表示
    expect(getByText('登録されているふりがなはまだありません')).toBeTruthy()

    // 手動追加
    fireEvent.change(getByLabelText('新規登録の表記名'), {
      target: { value: '架空 太郎' },
    })
    fireEvent.change(getByLabelText('新規登録のふりがな'), {
      target: { value: 'カクウ タロウ' },
    })
    fireEvent.click(getByRole('button', { name: '追加' }))
    expect(currentDict).toEqual({ '架空 太郎': 'かくうたろう' })
    expect(getByText('かくうたろう')).toBeTruthy()

    // 検索絞り込み
    fireEvent.change(getByLabelText('ふりがな辞書を検索'), {
      target: { value: '存在しない' },
    })
    expect(queryByText('架空 太郎')).toBeNull()
    fireEvent.change(getByLabelText('ふりがな辞書を検索'), {
      target: { value: 'かくう' },
    })
    expect(getByText('架空 太郎')).toBeTruthy()

    // 単体JSON読込
    const importInput = document.querySelector(
      'input[type="file"][accept=".json,application/json"]',
    ) as HTMLInputElement
    expect(importInput).not.toBeNull()
    const dictJson = JSON.stringify({ 試作花子: 'しさくはなこ' })
    const dictFile = new File([dictJson], 'dict.json', {
      type: 'application/json',
    })
    Object.defineProperty(dictFile, 'text', { value: async () => dictJson })
    await act(async () => {
      fireEvent.change(importInput, { target: { files: [dictFile] } })
    })
    expect(currentDict).toEqual({
      '架空 太郎': 'かくうたろう',
      試作花子: 'しさくはなこ',
    })

    // 編集・削除
    fireEvent.change(getByLabelText('ふりがな辞書を検索'), {
      target: { value: '' },
    })
    fireEvent.click(getByRole('button', { name: '架空 太郎を編集' }))
    fireEvent.change(getByLabelText('編集中のふりがな'), {
      target: { value: 'かくういちろう' },
    })
    fireEvent.click(getByRole('button', { name: '保存' }))
    expect(currentDict['架空 太郎']).toBe('かくういちろう')

    fireEvent.click(getByRole('button', { name: '試作花子を削除' }))
    expect(currentDict).toEqual({ '架空 太郎': 'かくういちろう' })
  })

  it('全体JSONバックアップ・復元にふりがな辞書が連動し、辞書のない旧JSONでも既存辞書を維持する', async () => {
    const doc = createFactorySamplePreset()
    const dict: YomiganaDict = { 架空太郎: 'かくうたろう' }

    const capturedBlobs: Blob[] = []
    vi.spyOn(URL, 'createObjectURL').mockImplementation((obj: Blob | MediaSource) => {
      if (obj instanceof Blob) capturedBlobs.push(obj)
      return 'blob:yomigana-export'
    })
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

    exportBulletinJson(doc, dict)
    expect(capturedBlobs).toHaveLength(1)
    const exportedText = await readBlobText(capturedBlobs[0])
    const exportedObj = JSON.parse(exportedText) as Record<string, unknown>

    // 先頭キー schemaVersion を保ちつつ yomiganaDict が含まれ、BulletinDocument 側には混入しない
    expect(Object.keys(exportedObj)[0]).toBe('schemaVersion')
    expect(exportedObj.yomiganaDict).toEqual({ 架空太郎: 'かくうたろう' })
    expect(extractYomiganaDictFromJson(exportedText)).toEqual({
      架空太郎: 'かくうたろう',
    })
    const parsedDoc = parseBulletinJson(exportedText)
    expect('yomiganaDict' in parsedDoc).toBe(false)

    // 辞書を持たない旧JSONでは null が返る
    const legacyText = JSON.stringify({
      version: 1,
      issueNumber: 10,
      date: '2026-11-01',
    })
    expect(extractYomiganaDictFromJson(legacyText)).toBeNull()

    // App の DataArchiveDrawer 経由の JSON読込で既存辞書が統合・維持される
    saveYomiganaDict({ 既存太郎: 'きぞんたろう' })
    const appView = render(<App />)
    fireEvent.click(appView.getByRole('button', { name: /データ・保管庫/ }))
    expect(
      appView.getByRole('button', { name: 'ふりがな辞書管理（1件）' }),
    ).toBeTruthy()

    const fileInput = document.querySelector(
      'input[type="file"]:not([accept])',
    ) as HTMLInputElement
    const backupFile = new File([exportedText], 'backup.json', {
      type: 'application/json',
    })
    Object.defineProperty(backupFile, 'text', {
      value: async () => exportedText,
    })

    await act(async () => {
      fireEvent.change(fileInput, { target: { files: [backupFile] } })
    })
    await waitFor(() => {
      expect(loadYomiganaDict()).toEqual({
        既存太郎: 'きぞんたろう',
        架空太郎: 'かくうたろう',
      })
    })

    // 辞書なしの旧JSONを読み込んでも既存辞書は消えない
    const legacyFile = new File([legacyText], 'legacy.json', {
      type: 'application/json',
    })
    Object.defineProperty(legacyFile, 'text', {
      value: async () => legacyText,
    })
    await act(async () => {
      fireEvent.change(fileInput, { target: { files: [legacyFile] } })
    })
    await waitFor(() => {
      expect(loadYomiganaDict()).toEqual({
        既存太郎: 'きぞんたろう',
        架空太郎: 'かくうたろう',
      })
    })
  })
})
