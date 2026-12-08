import type { BulletinDocument } from '../types/bulletin'
import {
  assertSupportedJsonTextForOverwrite,
  getBulletinJsonFilename,
  parseBulletinJson,
  serializeBulletinJson,
} from './storage'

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
  values(): AsyncIterable<WorkspaceFileHandle | WorkspaceDirectoryHandle>
  getFileHandle(
    name: string,
    options?: { create?: boolean },
  ): Promise<WorkspaceFileHandle>
  getDirectoryHandle(
    name: string,
    options?: { create?: boolean },
  ): Promise<WorkspaceDirectoryHandle>
  queryPermission?(desc: {
    mode: 'read' | 'readwrite'
  }): Promise<WorkspacePermissionState>
  requestPermission?(desc: {
    mode: 'read' | 'readwrite'
  }): Promise<WorkspacePermissionState>
}

export interface WorkspaceJsonFileInfo {
  name: string
  fiscalYear: string | null
  location: 'fiscal' | 'json-root' | 'root'
  relativePath: string
  handle: WorkspaceFileHandle
  lastModified: number
}

export interface WorkspaceJsonListing {
  fiscalYears: string[]
  files: WorkspaceJsonFileInfo[]
}

export interface WorkspaceExcelFileInfo {
  name: string
  relativePath: string
  location: 'master' | 'root'
  handle: WorkspaceFileHandle
  lastModified: number
}

const IDB_NAME = 'bulletin-editor-fs'
const IDB_STORE = 'handles'
const IDB_KEY = 'workspaceDir'

/**
 * 日本の会計年度（4月始まり〜翌年3月締め）を算出する。
 * 例: 2026-12-13 / 2027-01-03 -> "2026年度", 2027-04-04 -> "2027年度"
 */
export function getJapaneseFiscalYearLabel(isoDate: string): string {
  const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (m) {
    const year = Number(m[1])
    const month = Number(m[2])
    const fy = month >= 4 ? year : year - 1
    return `${fy}年度`
  }
  const now = new Date()
  const nowFy =
    now.getMonth() + 1 >= 4 ? now.getFullYear() : now.getFullYear() - 1
  return `${nowFy}年度`
}

export function getWorkspaceJsonRelativePath(doc: BulletinDocument): string {
  return `json/${getJapaneseFiscalYearLabel(doc.date)}/${getBulletinJsonFilename(doc)}`
}

