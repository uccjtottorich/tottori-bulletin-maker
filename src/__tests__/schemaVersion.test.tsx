import { act, cleanup, fireEvent, render, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { Page1Preview } from '../components/preview/Page1Preview'
import { Page2Preview } from '../components/preview/Page2Preview'
import { Page3Preview } from '../components/preview/Page3Preview'
import { Page4Preview } from '../components/preview/Page4Preview'
import { PrintSheets } from '../components/preview/PrintSheets'
import {
  createFactorySamplePreset,
  createSamplePreset,
} from '../data/samplePreset'
import { useWorkspaceFolder } from '../hooks/useWorkspaceFolder'
import type { BulletinDocument } from '../types/bulletin'
import { carryOverToNextWeek } from '../utils/carryOver'
import {
  CURRENT_BULLETIN_SCHEMA_VERSION,
  exportBulletinJson,
  loadDraftFromSessionStorage,
  loadDraftFromSessionStorageWithStatus,
  mergeWithPreset,
  parseBulletinJson,
  saveDraftToSessionStorage,
  serializeBulletinJson,
  SESSION_DRAFT_STORAGE_KEY,
  UnsupportedSchemaVersionError,
} from '../utils/storage'
import {
  writeWorkspaceJsonFile,
  type WorkspaceDirectoryHandle,
  type WorkspaceFileHandle,
  type WorkspacePermissionState,
} from '../utils/workspaceFolder'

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

function createMockWorkspace(initialFiles: Record<string, string> = {}) {
  const diskFiles = new Map<string, string>(Object.entries(initialFiles))
  const writeCount = new Map<string, number>()
  const permission: WorkspacePermissionState = 'granted'

  const makeFileHandle = (
    name: string,
    fullPath: string,
  ): WorkspaceFileHandle => ({
    kind: 'file',
    name,
    async getFile() {
      const content = diskFiles.get(fullPath) ?? ''
      const file = new File([content], name, {
        type: 'application/json',
        lastModified: 1700000000000,
      })
      if (typeof file.text !== 'function') {
        Object.defineProperty(file, 'text', {
          value: async () => content,
        })
      }
      return file
    },
    async createWritable() {
      return {
        async write(data: string | Blob | ArrayBuffer) {
          const text = typeof data === 'string' ? data : ''
          diskFiles.set(fullPath, text)
          writeCount.set(fullPath, (writeCount.get(fullPath) ?? 0) + 1)
        },
        async close() {},
      }
    },
  })

  const makeDirHandle = (
    dirName: string,
    prefix: string,
  ): WorkspaceDirectoryHandle => ({
    kind: 'directory',
    name: dirName,
    async queryPermission() {
      return permission
    },
    async requestPermission() {
      return permission
    },
    async *values() {
      const seenDirs = new Set<string>()
      for (const fullPath of diskFiles.keys()) {
        if (prefix && !fullPath.startsWith(`${prefix}/`)) continue
        const rel = prefix ? fullPath.slice(prefix.length + 1) : fullPath
        const parts = rel.split('/')
        if (parts.length === 1) {
          yield makeFileHandle(parts[0], fullPath)
        } else if (!seenDirs.has(parts[0])) {
          seenDirs.add(parts[0])
          const subPrefix = prefix ? `${prefix}/${parts[0]}` : parts[0]
          yield makeDirHandle(parts[0], subPrefix)
        }
      }
    },
    async getDirectoryHandle(subName: string, opts?: { create?: boolean }) {
      const subPrefix = prefix ? `${prefix}/${subName}` : subName
      const exists = Array.from(diskFiles.keys()).some((k) =>
        k.startsWith(`${subPrefix}/`),
      )
      if (exists || opts?.create) {
        return makeDirHandle(subName, subPrefix)
      }
      throw new Error(`Directory not found: ${subName}`)
    },
    async getFileHandle(fileName: string, opts?: { create?: boolean }) {
      const fullPath = prefix ? `${prefix}/${fileName}` : fileName
      if (diskFiles.has(fullPath) || opts?.create) {
        return makeFileHandle(fileName, fullPath)
      }
      throw new Error(`File not found: ${fileName}`)
    },
  })

  return {
    rootHandle: makeDirHandle('mock-workspace', ''),
    diskFiles,
    writeCount,
  }
}

describe('schemaVersion の導入・後方互換性・将来バージョン保護・出力同一性', () => {
  const FUTURE_SCHEMA_VERSION = CURRENT_BULLETIN_SCHEMA_VERSION + 1

  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
  })

  afterEach(() => {
    cleanup()
    localStorage.clear()
    sessionStorage.clear()
    vi.useRealTimers()
    delete (window as unknown as { showDirectoryPicker?: unknown })
      .showDirectoryPicker
    vi.restoreAllMocks()
  })

  it('新規JSON生成とエクスポートは最上位先頭に現在の schemaVersion を含み、既存キー構造を維持する', async () => {
    const factory = createFactorySamplePreset()
    const sample = createSamplePreset()

    expect(factory.schemaVersion).toBe(CURRENT_BULLETIN_SCHEMA_VERSION)
    expect(factory.version).toBe(1)
    expect(Object.keys(factory)[0]).toBe('schemaVersion')
    expect(sample.schemaVersion).toBe(CURRENT_BULLETIN_SCHEMA_VERSION)
    expect(sample.version).toBe(1)
    expect(Object.keys(sample)[0]).toBe('schemaVersion')

    const capturedBlobs: Blob[] = []
    vi.spyOn(URL, 'createObjectURL').mockImplementation((obj: Blob | MediaSource) => {
      if (obj instanceof Blob) capturedBlobs.push(obj)
      return 'blob:export-test'
    })
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

    const filename = exportBulletinJson(sample)
    expect(filename).toBe('主日週報_2026-12-06.json')
    expect(capturedBlobs).toHaveLength(1)

    const exportedText = await readBlobText(capturedBlobs[0])
    const exportedObj = JSON.parse(exportedText) as Record<string, unknown>
    expect(Object.keys(exportedObj)[0]).toBe('schemaVersion')
    expect(exportedObj.schemaVersion).toBe(CURRENT_BULLETIN_SCHEMA_VERSION)
    expect(exportedObj.version).toBe(1)
  })

  it('schemaVersion のない旧JSONを読み込んでも元データを変更・欠落させず現行 schemaVersion として扱い、再保存時に先頭へ schemaVersion を付与する', () => {
    const legacyOriginal = {
      version: 1,
      issueNumber: 120,
      date: '2026-05-17',
      churchHeader: {
        churchName: '架空旧JSON教会',
        pastors: '牧師 架空 一郎',
      },
      page1: {
        serviceTitle: '昇天後主日礼拝',
        sermonTitle: '「ともに歩む主」',
      },
      notices: [
        {
          id: 'n-1',
          title: '旧形式お知らせ',
          tag: '【教会】',
          body: '元の本文を保持',
          bullet: '○' as const,
          page: 2 as const,
          continueNextWeek: true,
        },
      ],
    }
    const snapshotBefore = JSON.stringify(legacyOriginal)

    const loaded = parseBulletinJson(snapshotBefore)
    const mergedFromObj = mergeWithPreset(legacyOriginal)

    // 入力オブジェクトが変更されないこと
    expect(JSON.stringify(legacyOriginal)).toBe(snapshotBefore)
    expect('schemaVersion' in legacyOriginal).toBe(false)

    // 読み込み結果の検証
    expect(loaded.schemaVersion).toBe(CURRENT_BULLETIN_SCHEMA_VERSION)
    expect(loaded.version).toBe(1)
    expect(Object.keys(loaded)[0]).toBe('schemaVersion')
    expect(loaded.issueNumber).toBe(120)
    expect(loaded.date).toBe('2026-05-17')
    expect(loaded.churchHeader.churchName).toBe('架空旧JSON教会')
    expect(loaded.page1.serviceTitle).toBe('昇天後主日礼拝')
    expect(loaded.notices[0]?.body).toBe('元の本文を保持')
    expect(mergedFromObj).toEqual(loaded)

    // 再保存（シリアライズ）時に先頭に schemaVersion が出力されること
    const reserialized = JSON.parse(
      serializeBulletinJson(loaded, true),
    ) as Record<string, unknown>
    expect(Object.keys(reserialized)[0]).toBe('schemaVersion')
    expect(reserialized.schemaVersion).toBe(CURRENT_BULLETIN_SCHEMA_VERSION)
    expect(reserialized.version).toBe(1)
    expect(reserialized.issueNumber).toBe(120)
  })

  it('自動保存（sessionStorage / 作業フォルダ）とリロード復元で現行 schemaVersion が維持・補完される', async () => {
    // 1. sessionStorage の通常保存・復元
    const doc = createSamplePreset()
    doc.issueNumber = 321
    saveDraftToSessionStorage(doc)
    const rawSaved = sessionStorage.getItem(SESSION_DRAFT_STORAGE_KEY)!
    expect(Object.keys(JSON.parse(rawSaved) as Record<string, unknown>)[0]).toBe(
      'schemaVersion',
    )
    const restored = loadDraftFromSessionStorage()
    expect(restored.schemaVersion).toBe(CURRENT_BULLETIN_SCHEMA_VERSION)
    expect(restored.issueNumber).toBe(321)

    // 2. schemaVersion なしの旧 sessionStorage 下書きの復元
    sessionStorage.setItem(
      SESSION_DRAFT_STORAGE_KEY,
      JSON.stringify({
        version: 1,
        issueNumber: 222,
        date: '2026-06-07',
      }),
    )
    const legacyRestored = loadDraftFromSessionStorageWithStatus()
    expect(legacyRestored.unsupportedSchemaError).toBeNull()
    expect(legacyRestored.doc.schemaVersion).toBe(
      CURRENT_BULLETIN_SCHEMA_VERSION,
    )
    expect(legacyRestored.doc.issueNumber).toBe(222)

    // 3. 作業フォルダへの保存と自動保存
    const mockFs = createMockWorkspace()
    await writeWorkspaceJsonFile(mockFs.rootHandle, '主日週報_2026-12-06.json', doc)
    const written = JSON.parse(
      mockFs.diskFiles.get('json/2026年度/主日週報_2026-12-06.json')!,
    ) as Record<string, unknown>
    expect(Object.keys(written)[0]).toBe('schemaVersion')
    expect(written.schemaVersion).toBe(CURRENT_BULLETIN_SCHEMA_VERSION)
  })

  it('作業フォルダから schemaVersion なしの旧JSONを開いても元ファイルは自動上書きされず、編集時の自動保存で現行 schemaVersion が付与される', async () => {
    vi.useFakeTimers()

    const legacyRawText = JSON.stringify(
      {
        version: 1,
        issueNumber: 99,
        date: '2026-12-06',
        churchHeader: { churchName: '架空そのまま教会' },
      },
      null,
      2,
    )
    const targetPath = 'json/2026年度/主日週報_2026-12-06.json'
    const mockFs = createMockWorkspace({ [targetPath]: legacyRawText })
    ;(
      window as unknown as {
        showDirectoryPicker?: () => Promise<WorkspaceDirectoryHandle>
      }
    ).showDirectoryPicker = async () => mockFs.rootHandle

    let currentDoc = createFactorySamplePreset()
    const onLoadDocument = vi.fn((loaded: BulletinDocument) => {
      currentDoc = loaded
    })
    const onToast = vi.fn()

    const { result, rerender } = renderHook(
      ({ doc }: { doc: BulletinDocument }) =>
        useWorkspaceFolder({
          doc,
          onLoadDocument,
          onToast,
        }),
      { initialProps: { doc: currentDoc } },
    )

    await act(async () => {
      await result.current.handleConnect()
    })

    const targetItem = result.current.files.find(
      (f) => f.relativePath === targetPath,
    )
    expect(targetItem).toBeDefined()

    await act(async () => {
      const ok = await result.current.handleOpenFile(targetItem!)
      expect(ok).toBe(true)
    })

    rerender({ doc: currentDoc })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000)
    })

    // 開いただけでは元ファイルは変更・上書きされない
    expect(mockFs.writeCount.get(targetPath) ?? 0).toBe(0)
    expect(mockFs.diskFiles.get(targetPath)).toBe(legacyRawText)
    expect(onLoadDocument).toHaveBeenCalledTimes(1)
    expect(currentDoc.schemaVersion).toBe(CURRENT_BULLETIN_SCHEMA_VERSION)

    // ユーザーが編集すると自動保存が走り現行 schemaVersion 付きで保存される
    const edited: BulletinDocument = {
      ...currentDoc,
      churchHeader: {
        ...currentDoc.churchHeader,
        churchName: '架空更新後教会',
      },
    }
    rerender({ doc: edited })

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1600)
    })

    expect(mockFs.writeCount.get(targetPath)).toBe(1)
    const savedObj = JSON.parse(mockFs.diskFiles.get(targetPath)!) as Record<
      string,
      unknown
    >
    expect(Object.keys(savedObj)[0]).toBe('schemaVersion')
    expect(savedObj.schemaVersion).toBe(CURRENT_BULLETIN_SCHEMA_VERSION)
    expect((savedObj.churchHeader as { churchName: string }).churchName).toBe(
      '架空更新後教会',
    )
  })

  it('次週へ繰越（carryOverToNextWeek）で生成される新規週報JSONにも先頭に現行 schemaVersion が含まれる', () => {
    const legacyLike = mergeWithPreset({
      issueNumber: 50,
      date: '2026-12-06',
    })
    const carried = carryOverToNextWeek(legacyLike)

    expect(carried.schemaVersion).toBe(CURRENT_BULLETIN_SCHEMA_VERSION)
    expect(carried.version).toBe(1)
    expect(Object.keys(carried)[0]).toBe('schemaVersion')
    expect(carried.issueNumber).toBe(51)
    expect(carried.date).toBe('2026-12-13')

    const serialized = JSON.parse(serializeBulletinJson(carried)) as Record<
      string,
      unknown
    >
    expect(Object.keys(serialized)[0]).toBe('schemaVersion')
    expect(serialized.schemaVersion).toBe(CURRENT_BULLETIN_SCHEMA_VERSION)
  })

  it('対応バージョンより高い schemaVersion や不正な schemaVersion を拒否し、自動変換・上書き・自動保存を防止する', async () => {
    vi.useFakeTimers()

    // 1. parseBulletinJson / mergeWithPreset の直接検証
    expect(() =>
      parseBulletinJson(
        JSON.stringify({ schemaVersion: FUTURE_SCHEMA_VERSION, issueNumber: 1 }),
      ),
    ).toThrow(UnsupportedSchemaVersionError)
    expect(() => mergeWithPreset({ schemaVersion: 99 })).toThrow(
      UnsupportedSchemaVersionError,
    )
    expect(() =>
      parseBulletinJson(
        JSON.stringify({
          format: 'tottori-bulletin-legacy-backup',
          schemaVersion: FUTURE_SCHEMA_VERSION,
          bulletin: { issueNumber: 1 },
        }),
      ),
    ).toThrow(UnsupportedSchemaVersionError)
    expect(() => mergeWithPreset({ schemaVersion: 0 })).toThrow()
    expect(() => mergeWithPreset({ schemaVersion: -1 })).toThrow()
    expect(() =>
      mergeWithPreset({ schemaVersion: String(FUTURE_SCHEMA_VERSION) }),
    ).toThrow()
    expect(() => mergeWithPreset({ schemaVersion: null })).toThrow()

    // 2. 作業フォルダから将来バージョンのファイルを開いても警告し、読込・上書き・自動保存を行わない
    const futureText = JSON.stringify(
      {
        schemaVersion: FUTURE_SCHEMA_VERSION,
        version: 1,
        issueNumber: 999,
        date: '2026-12-20',
        churchHeader: { churchName: '未来形式教会' },
      },
      null,
      2,
    )
    const futurePath = 'json/2026年度/主日週報_2026-12-20.json'
    const mockFs = createMockWorkspace({ [futurePath]: futureText })
    ;(
      window as unknown as {
        showDirectoryPicker?: () => Promise<WorkspaceDirectoryHandle>
      }
    ).showDirectoryPicker = async () => mockFs.rootHandle

    const initialDoc = createFactorySamplePreset()
    const onLoadDocument = vi.fn()
    const onToast = vi.fn()

    const { result } = renderHook(() =>
      useWorkspaceFolder({
        doc: initialDoc,
        onLoadDocument,
        onToast,
      }),
    )

    await act(async () => {
      await result.current.handleConnect()
    })

    const futureItem = result.current.files.find(
      (f) => f.relativePath === futurePath,
    )
    expect(futureItem).toBeDefined()

    await act(async () => {
      const ok = await result.current.handleOpenFile(futureItem!)
      expect(ok).toBe(false)
    })

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000)
    })

    expect(onLoadDocument).not.toHaveBeenCalled()
    expect(mockFs.writeCount.get(futurePath) ?? 0).toBe(0)
    expect(mockFs.diskFiles.get(futurePath)).toBe(futureText)
    expect(onToast).toHaveBeenCalledWith(
      expect.stringContaining(`schemaVersion: ${FUTURE_SCHEMA_VERSION}`),
      'error',
    )
  })

  it('App で sessionStorage に将来バージョンのデータがある場合および手動JSON読込で将来バージョンを開いた場合、警告を表示し既存データの上書き・自動保存を行わない', async () => {
    // 1. sessionStorage に将来バージョンが保存されている状態で起動
    const futureDraft = JSON.stringify({
      schemaVersion: FUTURE_SCHEMA_VERSION,
      version: 1,
      issueNumber: 888,
      date: '2026-12-27',
    })
    sessionStorage.setItem(SESSION_DRAFT_STORAGE_KEY, futureDraft)

    const view = render(<App />)

    await waitFor(() => {
      expect(view.getByRole('status').textContent).toContain(
        `schemaVersion: ${FUTURE_SCHEMA_VERSION}`,
      )
    })
    // sessionStorage 上の未来バージョンデータが初期プリセットで上書きされていないこと
    expect(sessionStorage.getItem(SESSION_DRAFT_STORAGE_KEY)).toBe(futureDraft)

    // 2. 編集操作しても sessionStorage 上の未来バージョンデータを自動保存で上書きしない
    const issueInput = view.getByDisplayValue('1') as HTMLInputElement
    fireEvent.change(issueInput, { target: { value: '5' } })
    expect(sessionStorage.getItem(SESSION_DRAFT_STORAGE_KEY)).toBe(futureDraft)

    cleanup()
    sessionStorage.clear()

    // 3. 通常の起動状態で手動JSON読込から将来バージョンファイルを読み込んだ場合
    const appView = render(<App />)
    await waitFor(() => {
      expect(sessionStorage.getItem(SESSION_DRAFT_STORAGE_KEY)).not.toBeNull()
    })
    const beforeImportStorage = sessionStorage.getItem(SESSION_DRAFT_STORAGE_KEY)

    fireEvent.click(appView.getByRole('button', { name: /データ・保管庫/ }))
    const fileInput = document.querySelector(
      'input[type="file"]:not([accept])',
    ) as HTMLInputElement
    expect(fileInput).not.toBeNull()

    const futureFile = new File([futureDraft], 'future_bulletin.json', {
      type: 'application/json',
    })
    Object.defineProperty(futureFile, 'text', {
      value: async () => futureDraft,
    })

    await act(async () => {
      fireEvent.change(fileInput, { target: { files: [futureFile] } })
    })

    await waitFor(() => {
      expect(appView.getByRole('status').textContent).toContain(
        `schemaVersion: ${FUTURE_SCHEMA_VERSION}`,
      )
    })
    // 現在の編集データおよび sessionStorage が未来JSONで上書きされないこと
    expect(appView.queryByDisplayValue('888')).toBeNull()
    expect(sessionStorage.getItem(SESSION_DRAFT_STORAGE_KEY)).toBe(
      beforeImportStorage,
    )
  })

  it('旧JSON読み込み時と現行 schemaVersion 再保存時で4面プレビューおよび印刷/PDF出力が完全に同一である', () => {
    const legacyDocInput = {
      version: 1,
      issueNumber: 15,
      date: '2026-12-06',
      churchHeader: {
        denomination: '日本基督教団',
        churchName: '架空出力検証教会',
        founded: '創立1950.1.1',
        pastors: '牧師 架空 太郎',
        address: '〒000-0000　架空市1-2-3',
        contact: 'TEL 000-000-0000',
        homepage: 'https://example.org',
        showIllustration: false,
      },
    }

    const fromLegacy = mergeWithPreset(legacyDocInput)
    const reserialized = serializeBulletinJson(fromLegacy, true)
    const fromResaved = parseBulletinJson(reserialized)

    const renderAllOutputs = (doc: BulletinDocument) => {
      const container = document.createElement('div')
      const { unmount } = render(
        <div>
          <div data-out="p1">
            <Page1Preview doc={doc} />
          </div>
          <div data-out="p2">
            <Page2Preview doc={doc} />
          </div>
          <div data-out="p3">
            <Page3Preview doc={doc} />
          </div>
          <div data-out="p4">
            <Page4Preview doc={doc} />
          </div>
          <div data-out="print">
            <PrintSheets doc={doc} />
          </div>
        </div>,
        { container },
      )
      const snapshot = {
        p1: container.querySelector('[data-out="p1"]')!.innerHTML,
        p2: container.querySelector('[data-out="p2"]')!.innerHTML,
        p3: container.querySelector('[data-out="p3"]')!.innerHTML,
        p4: container.querySelector('[data-out="p4"]')!.innerHTML,
        print: container.querySelector('[data-out="print"]')!.innerHTML,
      }
      unmount()
      return snapshot
    }

    const outLegacy = renderAllOutputs(fromLegacy)
    const outResaved = renderAllOutputs(fromResaved)

    expect(outResaved.p1).toBe(outLegacy.p1)
    expect(outResaved.p2).toBe(outLegacy.p2)
    expect(outResaved.p3).toBe(outLegacy.p3)
    expect(outResaved.p4).toBe(outLegacy.p4)
    expect(outResaved.print).toBe(outLegacy.print)

    // プレビュー・印刷出力に編集用連番や総項目数が含まれないこと
    expect(outResaved.p1).not.toContain('order-item-number')
    expect(outResaved.p1).not.toContain('order-item-count')
    expect(outResaved.p1).not.toMatch(/計\s*\d+項目/)
    expect(outResaved.print).not.toContain('order-item-number')
    expect(outResaved.print).not.toContain('order-item-count')
    expect(outResaved.print).not.toMatch(/計\s*\d+項目/)
  })

  it('未対応の schemaVersion により自動保存が遮断された後でも、正常なJSONの明示的読込または新規週報作成（次週へ繰越・初期サンプル復元）で自動保存が再開する', async () => {
    const futureDraft = JSON.stringify({
      schemaVersion: FUTURE_SCHEMA_VERSION,
      version: 1,
      issueNumber: 888,
      date: '2026-12-27',
    })

    // (a) 正常JSONの明示的読込で自動保存が再開される
    sessionStorage.setItem(SESSION_DRAFT_STORAGE_KEY, futureDraft)
    const viewA = render(<App />)
    await waitFor(() => {
      expect(viewA.getByRole('status').textContent).toContain(
        `schemaVersion: ${FUTURE_SCHEMA_VERSION}`,
      )
    })
    expect(sessionStorage.getItem(SESSION_DRAFT_STORAGE_KEY)).toBe(futureDraft)

    fireEvent.click(viewA.getByRole('button', { name: /データ・保管庫/ }))
    const fileInputA = document.querySelector(
      'input[type="file"]:not([accept])',
    ) as HTMLInputElement
    const validText = serializeBulletinJson(
      mergeWithPreset({
        issueNumber: 333,
        date: '2026-12-06',
        churchHeader: { churchName: '架空再開教会' },
      }),
      true,
    )
    const validFile = new File([validText], 'valid.json', {
      type: 'application/json',
    })
    Object.defineProperty(validFile, 'text', {
      value: async () => validText,
    })

    await act(async () => {
      fireEvent.change(fileInputA, { target: { files: [validFile] } })
    })

    await waitFor(() => {
      const saved = sessionStorage.getItem(SESSION_DRAFT_STORAGE_KEY)
      expect(saved).not.toBeNull()
      expect(saved).not.toBe(futureDraft)
      expect(JSON.parse(saved!).issueNumber).toBe(333)
    })

    // 続く編集も自動保存される
    fireEvent.change(viewA.getByDisplayValue('333'), {
      target: { value: '334' },
    })
    await waitFor(() => {
      expect(
        JSON.parse(sessionStorage.getItem(SESSION_DRAFT_STORAGE_KEY)!).issueNumber,
      ).toBe(334)
    })

    cleanup()
    sessionStorage.clear()

    // (b) 「次週へ繰越」で新規週報を生成した場合も自動保存が再開される
    sessionStorage.setItem(SESSION_DRAFT_STORAGE_KEY, futureDraft)
    const viewB = render(<App />)
    await waitFor(() => {
      expect(viewB.getByRole('status').textContent).toContain(
        `schemaVersion: ${FUTURE_SCHEMA_VERSION}`,
      )
    })
    fireEvent.click(viewB.getByRole('button', { name: /次週へ繰越/ }))
    fireEvent.click(
      viewB.getByRole('button', { name: /次週へ繰越を実行/ }),
    )

    await waitFor(() => {
      const saved = sessionStorage.getItem(SESSION_DRAFT_STORAGE_KEY)
      expect(saved).not.toBeNull()
      expect(saved).not.toBe(futureDraft)
      const parsed = JSON.parse(saved!)
      expect(parsed.schemaVersion).toBe(CURRENT_BULLETIN_SCHEMA_VERSION)
      expect(parsed.issueNumber).toBe(2)
    })

    fireEvent.change(viewB.getByDisplayValue('2'), {
      target: { value: '9' },
    })
    await waitFor(() => {
      expect(
        JSON.parse(sessionStorage.getItem(SESSION_DRAFT_STORAGE_KEY)!).issueNumber,
      ).toBe(9)
    })

    cleanup()
    sessionStorage.clear()

    // (c) 「初期サンプルデータを復元」で新規週報を作成した場合も自動保存が再開される
    sessionStorage.setItem(SESSION_DRAFT_STORAGE_KEY, futureDraft)
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const viewC = render(<App />)
    await waitFor(() => {
      expect(viewC.getByRole('status').textContent).toContain(
        `schemaVersion: ${FUTURE_SCHEMA_VERSION}`,
      )
    })
    fireEvent.click(viewC.getByRole('button', { name: /データ・保管庫/ }))
    fireEvent.click(
      viewC.getByRole('button', { name: /初期サンプルデータを復元/ }),
    )

    await waitFor(() => {
      const saved = sessionStorage.getItem(SESSION_DRAFT_STORAGE_KEY)
      expect(saved).not.toBeNull()
      expect(saved).not.toBe(futureDraft)
      expect(JSON.parse(saved!).schemaVersion).toBe(
        CURRENT_BULLETIN_SCHEMA_VERSION,
      )
    })

    fireEvent.change(viewC.getByDisplayValue('1'), {
      target: { value: '12' },
    })
    await waitFor(() => {
      expect(
        JSON.parse(sessionStorage.getItem(SESSION_DRAFT_STORAGE_KEY)!).issueNumber,
      ).toBe(12)
    })

    cleanup()
    sessionStorage.clear()

    // (d) 作業フォルダでも、未来バージョン読込拒否後に正常ファイル読込・繰越・編集で自動保存が動作する
    vi.useFakeTimers()
    const v1Path = 'json/2026年度/主日週報_2026-12-06.json'
    const v2Path = 'json/2026年度/主日週報_2026-12-20.json'
    const mockFs = createMockWorkspace({
      [v1Path]: serializeBulletinJson(
        mergeWithPreset({ issueNumber: 10, date: '2026-12-06' }),
        true,
      ),
      [v2Path]: futureDraft,
    })
    ;(
      window as unknown as {
        showDirectoryPicker?: () => Promise<WorkspaceDirectoryHandle>
      }
    ).showDirectoryPicker = async () => mockFs.rootHandle

    let wsDoc = createFactorySamplePreset()
    const onToast = vi.fn()
    const { result, rerender } = renderHook(
      ({ doc }: { doc: BulletinDocument }) =>
        useWorkspaceFolder({
          doc,
          onLoadDocument: (loaded) => {
            wsDoc = loaded
          },
          onToast,
        }),
      { initialProps: { doc: wsDoc } },
    )

    await act(async () => {
      await result.current.handleConnect()
    })
    const futureItem = result.current.files.find(
      (f) => f.relativePath === v2Path,
    )!
    await act(async () => {
      expect(await result.current.handleOpenFile(futureItem)).toBe(false)
    })

    const validItem = result.current.files.find(
      (f) => f.relativePath === v1Path,
    )!
    await act(async () => {
      expect(await result.current.handleOpenFile(validItem)).toBe(true)
    })
    wsDoc = {
      ...wsDoc,
      churchHeader: { ...wsDoc.churchHeader, churchName: '架空再保存教会' },
    }
    rerender({ doc: wsDoc })

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1600)
    })
    expect(mockFs.writeCount.get(v1Path)).toBe(1)
    expect(mockFs.diskFiles.get(v1Path)).toContain('架空再保存教会')
  })

  it('作業フォルダの保存先JSONが外部で未来バージョンへ変更されていた場合、自動保存・手動保存の直前に検知し上書きを防止する', async () => {
    vi.useFakeTimers()

    const doc = createFactorySamplePreset()
    doc.date = '2026-12-13'
    const targetPath = 'json/2026年度/主日週報_2026-12-13.json'
    const futureDiskContent = JSON.stringify(
      {
        schemaVersion: FUTURE_SCHEMA_VERSION,
        version: 1,
        issueNumber: 777,
        date: '2026-12-13',
        churchHeader: { churchName: '外部更新未来教会' },
      },
      null,
      2,
    )

    // 1. writeWorkspaceJsonFile 単体での上書き防止検証
    const directMockFs = createMockWorkspace({ [targetPath]: futureDiskContent })
    await expect(
      writeWorkspaceJsonFile(
        directMockFs.rootHandle,
        '主日週報_2026-12-13.json',
        doc,
      ),
    ).rejects.toThrow(UnsupportedSchemaVersionError)
    expect(directMockFs.writeCount.get(targetPath) ?? 0).toBe(0)
    expect(directMockFs.diskFiles.get(targetPath)).toBe(futureDiskContent)

    // 2. useWorkspaceFolder の自動保存・手動保存での検知と保護
    const mockFs = createMockWorkspace({
      [targetPath]: serializeBulletinJson(doc, true),
    })
    ;(
      window as unknown as {
        showDirectoryPicker?: () => Promise<WorkspaceDirectoryHandle>
      }
    ).showDirectoryPicker = async () => mockFs.rootHandle

    const onSaveSuccess = vi.fn()
    const onToast = vi.fn()
    const { result, rerender } = renderHook(
      ({ current }: { current: BulletinDocument }) =>
        useWorkspaceFolder({
          doc: current,
          onLoadDocument: vi.fn(),
          onSaveSuccess,
          onToast,
        }),
      { initialProps: { current: doc } },
    )

    await act(async () => {
      await result.current.handleConnect()
    })

    // 外部（Google Drive 同期等）により対象ファイルが将来バージョンに更新された想定
    mockFs.diskFiles.set(targetPath, futureDiskContent)
    const writesBefore = mockFs.writeCount.get(targetPath) ?? 0

    // エディタ上で編集 -> 1.5秒後の自動保存が走るが、保存直前チェックで上書き阻止
    rerender({
      current: {
        ...doc,
        churchHeader: {
          ...doc.churchHeader,
          churchName: 'ローカル編集中教会',
        },
      },
    })

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1600)
    })

    expect(mockFs.writeCount.get(targetPath) ?? 0).toBe(writesBefore)
    expect(mockFs.diskFiles.get(targetPath)).toBe(futureDiskContent)
    expect(onSaveSuccess).not.toHaveBeenCalled()
    expect(result.current.autoSaveStatus.state).toBe('error')
    if (result.current.autoSaveStatus.state === 'error') {
      expect(result.current.autoSaveStatus.message).toContain(
        `schemaVersion: ${FUTURE_SCHEMA_VERSION}`,
      )
      expect(result.current.autoSaveStatus.message).toContain('上書き保存を中止')
    }
    expect(onToast).toHaveBeenCalledWith(
      expect.stringContaining(`schemaVersion: ${FUTURE_SCHEMA_VERSION}`),
      'error',
    )

    // 手動保存（今すぐフォルダ上書き保存）でも同様に上書きされない
    onToast.mockClear()
    await act(async () => {
      await result.current.handleSaveToFolder()
    })
    expect(mockFs.writeCount.get(targetPath) ?? 0).toBe(writesBefore)
    expect(mockFs.diskFiles.get(targetPath)).toBe(futureDiskContent)
    expect(result.current.autoSaveStatus.state).toBe('error')
    expect(onToast).toHaveBeenCalledWith(
      expect.stringContaining(`schemaVersion: ${FUTURE_SCHEMA_VERSION}`),
      'error',
    )
  })
})
