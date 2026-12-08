import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createFactorySamplePreset } from '../data/samplePreset'
import { useWorkspaceFolder } from '../hooks/useWorkspaceFolder'
import type { BulletinDocument } from '../types/bulletin'
import {
  writeWorkspaceJsonFile,
  type WorkspaceDirectoryHandle,
  type WorkspaceFileHandle,
  type WorkspacePermissionState,
} from '../utils/workspaceFolder'

interface MockHandleOptions {
  name?: string
  permission?: WorkspacePermissionState
  failWriteMessage?: string | null
  failCreateWritableMessage?: string | null
}

function createMockWorkspaceDirectory(options: MockHandleOptions = {}) {
  const writtenFiles = new Map<string, string>()
  let permission: WorkspacePermissionState = options.permission ?? 'granted'
  let failWriteMessage: string | null = options.failWriteMessage ?? null
  let failCreateWritableMessage: string | null =
    options.failCreateWritableMessage ?? null

  const makeFileHandle = (
    name: string,
    fullPath: string,
    content = '',
  ): WorkspaceFileHandle => ({
    kind: 'file',
    name,
    async getFile() {
      return new File([writtenFiles.get(fullPath) ?? content], name, {
        type: 'application/json',
        lastModified: 1700000000000,
      })
    },
    async createWritable() {
      if (failCreateWritableMessage) {
        throw new Error(failCreateWritableMessage)
      }
      return {
        async write(data: string | Blob | ArrayBuffer) {
          if (failWriteMessage) {
            throw new Error(failWriteMessage)
          }
          writtenFiles.set(fullPath, typeof data === 'string' ? data : '')
        },
        async close() {},
      }
    },
  })

  const makeDirHandle = (
    dirName: string,
    prefix: string,
    children = new Map<string, WorkspaceDirectoryHandle | WorkspaceFileHandle>(),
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
      for (const entry of children.values()) {
        yield entry
      }
    },
    async getDirectoryHandle(subName: string, opts?: { create?: boolean }) {
      const existing = children.get(subName)
      if (existing && existing.kind === 'directory') {
        return existing
      }
      if (opts?.create) {
        const nextPrefix = prefix ? `${prefix}/${subName}` : subName
        const created = makeDirHandle(subName, nextPrefix)
        children.set(subName, created)
        return created
      }
      throw new Error(`Directory not found: ${subName}`)
    },
    async getFileHandle(fileName: string, opts?: { create?: boolean }) {
      const existing = children.get(fileName)
      if (existing && existing.kind === 'file') {
        return existing
      }
      if (opts?.create) {
        const fullPath = prefix ? `${prefix}/${fileName}` : fileName
        const created = makeFileHandle(fileName, fullPath)
        children.set(fileName, created)
        return created
      }
      throw new Error(`File not found: ${fileName}`)
    },
  })

  const rootHandle = makeDirHandle(options.name ?? 'mock-workspace', '')

  return {
    rootHandle,
    writtenFiles,
    setPermission(next: WorkspacePermissionState) {
      permission = next
    },
    setFailWriteMessage(msg: string | null) {
      failWriteMessage = msg
    },
    setFailCreateWritableMessage(msg: string | null) {
      failCreateWritableMessage = msg
    },
  }
}