export function isFileSystemAccessSupported(): boolean {
  if (typeof window === 'undefined') return false
  const win = window as unknown as {
    showDirectoryPicker?: unknown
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

  try {
    await new Promise<void>((resolve) => {
      let settled = false
      const finish = () => {
        if (!settled) {
          settled = true
          resolve()
        }
      }
      const timer = window.setTimeout(finish, 400)
      const req = indexedDB.deleteDatabase(IDB_NAME)
      req.onsuccess = () => {
        window.clearTimeout(timer)
        finish()
      }
      req.onerror = () => {
        window.clearTimeout(timer)
        finish()
      }
      req.onblocked = () => {
        window.clearTimeout(timer)
        finish()
      }
    })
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

const ISO_JSON_RE = /^(?:主日週報_)?(\d{4}-\d{2}-\d{2})\.json$/i
const FISCAL_YEAR_DIR_RE = /^(\d{4})年度$/

async function readFileLastModified(handle: WorkspaceFileHandle): Promise<number> {
  try {
    const file = await handle.getFile()
    return file.lastModified
  } catch {
    return 0
  }
}

function sortJsonFiles(files: WorkspaceJsonFileInfo[]): WorkspaceJsonFileInfo[] {
  return files.sort((a, b) => {
    const aIso = a.name.match(ISO_JSON_RE)?.[1]
    const bIso = b.name.match(ISO_JSON_RE)?.[1]
    if (aIso && bIso) {
      const cmp = bIso.localeCompare(aIso) // YYYY-MM-DD newest first
      if (cmp !== 0) return cmp
    } else if (aIso) {
      return -1
    } else if (bIso) {
      return 1
    }
    return a.relativePath.localeCompare(b.relativePath, 'ja')
  })
}

export async function listWorkspaceJsonFiles(
  rootHandle: WorkspaceDirectoryHandle,
): Promise<WorkspaceJsonListing> {
  const files: WorkspaceJsonFileInfo[] = []
  const fySet = new Set<string>()

  // 1. Scan <workspace>/json/ and its <YYYY年度> subdirectories
  try {
    const jsonSubdir = await rootHandle.getDirectoryHandle('json', {
      create: false,
    })
    for await (const entry of jsonSubdir.values()) {
      if (entry.kind === 'directory' && FISCAL_YEAR_DIR_RE.test(entry.name)) {
        const fiscalYear = entry.name
        fySet.add(fiscalYear)
        for await (const subEntry of entry.values()) {
          if (subEntry.kind !== 'file') continue
          if (!subEntry.name.toLowerCase().endsWith('.json')) continue
          files.push({
            name: subEntry.name,
            fiscalYear,
            location: 'fiscal',
            relativePath: `json/${fiscalYear}/${subEntry.name}`,
            handle: subEntry,
            lastModified: await readFileLastModified(subEntry),
          })
        }
      } else if (
        entry.kind === 'file' &&
        entry.name.toLowerCase().endsWith('.json')
      ) {
        files.push({
          name: entry.name,
          fiscalYear: null,
          location: 'json-root',
          relativePath: `json/${entry.name}`,
          handle: entry,
          lastModified: await readFileLastModified(entry),
        })
      }
    }
  } catch {
    // json/ subfolder does not exist yet
  }

  // 2. Scan <workspace> root for backward-compatible legacy JSON files
  for await (const entry of rootHandle.values()) {
    if (entry.kind !== 'file') continue
    if (!entry.name.toLowerCase().endsWith('.json')) continue
    files.push({
      name: entry.name,
      fiscalYear: null,
      location: 'root',
      relativePath: entry.name,
      handle: entry,
      lastModified: await readFileLastModified(entry),
    })
  }

  const fiscalYears = Array.from(fySet).sort((a, b) => {
    const aNum = Number(a.match(FISCAL_YEAR_DIR_RE)?.[1] ?? 0)
    const bNum = Number(b.match(FISCAL_YEAR_DIR_RE)?.[1] ?? 0)
    return bNum - aNum // newest fiscal year first
  })

  return {
    fiscalYears,
    files: sortJsonFiles(files),
  }
}

export async function listWorkspaceExcelFiles(
  rootHandle: WorkspaceDirectoryHandle,
): Promise<WorkspaceExcelFileInfo[]> {
  const masterItems: WorkspaceExcelFileInfo[] = []
  const rootItems: WorkspaceExcelFileInfo[] = []

  const collectFromDir = async (
    dir: WorkspaceDirectoryHandle,
    location: 'master' | 'root',
    prefix: string,
    out: WorkspaceExcelFileInfo[],
  ) => {
    for await (const entry of dir.values()) {
      if (entry.kind !== 'file') continue
      const lower = entry.name.toLowerCase()
      if (entry.name.startsWith('~$')) continue
      if (!lower.endsWith('.xlsx') && !lower.endsWith('.xls')) continue
      out.push({
        name: entry.name,
        relativePath: `${prefix}${entry.name}`,
        location,
        handle: entry,
        lastModified: await readFileLastModified(entry),
      })
    }
  }

  // 1. Scan <workspace>/master/ first (preferred location)
  try {
    const masterDir = await rootHandle.getDirectoryHandle('master', {
      create: false,
    })
    await collectFromDir(masterDir, 'master', 'master/', masterItems)
  } catch {
    // master/ subfolder does not exist
  }

  // 2. Scan <workspace> root for backward compatibility
  await collectFromDir(rootHandle, 'root', '', rootItems)

  masterItems.sort((a, b) => b.lastModified - a.lastModified)
  rootItems.sort((a, b) => b.lastModified - a.lastModified)

  return [...masterItems, ...rootItems]
}

export async function readWorkspaceJsonFile(
  fileHandle: WorkspaceFileHandle,
): Promise<BulletinDocument> {
  const file = await fileHandle.getFile()
  const text = await file.text()
  return parseBulletinJson(text)
}

export async function writeWorkspaceJsonFile(
  rootHandle: WorkspaceDirectoryHandle,
  filename: string,
  doc: BulletinDocument,
): Promise<{ fiscalYear: string; relativePath: string }> {
  const perm = await queryWorkspacePermission(rootHandle, 'readwrite')
  if (perm !== 'granted') {
    const req = await requestWorkspacePermission(rootHandle, 'readwrite')
    if (req !== 'granted') {
      throw new Error('作業フォルダへの書き込み権限が許可されていません。')
    }
  }

  const fiscalYear = getJapaneseFiscalYearLabel(doc.date)
  const jsonDir = await rootHandle.getDirectoryHandle('json', { create: true })
  const fyDir = await jsonDir.getDirectoryHandle(fiscalYear, { create: true })

  let existingHandle: WorkspaceFileHandle | null = null
  try {
    existingHandle = await fyDir.getFileHandle(filename, { create: false })
  } catch {
    existingHandle = null
  }
  if (existingHandle) {
    const existingFile = await existingHandle.getFile()
    const existingText = await existingFile.text()
    assertSupportedJsonTextForOverwrite(existingText)
  }

  const fileHandle = await fyDir.getFileHandle(filename, { create: true })
  const writable = await fileHandle.createWritable()
  await writable.write(serializeBulletinJson(doc, true))
  await writable.close()

  return {
    fiscalYear,
    relativePath: `json/${fiscalYear}/${filename}`,
  }
}
