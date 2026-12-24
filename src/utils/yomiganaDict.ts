import type { OfferingData } from '../types/bulletin'
import { tokenizeOfferingEntries } from './textSanitize'

export const YOMIGANA_DICT_STORAGE_KEY = 'bulletin_yomigana_dict'

export type YomiganaDict = Record<string, string>

export type StandardOfferingNameKey =
  | 'birth'
  | 'baptism'
  | 'marriage'
  | 'memorial'
  | 'thanksgiving'
  | 'designated'

export const STANDARD_OFFERING_NAME_KEYS: readonly StandardOfferingNameKey[] = [
  'birth',
  'baptism',
  'marriage',
  'memorial',
  'thanksgiving',
  'designated',
] as const

export type OfferingSortTarget =
  | { kind: 'all' }
  | { kind: 'standard'; key: StandardOfferingNameKey }
  | { kind: 'special'; id: string }

export interface UnregisteredOfferingName {
  key: string
  displayName: string
}

export function normalizeNameLookupKey(name: string): string {
  return name.replace(/[\s\u3000]+/g, '')
}

export function katakanaToHiragana(text: string): string {
  return text
    .normalize('NFKC')
    .replace(/[\u30A1-\u30F6]/g, (ch) =>
      String.fromCharCode(ch.charCodeAt(0) - 0x60),
    )
}

export function normalizeYomiganaReading(reading: string): string {
  return katakanaToHiragana(reading).replace(/[\s\u3000・･]+/g, '')
}

export function containsKanji(text: string): boolean {
  return /[\u4E00-\u9FFF\u3400-\u4DBF\uF900-\uFAFF々]/u.test(text)
}

export function isKanaOnlyName(name: string): boolean {
  const cleaned = katakanaToHiragana(name).replace(/[\s\u3000・･ーｰ]+/g, '')
  if (!cleaned) return false
  return /^[\u3041-\u3096\u3099-\u309C]+$/u.test(cleaned)
}

export function isAnonymousName(name: string): boolean {
  return normalizeNameLookupKey(name) === '無記名'
}

/**
 * 括弧（全角「（...）」または半角「(...)」）以降を完全に除外し、代表名部分だけを返す。
 */
export function extractRepresentativeName(token: string): string {
  return token.replace(/[（(][\s\S]*$/, '').trim()
}

/**
 * 連名（例: 「姓 名・家族名」）の場合は先頭の代表名を抽出し、連続空白を1つに整える。
 */
export function getRegistrationName(repName: string): string {
  const primary = repName.split(/[・･]/)[0] ?? ''
  return primary.replace(/[\s\u3000]+/g, ' ').trim()
}

export function lookupYomigana(
  dict: YomiganaDict,
  repName: string,
): string | null {
  const fullKey = normalizeNameLookupKey(repName)
  if (!fullKey) return null

  const regKey = normalizeNameLookupKey(getRegistrationName(repName))

  let primaryMatch: string | null = null
  for (const [entryName, entryReading] of Object.entries(dict)) {
    if (typeof entryReading !== 'string') continue
    const normalizedReading = normalizeYomiganaReading(entryReading)
    if (!normalizedReading) continue
    const entryKey = normalizeNameLookupKey(entryName)
    if (entryKey === fullKey) {
      return normalizedReading
    }
    if (primaryMatch === null && regKey && entryKey === regKey) {
      primaryMatch = normalizedReading
    }
  }
  return primaryMatch
}

function extractRawDictObject(raw: unknown): Record<string, unknown> | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const rec = raw as Record<string, unknown>
  for (const wrapperKey of ['yomiganaDict', 'dict', 'entries'] as const) {
    const inner = rec[wrapperKey]
    if (inner && typeof inner === 'object' && !Array.isArray(inner)) {
      return inner as Record<string, unknown>
    }
  }
  return rec
}

export function sanitizeYomiganaDict(raw: unknown): YomiganaDict {
  const obj = extractRawDictObject(raw)
  if (!obj) return {}

  const byKey = new Map<string, { name: string; reading: string }>()
  for (const [rawName, rawReading] of Object.entries(obj)) {
    if (typeof rawReading !== 'string') continue
    const displayName = rawName.trim()
    const lookupKey = normalizeNameLookupKey(displayName)
    const reading = normalizeYomiganaReading(rawReading)
    if (!lookupKey || !reading) continue
    byKey.set(lookupKey, { name: displayName, reading })
  }

  const result: YomiganaDict = {}
  for (const { name, reading } of byKey.values()) {
    result[name] = reading
  }
  return result
}

