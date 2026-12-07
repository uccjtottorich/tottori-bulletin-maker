import type { BulletinDocument } from '../types/bulletin'
import { parseBulletinJson } from './storage'

export type WorkspacePermissionState = 'granted' | 'prompt' | 'denied'

export interface WorkspaceFileHandle {
  readonly kind: 'file'
  readonly name: string
  getFile(): Promise<File>
  createWritable(): Promise<{
    write(data: string | Blob | ArrayBuffer): Promise<void>
    close(): Promise<void>
  }>
}

export interface WorkspaceDirectoryHandle {
  readonly kind: 'directory'
  readonly name: string
  values(): AsyncIterable<
    | WorkspaceFileHandle
    | { readonly kind: 'directory'; readonly name: string }
  >
  getFileHandle(
    name: string,
    options?: { create?: boolean },
  ): Promise<WorkspaceFileHandle>
  queryPermission?(desc: {
    mode: 'read' | 'readwrite'
  }): Promise<WorkspacePermissionState>
  requestPermission?(desc: {
    mode: 'read' | 'readwrite'
  }): Promise<WorkspacePermissionState>
}

export interface WorkspaceJsonFileInfo {
  name: string
  handle: WorkspaceFileHandle
  lastModified: number
}

const IDB_NAME = 'bulletin-editor-fs'
const IDB_STORE = 'handles'
const IDB_KEY = 'workspaceDir'

export function isFileSystemAccessSupported(): boolean {
  if (typeof window === 'undefined') return false
  const win = window as unknown as {
    showDirectoryPicker?: unknown
    isSecureContext?: boolean
  }
  return typeof win.showDirectoryPicker === 'function'
}

function openHandlesDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE)
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

export async function saveWorkspaceHandle(
  handle: WorkspaceDirectoryHandle,
): Promise<void> {
  try {
    const db = await openHandlesDb()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite')
      tx.objectStore(IDB_STORE).put(handle, IDB_KEY)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
    db.close()
  } catch {
    // Ignore IndexedDB unavailability cleanly
  }
}

export async function loadSavedWorkspaceHandle(): Promise<WorkspaceDirectoryHandle | null> {
  if (!isFileSystemAccessSupported() || typeof indexedDB === 'undefined') {
    return null
  }
  try {
    const db = await openHandlesDb()
    const handle = await new Promise<WorkspaceDirectoryHandle | null>(
      (resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readonly')
        const req = tx.objectStore(IDB_STORE).get(IDB_KEY)
        req.onsuccess = () =>
          resolve((req.result as WorkspaceDirectoryHandle | undefined) ?? null)
        req.onerror = () => reject(req.error)
      },
    )
    db.close()
    return handle
  } catch {
    return null
  }
}

export async function clearSavedWorkspaceHandle(): Promise<void> {
  if (typeof indexedDB === 'undefined') return
  try {
    const db = await openHandlesDb()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite')
      tx.objectStore(IDB_STORE).delete(IDB_KEY)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
    db.close()
  } catch {
    // Ignore cleanly
  }
}

export async function queryWorkspacePermission(
  handle: WorkspaceDirectoryHandle,
  mode: 'read' | 'readwrite' = 'readwrite',
): Promise<WorkspacePermissionState> {
  if (typeof handle.queryPermission !== 'function') return 'granted'
  try {
    return await handle.queryPermission({ mode })
  } catch {
    return 'denied'
  }
}

export async function requestWorkspacePermission(
  handle: WorkspaceDirectoryHandle,
  mode: 'read' | 'readwrite' = 'readwrite',
): Promise<WorkspacePermissionState> {
  if (typeof handle.requestPermission !== 'function') return 'granted'
  try {
    return await handle.requestPermission({ mode })
  } catch {
    return 'denied'
  }
}

export async function pickWorkspaceDirectory(): Promise<WorkspaceDirectoryHandle | null> {
  const win = window as unknown as {
    showDirectoryPicker?: (opts?: {
      id?: string
      mode?: 'read' | 'readwrite'
    }) => Promise<WorkspaceDirectoryHandle>
  }
  if (typeof win.showDirectoryPicker !== 'function') return null

  try {
    const handle = await win.showDirectoryPicker({
      id: 'bulletin-workspace',
      mode: 'readwrite',
    })
    await saveWorkspaceHandle(handle)
    return handle
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return null
    }
    throw err
  }
}

const ISO_JSON_RE = /^(\d{4}-\d{2}-\d{2})\.json$/i

export async function listWorkspaceJsonFiles(
  handle: WorkspaceDirectoryHandle,
): Promise<WorkspaceJsonFileInfo[]> {
  const items: WorkspaceJsonFileInfo[] = []
  for await (const entry of handle.values()) {
    if (entry.kind !== 'file') continue
    if (!entry.name.toLowerCase().endsWith('.json')) continue
    try {
      const file = await entry.getFile()
      items.push({
        name: entry.name,
        handle: entry,
        lastModified: file.lastModified,
      })
    } catch {
      items.push({
        name: entry.name,
        handle: entry,
        lastModified: 0,
      })
    }
  }

  return items.sort((a, b) => {
    const aIso = a.name.match(ISO_JSON_RE)?.[1]
    const bIso = b.name.match(ISO_JSON_RE)?.[1]
    if (aIso && bIso) return bIso.localeCompare(aIso) // YYYY-MM-DD newest first
    if (aIso) return -1
    if (bIso) return 1
    return a.name.localeCompare(b.name, 'ja')
  })
}

export async function readWorkspaceJsonFile(
  fileHandle: WorkspaceFileHandle,
): Promise<BulletinDocument> {
  const file = await fileHandle.getFile()
  const text = await file.text()
  return parseBulletinJson(text)
}

export async function writeWorkspaceJsonFile(
  dirHandle: WorkspaceDirectoryHandle,
  filename: string,
  doc: BulletinDocument,
): Promise<void> {
  const perm = await queryWorkspacePermission(dirHandle, 'readwrite')
  if (perm !== 'granted') {
    const req = await requestWorkspacePermission(dirHandle, 'readwrite')
    if (req !== 'granted') {
      throw new Error('作業フォルダへの書き込み権限が許可されていません。')
    }
  }

  const fileHandle = await dirHandle.getFileHandle(filename, { create: true })
  const writable = await fileHandle.createWritable()
  await writable.write(JSON.stringify(doc, null, 2))
  await writable.close()
}