describe('ファイル保存失敗時のエラーハンドリングとフォルダ連携状態制御', () => {
  afterEach(() => {
    vi.useRealTimers()
    delete (window as unknown as { showDirectoryPicker?: unknown })
      .showDirectoryPicker
    vi.restoreAllMocks()
  })

  it('writeWorkspaceJsonFile は権限拒否や書き込み失敗時に例外を握りつぶさず送出する', async () => {
    const doc = {
      ...createFactorySamplePreset(),
      date: '2026-12-13',
      churchHeader: {
        ...createFactorySamplePreset().churchHeader,
        churchName: '架空保存テスト教会',
      },
    }

    const deniedMock = createMockWorkspaceDirectory({ permission: 'denied' })
    await expect(
      writeWorkspaceJsonFile(
        deniedMock.rootHandle,
        '主日週報_2026-12-13.json',
        doc,
      ),
    ).rejects.toThrow('作業フォルダへの書き込み権限が許可されていません。')

    const writeErrMock = createMockWorkspaceDirectory({
      failWriteMessage: 'ディスク容量不足エラー',
    })
    await expect(
      writeWorkspaceJsonFile(
        writeErrMock.rootHandle,
        '主日週報_2026-12-13.json',
        doc,
      ),
    ).rejects.toThrow('ディスク容量不足エラー')

    const okMock = createMockWorkspaceDirectory()
    const res = await writeWorkspaceJsonFile(
      okMock.rootHandle,
      '主日週報_2026-12-13.json',
      doc,
    )
    expect(res.relativePath).toBe('json/2026年度/主日週報_2026-12-13.json')
    expect(
      okMock.writtenFiles.get('json/2026年度/主日週報_2026-12-13.json'),
    ).toContain('架空保存テスト教会')
  })

  it('useWorkspaceFolder は自動保存成功時に onSaveSuccess を呼び、失敗時は error 状態とエラートーストを通知する', async () => {
    vi.useFakeTimers()

    const mockFs = createMockWorkspaceDirectory()
    ;(
      window as unknown as {
        showDirectoryPicker?: () => Promise<WorkspaceDirectoryHandle>
      }
    ).showDirectoryPicker = async () => mockFs.rootHandle

    const onLoadDocument = vi.fn()
    const onSaveSuccess = vi.fn()
    const onDisconnectCleanup = vi.fn()
    const onToast = vi.fn()

    const initialDoc: BulletinDocument = {
      ...createFactorySamplePreset(),
      date: '2026-12-13',
      churchHeader: {
        ...createFactorySamplePreset().churchHeader,
        churchName: '架空初期教会',
      },
    }

    const { result, rerender } = renderHook(
      ({ doc }: { doc: BulletinDocument }) =>
        useWorkspaceFolder({
          doc,
          onLoadDocument,
          onSaveSuccess,
          onDisconnectCleanup,
          onToast,
        }),
      { initialProps: { doc: initialDoc } },
    )

    // 作業フォルダ接続
    await act(async () => {
      await result.current.handleConnect()
    })
    expect(result.current.dirHandle).not.toBeNull()
    expect(result.current.permissionState).toBe('granted')

    // 1. 正常な自動保存（1.5秒デバウンス）
    const editedDoc: BulletinDocument = {
      ...initialDoc,
      churchHeader: {
        ...initialDoc.churchHeader,
        churchName: '架空自動保存教会',
      },
    }
    rerender({ doc: editedDoc })
    expect(result.current.autoSaveStatus.state).toBe('pending')

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1600)
    })

    expect(result.current.autoSaveStatus.state).toBe('saved')
    expect(onSaveSuccess).toHaveBeenCalledTimes(1)
    expect(
      mockFs.writtenFiles.get('json/2026年度/主日週報_2026-12-13.json'),
    ).toContain('架空自動保存教会')

    // 2. 書き込み失敗時のエラー通知（サイレント失敗させない）
    onSaveSuccess.mockClear()
    onToast.mockClear()
    mockFs.setFailCreateWritableMessage('書き込み権限が失効しました')

    const secondEditDoc: BulletinDocument = {
      ...editedDoc,
      churchHeader: {
        ...editedDoc.churchHeader,
        churchName: '架空エラー発生教会',
      },
    }
    rerender({ doc: secondEditDoc })

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1600)
    })

    expect(result.current.autoSaveStatus).toEqual({
      state: 'error',
      message: '書き込み権限が失効しました',
    })
    expect(onSaveSuccess).not.toHaveBeenCalled()
    expect(onToast).toHaveBeenCalledWith(
      expect.stringContaining('書き込み権限が失効しました'),
      'error',
    )

    // 3. 手動保存失敗時も error 状態とトーストを通知
    onToast.mockClear()
    await act(async () => {
      await result.current.handleSaveToFolder()
    })
    expect(result.current.autoSaveStatus.state).toBe('error')
    expect(onToast).toHaveBeenCalledWith(
      expect.stringContaining('フォルダ保存に失敗しました'),
      'error',
    )

    // 4. フォルダ接続解除時にクリーンアップが呼ばれる
    await act(async () => {
      await result.current.handleDisconnect()
    })
    expect(result.current.dirHandle).toBeNull()
    expect(result.current.permissionState).toBe('none')
    expect(onDisconnectCleanup).toHaveBeenCalledTimes(1)
  })
})