export function loadYomiganaDict(): YomiganaDict {
  if (typeof localStorage === 'undefined') return {}
  try {
    const raw = localStorage.getItem(YOMIGANA_DICT_STORAGE_KEY)
    if (!raw) return {}
    return sanitizeYomiganaDict(JSON.parse(raw))
  } catch {
    return {}
  }
}

export function saveYomiganaDict(dict: YomiganaDict): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(
      YOMIGANA_DICT_STORAGE_KEY,
      JSON.stringify(sanitizeYomiganaDict(dict)),
    )
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function mergeYomiganaDict(
  base: YomiganaDict,
  incoming: YomiganaDict,
): YomiganaDict {
  const byKey = new Map<string, { name: string; reading: string }>()

  for (const [rawName, rawReading] of Object.entries(base)) {
    const name = rawName.trim()
    const key = normalizeNameLookupKey(name)
    const reading = normalizeYomiganaReading(rawReading)
    if (key && reading) byKey.set(key, { name, reading })
  }

  for (const [rawName, rawReading] of Object.entries(incoming)) {
    const name = rawName.trim()
    const key = normalizeNameLookupKey(name)
    const reading = normalizeYomiganaReading(rawReading)
    if (key && reading) byKey.set(key, { name, reading })
  }

  const result: YomiganaDict = {}
  for (const { name, reading } of byKey.values()) {
    result[name] = reading
  }
  return result
}

export function upsertYomiganaEntry(
  dict: YomiganaDict,
  name: string,
  reading: string,
  prevNameKey?: string,
): YomiganaDict {
  const trimmedName = name.trim()
  const lookupKey = normalizeNameLookupKey(trimmedName)
  const normalizedReading = normalizeYomiganaReading(reading)
  if (!lookupKey || !normalizedReading) return dict

  const byKey = new Map<string, { name: string; reading: string }>()
  const prevKeyNorm = prevNameKey ? normalizeNameLookupKey(prevNameKey) : null
  for (const [rawName, rawReading] of Object.entries(dict)) {
    const k = normalizeNameLookupKey(rawName)
    if (!k) continue
    if (prevKeyNorm && k === prevKeyNorm) continue
    const r = normalizeYomiganaReading(rawReading)
    if (r) byKey.set(k, { name: rawName.trim(), reading: r })
  }

  byKey.set(lookupKey, { name: trimmedName, reading: normalizedReading })

  const result: YomiganaDict = {}
  for (const entry of byKey.values()) {
    result[entry.name] = entry.reading
  }
  return result
}

export function deleteYomiganaEntry(
  dict: YomiganaDict,
  nameKey: string,
): YomiganaDict {
  const targetNorm = normalizeNameLookupKey(nameKey)
  const result: YomiganaDict = {}
  for (const [rawName, rawReading] of Object.entries(dict)) {
    if (normalizeNameLookupKey(rawName) === targetNorm) continue
    result[rawName] = rawReading
  }
  return result
}

export function sortYomiganaDictEntries(
  dict: YomiganaDict,
): Array<[string, string]> {
  return Object.entries(dict).sort((a, b) => {
    const cmp = a[1].localeCompare(b[1], 'ja')
    if (cmp !== 0) return cmp
    return a[0].localeCompare(b[0], 'ja')
  })
}

export function parseYomiganaDictJson(text: string): YomiganaDict {
  const parsed = JSON.parse(text) as unknown
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('ふりがな辞書JSONの形式が正しくありません。')
  }
  return sanitizeYomiganaDict(parsed)
}

