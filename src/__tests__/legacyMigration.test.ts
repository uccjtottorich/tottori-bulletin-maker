import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  detectLegacyLocalStorageData,
  exportLegacyBackupJson,
  purgeLegacyLocalStorageData,
} from '../utils/legacyMigration'
import { parseBulletinJson } from '../utils/storage'
import { savePreviewMode, UI_PREVIEW_MODE_KEY } from '../utils/uiStorage'

function readBlobText(blob: Blob): Promise<string> {
  if (typeof blob.text === 'function') {
    return blob.text()
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? ''))
    reader.onerror = () => reject(reader.error)
    reader.readAsText(blob, 'utf-8')
  })
}

describe('旧バージョン localStorage キャッシュの安全移行と削除', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  afterEach(() => {
    localStorage.clear()
    vi.restoreAllMocks()
  })

  it('旧キャッシュを検出しても無断削除せず、JSONバックアップ生成と手動消去が行える', async () => {
    savePreviewMode('sequential')

    localStorage.setItem(
      'church-bulletin-maker:doc:v1.7',
      JSON.stringify({
        version: 1,
        issueNumber: 105,
        date: '2026-12-13',
        churchHeader: { churchName: '架空移行テスト教会' },
      }),
    )
    localStorage.setItem(
      'church-bulletin-maker:master:v1',
      JSON.stringify({
        anniversaries: {
          sourceFileName: '架空記念日.xlsx',
          loadedAt: '2026-12-01T00:00:00.000Z',
          records: [
            { category: 'birth', month: 12, day: 13, names: ['架空 太郎'] },
          ],
        },
        schedule: null,
      }),
    )

    const snapshot = detectLegacyLocalStorageData()
    expect(snapshot).not.toBeNull()
    expect(snapshot?.allKeys.length).toBe(2)
    expect(snapshot?.docSummary?.issueNumber).toBe(105)
    expect(snapshot?.docSummary?.churchName).toBe('架空移行テスト教会')
    expect(snapshot?.masterSummary?.anniversaryCount).toBe(1)

    // detectLegacyLocalStorageData だけでは絶対に削除されない
    expect(localStorage.getItem('church-bulletin-maker:doc:v1.7')).not.toBeNull()
    expect(
      localStorage.getItem('church-bulletin-maker:master:v1'),
    ).not.toBeNull()

    // バックアップ生成の検証（Blob と createObjectURL をキャプチャ）
    const capturedBlobs: Blob[] = []
    vi.spyOn(URL, 'createObjectURL').mockImplementation((obj: Blob | MediaSource) => {
      if (obj instanceof Blob) capturedBlobs.push(obj)
      return 'blob:test-backup'
    })
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

    const filename = exportLegacyBackupJson(snapshot!)
    expect(filename).toContain('旧キャッシュバックアップ')
    expect(capturedBlobs).toHaveLength(1)

    const backupText = await readBlobText(capturedBlobs[0])
    const restoredDoc = parseBulletinJson(backupText)
    expect(restoredDoc.issueNumber).toBe(105)
    expect(restoredDoc.churchHeader.churchName).toBe('架空移行テスト教会')

    // ユーザー操作による明示的消去の検証
    const purged = purgeLegacyLocalStorageData(snapshot!)
    expect(purged).toBe(2)
    expect(localStorage.getItem('church-bulletin-maker:doc:v1.7')).toBeNull()
    expect(localStorage.getItem('church-bulletin-maker:master:v1')).toBeNull()

    // UI設定キーは消去されず保持される
    expect(localStorage.getItem(UI_PREVIEW_MODE_KEY)).toBe('sequential')
    expect(detectLegacyLocalStorageData()).toBeNull()
  })

  it('週報データ単独（v1.5 等の旧キー）のバックアップはそのまま再読込可能な単一週報JSONとして書き出す', async () => {
    localStorage.setItem(
      'church-bulletin-maker:doc:v1.5',
      JSON.stringify({
        issueNumber: 55,
        date: '2026-05-10',
        churchHeader: { churchName: '架空単独教会' },
      }),
    )

    const snapshot = detectLegacyLocalStorageData()
    expect(snapshot).not.toBeNull()

    const capturedBlobs: Blob[] = []
    vi.spyOn(URL, 'createObjectURL').mockImplementation((obj: Blob | MediaSource) => {
      if (obj instanceof Blob) capturedBlobs.push(obj)
      return 'blob:test-single'
    })
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

    const filename = exportLegacyBackupJson(snapshot!)
    expect(filename).toBe('主日週報_2026-05-10_旧キャッシュバックアップ.json')

    const parsed = parseBulletinJson(await readBlobText(capturedBlobs[0]))
    expect(parsed.issueNumber).toBe(55)
    expect(parsed.churchHeader.churchName).toBe('架空単独教会')
  })
})
