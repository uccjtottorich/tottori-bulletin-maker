import type { BulletinDocument } from '../types/bulletin'
import type { MasterDataCache } from './excelMasterData'
import {
  CURRENT_BULLETIN_SCHEMA_VERSION,
  ensureBulletinSchemaVersion,
  mergeWithPreset,
  normalizeBulletinDateForFilename,
} from './storage'

const LEGACY_DOC_KEY_RE = /^church-bulletin-maker:doc(?::|$)/
const LEGACY_MASTER_KEY_RE = /^church-bulletin-maker:master(?::|$)/
const PREFERRED_DOC_KEY = 'church-bulletin-maker:doc:v1.7'
const PREFERRED_MASTER_KEY = 'church-bulletin-maker:master:v1'

export interface LegacyDocSummary {
  key: string
  issueNumber?: number
  date?: string
  churchName?: string
  parsedDoc: BulletinDocument | null
}

export interface LegacyMasterSummary {
  key: string
  hasAnniversaries: boolean
  anniversaryCount: number
  anniversarySource?: string
  hasSchedule: boolean
  scheduleWeekCount: number
  scheduleSource?: string
  parsedMaster: MasterDataCache | null
}

export interface LegacyCacheSnapshot {
  docKeys: string[]
  masterKeys: string[]
  allKeys: string[]
  docSummary: LegacyDocSummary | null
  masterSummary: LegacyMasterSummary | null
  rawEntries: Record<string, string>
}

function downloadJsonBlob(payload: unknown, filename: string): void {
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

function pickPreferredKey(keys: string[], preferred: string): string {
  if (keys.includes(preferred)) return preferred
  const sorted = [...keys].sort()
  return sorted[sorted.length - 1]
}

/**
 * 旧バージョンの localStorage キーに残存する週報・マスターデータを読み取り専用で検出する。
 * 無断削除は一切行わない。
 */
export function detectLegacyLocalStorageData(): LegacyCacheSnapshot | null {
  if (typeof localStorage === 'undefined') return null

  const docKeys: string[] = []
  const masterKeys: string[] = []
  const rawEntries: Record<string, string> = {}

  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (!key) continue
      const isDoc = LEGACY_DOC_KEY_RE.test(key)
      const isMaster = LEGACY_MASTER_KEY_RE.test(key)
      if (!isDoc && !isMaster) continue

      const value = localStorage.getItem(key)
      if (value === null) continue

      rawEntries[key] = value
      if (isDoc) docKeys.push(key)
      if (isMaster) masterKeys.push(key)
    }
  } catch {
    return null
  }

  const allKeys = [...docKeys, ...masterKeys]
  if (allKeys.length === 0) return null

  let docSummary: LegacyDocSummary | null = null
  if (docKeys.length > 0) {
    const key = pickPreferredKey(docKeys, PREFERRED_DOC_KEY)
    try {
      const parsedRaw = JSON.parse(rawEntries[key]) as unknown
      if (parsedRaw && typeof parsedRaw === 'object' && !Array.isArray(parsedRaw)) {
        const parsedDoc = mergeWithPreset(parsedRaw)
        docSummary = {
          key,
          issueNumber: parsedDoc.issueNumber,
          date: parsedDoc.date,
          churchName: parsedDoc.churchHeader.churchName,
          parsedDoc,
        }
      } else {
        docSummary = { key, parsedDoc: null }
      }
    } catch {
      docSummary = { key, parsedDoc: null }
    }
  }

  let masterSummary: LegacyMasterSummary | null = null
  if (masterKeys.length > 0) {
    const key = pickPreferredKey(masterKeys, PREFERRED_MASTER_KEY)
    try {
      const parsedRaw = JSON.parse(rawEntries[key]) as Partial<MasterDataCache> | null
      if (parsedRaw && typeof parsedRaw === 'object' && !Array.isArray(parsedRaw)) {
        const anniversaries =
          parsedRaw.anniversaries &&
          typeof parsedRaw.anniversaries === 'object' &&
          Array.isArray(parsedRaw.anniversaries.records)
            ? parsedRaw.anniversaries
            : null
        const schedule =
          parsedRaw.schedule &&
          typeof parsedRaw.schedule === 'object' &&
          parsedRaw.schedule.weeks &&
          typeof parsedRaw.schedule.weeks === 'object'
            ? parsedRaw.schedule
            : null

        const parsedMaster: MasterDataCache = { anniversaries, schedule }
        masterSummary = {
          key,
          hasAnniversaries: Boolean(anniversaries),
          anniversaryCount: anniversaries?.records.length ?? 0,
          anniversarySource: anniversaries?.sourceFileName,
          hasSchedule: Boolean(schedule),
          scheduleWeekCount: schedule ? Object.keys(schedule.weeks).length : 0,
          scheduleSource: schedule?.sourceFileName,
          parsedMaster: anniversaries || schedule ? parsedMaster : null,
        }
      } else {
        masterSummary = {
          key,
          hasAnniversaries: false,
          anniversaryCount: 0,
          hasSchedule: false,
          scheduleWeekCount: 0,
          parsedMaster: null,
        }
      }
    } catch {
      masterSummary = {
        key,
        hasAnniversaries: false,
        anniversaryCount: 0,
        hasSchedule: false,
        scheduleWeekCount: 0,
        parsedMaster: null,
      }
    }
  }

  return {
    docKeys,
    masterKeys,
    allKeys,
    docSummary,
    masterSummary,
    rawEntries,
  }
}

export function exportLegacyBackupJson(snapshot: LegacyCacheSnapshot): string {
  const hasMeaningfulMaster = Boolean(
    snapshot.masterSummary?.hasAnniversaries ||
      snapshot.masterSummary?.hasSchedule,
  )

  if (
    snapshot.docSummary?.parsedDoc &&
    !hasMeaningfulMaster &&
    snapshot.allKeys.length === 1
  ) {
    const datePart =
      normalizeBulletinDateForFilename(snapshot.docSummary.parsedDoc.date) ??
      '無題'
    const filename = `主日週報_${datePart}_旧キャッシュバックアップ.json`
    downloadJsonBlob(
      ensureBulletinSchemaVersion(snapshot.docSummary.parsedDoc),
      filename,
    )
    return filename
  }

  const now = new Date()
  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  const filename = `鳥取教会週報_旧キャッシュバックアップ_${todayIso}.json`

  const payload = {
    schemaVersion: CURRENT_BULLETIN_SCHEMA_VERSION,
    format: 'tottori-bulletin-legacy-backup',
    version: 1,
    exportedAt: now.toISOString(),
    bulletin: snapshot.docSummary?.parsedDoc
      ? ensureBulletinSchemaVersion(snapshot.docSummary.parsedDoc)
      : null,
    masterData: snapshot.masterSummary?.parsedMaster ?? null,
    rawLegacyEntries: snapshot.rawEntries,
  }
  downloadJsonBlob(payload, filename)
  return filename
}

export function purgeLegacyLocalStorageData(
  snapshot: LegacyCacheSnapshot,
): number {
  if (typeof localStorage === 'undefined') return 0
  let removed = 0
  for (const key of snapshot.allKeys) {
    try {
      if (localStorage.getItem(key) !== null) {
        localStorage.removeItem(key)
        removed += 1
      }
    } catch {
      // Ignore storage removal errors
    }
  }
  return removed
}