export function exportYomiganaDictJson(dict: YomiganaDict): string {
  const sortedEntries = sortYomiganaDictEntries(sanitizeYomiganaDict(dict))
  const ordered: YomiganaDict = {}
  for (const [name, reading] of sortedEntries) {
    ordered[name] = reading
  }

  const now = new Date()
  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  const filename = `ふりがな辞書_${todayIso}.json`

  const blob = new Blob([JSON.stringify(ordered, null, 2)], {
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
  return filename
}

export function tokenizeOfferingFieldText(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .flatMap((line) => tokenizeOfferingEntries(line.replace(/\t+/g, '\u3000')))
}

export function findUnregisteredOfferingNames(
  texts: readonly string[],
  dict: YomiganaDict,
): UnregisteredOfferingName[] {
  const seen = new Set<string>()
  const missing: UnregisteredOfferingName[] = []

  for (const text of texts) {
    for (const token of tokenizeOfferingFieldText(text)) {
      const repName = extractRepresentativeName(token)
      if (!repName) continue
      if (isAnonymousName(repName)) continue
      if (isKanaOnlyName(repName)) continue
      if (!containsKanji(repName)) continue
      if (lookupYomigana(dict, repName) !== null) continue

      const displayName = getRegistrationName(repName)
      const key = normalizeNameLookupKey(displayName)
      if (!key || seen.has(key)) continue
      seen.add(key)
      missing.push({ key, displayName })
    }
  }

  return missing
}

export function sortOfferingFieldText(raw: string, dict: YomiganaDict): string {
  const tokens = tokenizeOfferingFieldText(raw)
  if (tokens.length <= 1) return raw

  const decorated = tokens.map((token, index) => {
    const repName = extractRepresentativeName(token)
    if (!repName) {
      return { token, index, bucket: 1, sortKey: '' }
    }
    if (isAnonymousName(repName)) {
      return { token, index, bucket: 2, sortKey: '' }
    }
    const dictReading = lookupYomigana(dict, repName)
    if (dictReading) {
      return { token, index, bucket: 0, sortKey: dictReading }
    }
    if (isKanaOnlyName(repName)) {
      return {
        token,
        index,
        bucket: 0,
        sortKey: normalizeYomiganaReading(repName),
      }
    }
    if (!containsKanji(repName)) {
      return { token, index, bucket: 0, sortKey: repName.toLowerCase() }
    }
    // 未登録の漢字名（スキップ時など）は読み確定の後ろ・無記名の前に配置
    return { token, index, bucket: 1, sortKey: '' }
  })

  decorated.sort((a, b) => {
    if (a.bucket !== b.bucket) return a.bucket - b.bucket
    if (a.bucket === 0) {
      const cmp = a.sortKey.localeCompare(b.sortKey, 'ja')
      if (cmp !== 0) return cmp
    }
    return a.index - b.index
  })

  if (decorated.every((item, idx) => item.index === idx)) {
    return raw
  }

  return decorated.map((item) => item.token).join('\u3000')
}

export function getOfferingTextsForTarget(
  offerings: OfferingData,
  target: OfferingSortTarget,
): string[] {
  if (target.kind === 'standard') {
    return [offerings[target.key]]
  }
  if (target.kind === 'special') {
    const sp = (offerings.specialOfferings ?? []).find(
      (item) => item.id === target.id,
    )
    return sp ? [sp.names] : []
  }
  return [
    ...STANDARD_OFFERING_NAME_KEYS.map((key) => offerings[key]),
    ...(offerings.specialOfferings ?? []).map((sp) => sp.names),
  ]
}

export function sortOfferingsData(
  offerings: OfferingData,
  dict: YomiganaDict,
  target: OfferingSortTarget,
): { next: OfferingData; changed: boolean } {
  let changed = false
  const next: OfferingData = {
    ...offerings,
    specialOfferings: (offerings.specialOfferings ?? []).map((sp) => ({
      ...sp,
    })),
  }

  const applyStandard = (key: StandardOfferingNameKey) => {
    const sorted = sortOfferingFieldText(next[key], dict)
    if (sorted !== next[key]) {
      next[key] = sorted
      changed = true
    }
  }

  const applySpecial = (id: string) => {
    next.specialOfferings = next.specialOfferings.map((sp) => {
      if (sp.id !== id) return sp
      const sorted = sortOfferingFieldText(sp.names, dict)
      if (sorted !== sp.names) {
        changed = true
        return { ...sp, names: sorted }
      }
      return sp
    })
  }

  if (target.kind === 'standard') {
    applyStandard(target.key)
  } else if (target.kind === 'special') {
    applySpecial(target.id)
  } else {
    for (const key of STANDARD_OFFERING_NAME_KEYS) {
      applyStandard(key)
    }
    for (const sp of next.specialOfferings) {
      applySpecial(sp.id)
    }
  }

  return { next, changed }
}
