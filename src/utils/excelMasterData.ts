import * as XLSX from 'xlsx'
import type {
  AnniversaryEntry,
  BulletinDocument,
  MeetingItem,
} from '../types/bulletin'
import {
  addDaysIso,
  formatMonthDay,
  formatMonthDayWithWeekday,
} from './carryOver'
import { formatMeetingTime } from './textSanitize'
import { applySpecialFlagsToOrderItems } from './worshipOrder'

export interface AnniversaryMasterRecord {
  category: 'birth' | 'baptism' | 'memorial'
  month: number
  day: number
  names: string[]
}

export interface AnniversaryMasterData {
  sourceFileName: string
  loadedAt: string
  records: AnniversaryMasterRecord[]
}

export interface ScheduleWeekRecord {
  sundayIso: string
  sheetYear: number
  sheetMonth: number
  preacher: string
  presider: string
  organist: string
  duties: string
  csNote: string
  specials: {
    birthdayBlessing: boolean
    communion: boolean
    communionServers: string
    elderBlessing: boolean
    childBlessing: boolean
    bereavedIntro: boolean
    anthem: boolean
  }
  meetings: MeetingItem[]
}

export interface ScheduleMasterData {
  sourceFileName: string
  loadedAt: string
  weeks: Record<string, ScheduleWeekRecord>
}

export interface MasterDataCache {
  anniversaries: AnniversaryMasterData | null
  schedule: ScheduleMasterData | null
}

export function createEmptyMasterData(): MasterDataCache {
  return { anniversaries: null, schedule: null }
}

function toHalfwidthDigits(str: string): string {
  return str.replace(/[０-９]/g, (c) =>
    String.fromCharCode(c.charCodeAt(0) - 0xfee0),
  )
}

function normalizeCellText(val: unknown): string {
  if (val == null) return ''
  return String(val)
    .replace(/\r\n?/g, '\n')
    .replace(/\u00A0/g, ' ')
    .replace(/_x000D_/gi, '')
    .trim()
}

function normalizePersonHonorific(raw: string): string {
  return raw
    .trim()
    .replace(/(牧師){2,}/g, '牧師')
    .replace(/\s+/g, ' ')
}

function toIsoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

function parseIsoParts(iso: string): { year: number; month: number; day: number } | null {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!m) return null
  return {
    year: Number(m[1]),
    month: Number(m[2]),
    day: Number(m[3]),
  }
}

/**
 * 教会員記念日 Excel（シート: 誕生 / 受洗 / 就眠）を解析する。
 */
export function parseAnniversaryWorkbook(
  buf: ArrayBuffer,
  sourceFileName: string,
): AnniversaryMasterData {
  const wb = XLSX.read(buf, { type: 'array' })
  const sheetMap: Array<{
    name: string
    category: 'birth' | 'baptism' | 'memorial'
  }> = [
    { name: '誕生', category: 'birth' },
    { name: '受洗', category: 'baptism' },
    { name: '就眠', category: 'memorial' },
  ]

  const records: AnniversaryMasterRecord[] = []
  let matchedSheets = 0

  for (const { name, category } of sheetMap) {
    const ws = wb.Sheets[name]
    if (!ws) continue
    matchedSheets += 1

    const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, {
      header: 1,
      defval: '',
    })

    for (let r = 0; r < rows.length; r++) {
      const row = rows[r]
      if (!row || row.length < 3) continue
      const mStr = toHalfwidthDigits(normalizeCellText(row[0]))
      const dStr = toHalfwidthDigits(normalizeCellText(row[1]))
      const mMatch = mStr.match(/(\d{1,2})/)
      const dMatch = dStr.match(/(\d{1,2})/)
      if (!mMatch || !dMatch) continue

      const month = Number(mMatch[1])
      const day = Number(dMatch[1])
      if (month < 1 || month > 12 || day < 1 || day > 31) continue

      const names: string[] = []
      for (let c = 2; c < row.length; c++) {
        const person = normalizeCellText(row[c])
        if (person) names.push(person)
      }
      if (names.length > 0) {
        records.push({ category, month, day, names })
      }
    }
  }

  if (matchedSheets === 0) {
    throw new Error(
      '記念日データシート（「誕生」「受洗」「就眠」）が見つかりません。',
    )
  }

  return {
    sourceFileName,
    loadedAt: new Date().toISOString(),
    records,
  }
}

/**
 * 指定の主日（日曜日）〜土曜日までの7日間に該当する記念日を抽出する。
 */
export function extractWeeklyAnniversaries(
  master: AnniversaryMasterData,
  sundayIso: string,
): {
  birth: AnniversaryEntry[]
  baptism: AnniversaryEntry[]
  memorial: AnniversaryEntry[]
} {
  const birth: AnniversaryEntry[] = []
  const baptism: AnniversaryEntry[] = []
  const memorial: AnniversaryEntry[] = []
  const ts = Date.now()

  for (let offset = 0; offset < 7; offset++) {
    const iso = addDaysIso(sundayIso, offset)
    const parts = parseIsoParts(iso)
    if (!parts) continue

    const dayRecords = master.records.filter(
      (r) => r.month === parts.month && r.day === parts.day,
    )
    for (const rec of dayRecords) {
      const entry: AnniversaryEntry = {
        id: `ann-xl-${rec.category}-${parts.month}-${parts.day}-${ts}-${offset}`,
        day: `${parts.day}日`,
        names: rec.names.join('　'),
      }
      if (rec.category === 'birth') birth.push(entry)
      else if (rec.category === 'baptism') baptism.push(entry)
      else memorial.push(entry)
    }
  }

  return { birth, baptism, memorial }
}

const SHEET_NAME_MONTH_YEAR_RE = /(\d{1,2})\s*月.*?(\d{4})\s*年/
const SHEET_NAME_YEAR_MONTH_RE = /(\d{4})\s*年.*?(\d{1,2})\s*月/

function parseSheetYearMonth(
  sheetName: string,
): { year: number; month: number } | null {
  const normalized = toHalfwidthDigits(sheetName)
  const my = normalized.match(SHEET_NAME_MONTH_YEAR_RE)
  if (my) {
    const month = Number(my[1])
    const year = Number(my[2])
    if (month >= 1 && month <= 12) return { year, month }
  }
  const ym = normalized.match(SHEET_NAME_YEAR_MONTH_RE)
  if (ym) {
    const year = Number(ym[1])
    const month = Number(ym[2])
    if (month >= 1 && month <= 12) return { year, month }
  }
  return null
}

function normalizeBracketLabel(val: unknown): string {
  return toHalfwidthDigits(normalizeCellText(val))
    .replace(/[Ａ-Ｚａ-ｚ]/g, (c) =>
      String.fromCharCode(c.charCodeAt(0) - 0xfee0),
    )
    .replace(/[\s\u3000]+/g, '')
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false
  const dt = new Date(Date.UTC(year, month - 1, day))
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  )
}

function isCalendarSunday(year: number, month: number, day: number): boolean {
  if (!isValidCalendarDate(year, month, day)) return false
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay() === 0
}

function shiftYearMonth(
  year: number,
  month: number,
  delta: number,
): { year: number; month: number } {
  const total = year * 12 + (month - 1) + delta
  return {
    year: Math.floor(total / 12),
    month: (total % 12) + 1,
  }
}

function normalizeTimeToken(raw: string): string {
  let s = formatMeetingTime(raw).replace(/[\s\u3000]+/g, '')
  // 開始時刻のみの「13：30～」は末尾「～」を整理
  if (/^\d{1,2}：\d{2}～$/.test(s)) {
    s = s.slice(0, -1)
  }
  return s
}

function isTimeLine(line: string): boolean {
  const s = toHalfwidthDigits(line).replace(/：/g, ':').trim()
  return (
    /^\d{1,2}:\d{2}\s*[〜～~-]?\s*(\d{1,2}:\d{2})?$/.test(s) ||
    /^午前\d{1,2}時(\d{1,2}分)?$/.test(s) ||
    /^午後\d{1,2}時(\d{1,2}分)?$/.test(s) ||
    s === '礼拝後'
  )
}

function buildLegendAbbreviations(headerRows: unknown[][]): Map<string, string> {
  const legendEntries: string[] = []
  for (let r = 0; r < Math.min(5, headerRows.length); r++) {
    const row = headerRows[r] ?? []
    for (const cell of row) {
      const txt = normalizeCellText(cell)
      if (!txt) continue
      for (const m of txt.matchAll(/【([^【】]+)】/g)) {
        const inner = m[1].trim()
        if (inner.length >= 2) {
          legendEntries.push(inner)
        }
      }
    }
  }

  // Only map 1-char abbreviations like （ミ） when they uniquely prefix a 【...】 legend item on the sheet
  const abbrevMap = new Map<string, string>()
  for (const full of legendEntries) {
    const firstChar = Array.from(full)[0]
    if (!firstChar) continue
    const matches = legendEntries.filter((x) => x.startsWith(firstChar))
    if (matches.length === 1) {
      abbrevMap.set(firstChar, full)
    }
  }
  return abbrevMap
}

function expandLegendAbbrev(
  text: string,
  abbrevMap: Map<string, string>,
): string {
  if (abbrevMap.size === 0) return text
  return text.replace(/[（(]([^（）()]{1,2})[）)]/g, (whole, inner: string) => {
    const expanded = abbrevMap.get(inner.trim())
    return expanded ? `（${expanded}）` : whole
  })
}

function mergeReceptionAndPrayer(receptionRaw: string, prayerRaw: string): string {
  const reception = normalizeCellText(receptionRaw).replace(/\n+/g, '　')
  const prayer = normalizeCellText(prayerRaw).replace(/\s+/g, ' ').trim()
  if (!prayer) return reception
  if (!reception) return `◇${prayer}`

  // Match even if one side uses halfwidth/fullwidth spaces inside a name
  const prayerCompact = prayer.replace(/[\s\u3000]+/g, '')
  const tokens = reception.split(/(?:\u3000{2,}| {2,}|\u3000(?=\S{2,}))/)
  // Fallback simple scan over characters to insert ◇ directly before the matching name
  let compactIdx = 0
  const mapPositions: number[] = []
  let stripped = ''
  for (let i = 0; i < reception.length; i++) {
    if (!/[\s\u3000]/.test(reception[i])) {
      mapPositions[compactIdx] = i
      stripped += reception[i]
      compactIdx += 1
    }
  }
  const hitIdx = stripped.indexOf(prayerCompact)
  if (hitIdx !== -1) {
    const origPos = mapPositions[hitIdx]
    const before = origPos > 0 ? reception[origPos - 1] : ''
    if (before === '◇') return reception
    return `${reception.slice(0, origPos)}◇${reception.slice(origPos)}`
  }
  void tokens
  return `${reception}　◇${prayer}`
}

function parseCellDateToken(
  rawCell: unknown,
  sheetYear: number,
  sheetMonth: number,
): string | null {
  if (typeof rawCell === 'number' && Number.isFinite(rawCell) && rawCell > 20000) {
    const parsed = XLSX.SSF.parse_date_code(rawCell)
    if (parsed && isValidCalendarDate(parsed.y, parsed.m, parsed.d)) {
      return toIsoDate(parsed.y, parsed.m, parsed.d)
    }
    return null
  }

  const txt = toHalfwidthDigits(normalizeCellText(rawCell))
  if (!txt) return null

  const ymd = txt.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/)
  if (ymd) {
    const y = Number(ymd[1])
    const m = Number(ymd[2])
    const d = Number(ymd[3])
    if (isValidCalendarDate(y, m, d)) {
      return toIsoDate(y, m, d)
    }
    return null
  }

  const md =
    txt.match(/^(\d{1,2})\s*月\s*(\d{1,2})\s*日?/) ??
    txt.match(/^(\d{1,2})\/(\d{1,2})(?!\d)/)
  if (md) {
    const m = Number(md[1])
    const d = Number(md[2])
    let y = sheetYear
    if (sheetMonth === 1 && m === 12) y -= 1
    else if (sheetMonth === 12 && m === 1) y += 1
    if (isValidCalendarDate(y, m, d)) {
      return toIsoDate(y, m, d)
    }
    return null
  }

  const dayOnly = txt.match(/^(\d{1,2})\s*日?$/)
  if (dayOnly) {
    const d = Number(dayOnly[1])
    if (d < 1 || d > 31) return null
    if (isCalendarSunday(sheetYear, sheetMonth, d)) {
      return toIsoDate(sheetYear, sheetMonth, d)
    }
    if (d >= 22) {
      const prev = shiftYearMonth(sheetYear, sheetMonth, -1)
      if (isCalendarSunday(prev.year, prev.month, d)) {
        return toIsoDate(prev.year, prev.month, d)
      }
    } else if (d <= 7) {
      const next = shiftYearMonth(sheetYear, sheetMonth, 1)
      if (isCalendarSunday(next.year, next.month, d)) {
        return toIsoDate(next.year, next.month, d)
      }
    }
    if (isValidCalendarDate(sheetYear, sheetMonth, d)) {
      return toIsoDate(sheetYear, sheetMonth, d)
    }
  }
  return null
}

function parseWeekdayCellEvents(
  rawText: string,
  dateText: string,
  abbrevMap: Map<string, string>,
  idPrefix: string,
): MeetingItem[] {
  const lines = rawText
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('＊'))

  if (lines.length === 0) return []

  const parsed: Array<{ title: string; time: string }> = []
  for (let i = 0; i < lines.length; i++) {
    const cur = expandLegendAbbrev(lines[i], abbrevMap)
    if (isTimeLine(cur)) {
      if (parsed.length > 0 && !parsed[parsed.length - 1].time) {
        parsed[parsed.length - 1].time = normalizeTimeToken(cur)
      }
      continue
    }

    // Inline "集会名 14:00〜" or "集会名 午前11時"
    const inlineTime = cur.match(
      /^(.+?)\s+((?:\d{1,2}[:：]\d{2}[〜～~-]?.*)|(?:(?:午前|午後)\d{1,2}時.*))$/,
    )
    if (inlineTime) {
      parsed.push({
        title: inlineTime[1].trim(),
        time: normalizeTimeToken(inlineTime[2]),
      })
      continue
    }

    // Check if this is a sub-detail like 「説教：〇〇」「奏楽：〇〇」 belonging to previous event
    if (/^(説教|司式|奏楽|場所|講師)[:：]/.test(cur) && parsed.length > 0) {
      parsed[parsed.length - 1].title = `${parsed[parsed.length - 1].title}（${cur}）`
      continue
    }

    parsed.push({ title: cur, time: '' })
  }

  return parsed.map((ev, idx) => ({
    id: `${idPrefix}-${idx}`,
    dateText,
    sameAsAbove: idx > 0,
    title: ev.title,
    time: ev.time,
  }))
}

/**
 * 年度月予定表 Excel（シート名: `/(\d+)月.*?(\d{4})年/`）を解析する。
 * 月跨ぎで同じ日曜日が2シートに載る場合は、対象日曜日が属する月のシートを優先する。
 */
export function parseMonthlyScheduleWorkbook(
  buf: ArrayBuffer,
  sourceFileName: string,
): ScheduleMasterData {
  const wb = XLSX.read(buf, { type: 'array' })
  const weeks: Record<string, ScheduleWeekRecord> = {}

  for (const sheetName of wb.SheetNames) {
    const ym = parseSheetYearMonth(sheetName)
    if (!ym) continue

    const sheetMonth = ym.month
    const sheetYear = ym.year
    const ws = wb.Sheets[sheetName]
    if (!ws) continue

    const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, {
      header: 1,
      defval: '',
    })

    // Find weekday header row containing 日 and 月..土
    const headerRowIdx = rows.findIndex(
      (r) =>
        r.some((c) => normalizeCellText(c) === '日') &&
        r.some((c) => normalizeCellText(c) === '月') &&
        r.some((c) => normalizeCellText(c) === '土'),
    )
    if (headerRowIdx === -1) continue

    const headerRow = rows[headerRowIdx]
    const colSun = headerRow.findIndex((c) => normalizeCellText(c) === '日')
    const weekdayNames = ['月', '火', '水', '木', '金', '土'] as const
    const weekdayCols = weekdayNames.map((w) =>
      headerRow.findIndex((c) => normalizeCellText(c) === w),
    )
    if (colSun === -1 || weekdayCols.some((c) => c === -1)) continue

    // Verify canonical 3-column Sunday block via presence of 【主日礼拝】 at colSun
    const hasCanonicalLabel = rows.some(
      (r) => normalizeBracketLabel(r[colSun]) === '【主日礼拝】',
    )
    if (!hasCanonicalLabel) continue

    const abbrevMap = buildLegendAbbreviations(rows.slice(0, headerRowIdx + 3))

    for (let r = headerRowIdx + 1; r < rows.length; r++) {
      const row = rows[r]
      if (!row) continue
      const sundayIso = parseCellDateToken(row[colSun], sheetYear, sheetMonth)
      if (!sundayIso) continue

      const sunParts = parseIsoParts(sundayIso)
      if (!sunParts) continue

      // Verify this really starts a week block (expect 【CS礼拝】 / 【主日礼拝】 in the next few rows)
      let csRow = -1
      let mainRow = -1
      let receptionRow = -1
      let prayerRow = -1
      const scanLimit = Math.min(rows.length, r + 8)
      for (let sr = r + 1; sr < scanLimit; sr++) {
        const label = normalizeBracketLabel(rows[sr]?.[colSun])
        if (sr > r + 1 && parseCellDateToken(rows[sr]?.[colSun], sheetYear, sheetMonth)) {
          break
        }
        if (label === '【CS礼拝】') csRow = sr
        else if (label === '【主日礼拝】') mainRow = sr
        else if (label === '【受付】') receptionRow = sr
        else if (label === '【献金祈祷】') prayerRow = sr
      }
      if (mainRow === -1) continue

      // Month-boundary conflict rule: prefer the sheet matching the Sunday's actual month & year
      const isPreferred =
        sunParts.year === sheetYear && sunParts.month === sheetMonth
      if (weeks[sundayIso] && !isPreferred) {
        continue
      }

      // 1. 【主日礼拝】 -> 説教 / 司式 / 奏楽
      const mainCell1 = normalizeCellText(rows[mainRow]?.[colSun + 1])
      const mainCell2 =
        normalizeBracketLabel(rows[mainRow + 1]?.[colSun]) === ''
          ? normalizeCellText(rows[mainRow + 1]?.[colSun + 1])
          : ''
      const mainCombined = `${mainCell1}\n${mainCell2}`
      const preacherMatch = mainCombined.match(/説教[:：]\s*([^\n\u3000]+)/)
      // Allow single-space inside person name (e.g. 〇〇 △△牧師)
      const preacherLineMatch = mainCombined.match(/説教[:：]\s*([^\n]+)/)
      const preacherRaw = preacherLineMatch
        ? preacherLineMatch[1].split(/(?:　{2,}|[\s\u3000]+(?:司式|奏楽)[:：])/)[0]
        : (preacherMatch?.[1] ?? '')
      const presiderMatch = mainCombined.match(
        /司式[:：]\s*(.+?)(?=(?:[\s\u3000]+奏楽[:：])|$|\n)/,
      )
      const organistMatch = mainCombined.match(/奏楽[:：]\s*([^\n]+)/)

      const preacher = normalizePersonHonorific(preacherRaw)
      const presider = normalizePersonHonorific(presiderMatch?.[1] ?? '')
      const organist = normalizePersonHonorific(organistMatch?.[1] ?? '')

      // 2. 【受付】 & 【献金祈祷】 -> 当番（◇付与）
      const receptionText =
        receptionRow !== -1 ? normalizeCellText(rows[receptionRow]?.[colSun + 1]) : ''
      const prayerText =
        prayerRow !== -1 ? normalizeCellText(rows[prayerRow]?.[colSun + 1]) : ''
      const duties = mergeReceptionAndPrayer(receptionText, prayerText)

      // 3. 【CS礼拝】 -> お話 / 合同礼拝・特別注記
      const csCell =
        csRow !== -1 ? normalizeCellText(rows[csRow]?.[colSun + 1]) : ''
      let csNote = ''
      const talkMatch = csCell.match(/お話[:：]\s*([^\n]+)/)
      if (talkMatch) {
        csNote = `お話：${normalizePersonHonorific(talkMatch[1])}`
      } else if (csCell && !/司会[:：]/.test(csCell)) {
        csNote = csCell.split('\n')[0].trim()
      }

      // 4. Sunday Events Cell (colSun + 2 at csRow or r+1)
      const sunEventsRow = csRow !== -1 ? csRow : r + 1
      const sunEventsRaw = normalizeCellText(rows[sunEventsRow]?.[colSun + 2])
      const sunEventLines = sunEventsRaw
        .split('\n')
        .map((l) => expandLegendAbbrev(l.trim(), abbrevMap))
        .filter((l) => l.length > 0 && !l.startsWith('＊'))

      const specials = {
        birthdayBlessing: sunEventLines.some((l) => l.includes('誕生者祝福')),
        communion: sunEventLines.some((l) => l.includes('聖餐式')),
        communionServers: '',
        elderBlessing: sunEventLines.some((l) => l.includes('敬老祝福')),
        childBlessing: sunEventLines.some(
          (l) => l.includes('子ども祝福') || l.includes('子どもの日'),
        ),
        bereavedIntro: sunEventLines.some(
          (l) => l.includes('遺族紹介') || l.includes('召天者記念'),
        ),
        anthem: sunEventLines.some(
          (l) => l.includes('讃美奉唱') || l.includes('聖歌隊奉唱'),
        ),
      }

      const filteredSunLines: string[] = []
      let expectingServers = false
      for (const line of sunEventLines) {
        if (line.includes('聖餐式')) {
          expectingServers = true
          filteredSunLines.push(line)
          continue
        }
        if (expectingServers) {
          expectingServers = false
          const cleanServer = line
            .replace(/^配餐(?:[・準備片付]*[:：])?/, '')
            .trim()
          if (line.startsWith('配餐') || /[・、]/.test(line)) {
            specials.communionServers = cleanServer
            continue
          }
        }
        filteredSunLines.push(line)
      }

      // Build Sunday MeetingItem[] + Mon..Sat MeetingItem[]
      const sunDateLabel = formatMonthDayWithWeekday(sundayIso)
      const meetings: MeetingItem[] = []
      const weekId = `xl-${sundayIso}`

      // Top Sunday banner if special Sunday labels exist (e.g. 誕生者祝福・社会事業記念日 / クリスマス・聖餐式)
      const bannerTokens: string[] = []
      const extraSunLines: string[] = []
      for (const line of filteredSunLines) {
        if (
          /^(誕生者祝福|社会事業記念日|聖餐式|クリスマス|イースター|ペンテコステ|敬老祝福祈祷|敬老祝福|子ども祝福)$/.test(
            line,
          )
        ) {
          bannerTokens.push(line)
        } else {
          extraSunLines.push(line)
        }
      }

      if (bannerTokens.length > 0) {
        meetings.push({
          id: `${weekId}-sun-banner`,
          dateText: sunDateLabel,
          sameAsAbove: false,
          title: bannerTokens.join('・'),
          time: '',
        })
      }

      meetings.push({
        id: `${weekId}-sun-cs`,
        dateText: sunDateLabel,
        sameAsAbove: meetings.length > 0,
        title: csNote ? `CS礼拝（${csNote}）` : 'CS礼拝',
        time: formatMeetingTime('9:00'),
      })
      meetings.push({
        id: `${weekId}-sun-bc`,
        dateText: sunDateLabel,
        sameAsAbove: true,
        title: 'バイブルクラス',
        time: formatMeetingTime('9:30'),
      })
      meetings.push({
        id: `${weekId}-sun-choir`,
        dateText: sunDateLabel,
        sameAsAbove: true,
        title: '聖歌隊練習',
        time: '礼拝後',
      })

      extraSunLines.forEach((line, idx) => {
        meetings.push({
          id: `${weekId}-sun-ev-${idx}`,
          dateText: sunDateLabel,
          sameAsAbove: true,
          title: line,
          time: '〃',
        })
      })

      // Mon..Sat columns (events live on csRow / sunEventsRow)
      weekdayCols.forEach((colIdx, wOffset) => {
        const rawCell = normalizeCellText(rows[sunEventsRow]?.[colIdx])
        if (!rawCell) return
        const dayIso = addDaysIso(sundayIso, wOffset + 1)
        const dayLabel = formatMonthDayWithWeekday(dayIso)
        const dayItems = parseWeekdayCellEvents(
          rawCell,
          dayLabel,
          abbrevMap,
          `${weekId}-d${wOffset + 1}`,
        )
        meetings.push(...dayItems)
      })

      weeks[sundayIso] = {
        sundayIso,
        sheetYear,
        sheetMonth,
        preacher,
        presider,
        organist,
        duties,
        csNote,
        specials,
        meetings,
      }
    }
  }

  if (Object.keys(weeks).length === 0) {
    throw new Error(
      '月予定表のカレンダーシート（「M月 - YYYY年」）が検出できませんでした。',
    )
  }

  return {
    sourceFileName,
    loadedAt: new Date().toISOString(),
    weeks,
  }
}

export type ParsedExcelKind = 'anniversaries' | 'schedule'

export function detectAndParseExcelFile(
  buf: ArrayBuffer,
  fileName: string,
):
  | { kind: 'anniversaries'; data: AnniversaryMasterData }
  | { kind: 'schedule'; data: ScheduleMasterData } {
  const wb = XLSX.read(buf, { type: 'array' })
  const names = wb.SheetNames

  const hasAnniversarySheets =
    names.includes('誕生') && names.includes('受洗') && names.includes('就眠')
  if (hasAnniversarySheets) {
    return {
      kind: 'anniversaries',
      data: parseAnniversaryWorkbook(buf, fileName),
    }
  }

  const hasMonthlyScheduleSheets = names.some(
    (n) => parseSheetYearMonth(n) !== null,
  )
  if (hasMonthlyScheduleSheets) {
    return {
      kind: 'schedule',
      data: parseMonthlyScheduleWorkbook(buf, fileName),
    }
  }

  throw new Error(
    `「${fileName}」は対応する月予定表または記念日Excelの形式ではありません。`,
  )
}

export interface AutoFillResult {
  nextDoc: BulletinDocument
  appliedItems: string[]
  warnings: string[]
}

export type MasterApplyScope =
  | 'all'
  | 'schedule-next-only'
  | 'schedule-both'
  | 'anniversaries'

/**
 * 指定週報日 + 7日（次週礼拝日）の月予定表データから
 * 4面「次週礼拝予告」（dateLabel・説教・司式者・奏楽者・当番）を反映する。
 */
export function applyNextWeekPreviewFromSchedule(
  doc: BulletinDocument,
  schedule: ScheduleMasterData | null | undefined,
  options?: { onlyFillEmpty?: boolean },
): { nextDoc: BulletinDocument; applied: boolean; targetIso: string } {
  const targetIso = addDaysIso(doc.date, 7)
  const nextWeek = schedule?.weeks[targetIso]
  if (!nextWeek) {
    return { nextDoc: doc, applied: false, targetIso }
  }

  const onlyFillEmpty = options?.onlyFillEmpty ?? false
  const cur = doc.page4.nextWeek

  const nextDateLabel = onlyFillEmpty
    ? cur.dateLabel.trim()
      ? cur.dateLabel
      : formatMonthDay(targetIso)
    : formatMonthDay(targetIso)
  const nextPreacher = onlyFillEmpty
    ? cur.preacher.trim()
      ? cur.preacher
      : nextWeek.preacher
    : nextWeek.preacher || cur.preacher
  const nextPresider = onlyFillEmpty
    ? cur.presider.trim()
      ? cur.presider
      : nextWeek.presider
    : nextWeek.presider || cur.presider
  const nextOrganist = onlyFillEmpty
    ? cur.organist.trim()
      ? cur.organist
      : nextWeek.organist
    : nextWeek.organist || cur.organist
  const nextDuties = onlyFillEmpty
    ? cur.duties.trim()
      ? cur.duties
      : nextWeek.duties
    : nextWeek.duties || cur.duties

  const changed =
    nextDateLabel !== cur.dateLabel ||
    nextPreacher !== cur.preacher ||
    nextPresider !== cur.presider ||
    nextOrganist !== cur.organist ||
    nextDuties !== cur.duties

  if (!changed) {
    return { nextDoc: doc, applied: false, targetIso }
  }

  return {
    nextDoc: {
      ...doc,
      page4: {
        ...doc.page4,
        nextWeek: {
          ...cur,
          dateLabel: nextDateLabel,
          preacher: nextPreacher,
          presider: nextPresider,
          organist: nextOrganist,
          duties: nextDuties,
        },
      },
    },
    applied: true,
    targetIso,
  }
}

/**
 * マスターデータ（月予定表・記念日）を現在編集中の週報へ一括反映する。
 */
export function applyMasterDataToBulletin(
  doc: BulletinDocument,
  master: MasterDataCache,
  scope: MasterApplyScope = 'all',
): AutoFillResult {
  const appliedItems: string[] = []
  const warnings: string[] = []
  let nextDoc: BulletinDocument = { ...doc }

  if (scope === 'schedule-next-only' && master.schedule) {
    const nextIso = addDaysIso(doc.date, 7)
    const nextWeek = master.schedule.weeks[nextIso]

    if (nextWeek) {
      nextDoc = applyNextWeekPreviewFromSchedule(nextDoc, master.schedule, {
        onlyFillEmpty: false,
      }).nextDoc
      nextDoc = {
        ...nextDoc,
        page2: {
          ...nextDoc.page2,
          nextWeekMeetings: nextWeek.meetings.map((m, idx) => ({
            ...m,
            id: `nw-xl-${Date.now()}-${idx}`,
            time: formatMeetingTime(m.time),
          })),
        },
      }
      appliedItems.push(
        `次週予告奉仕者・次週予定のみ反映（${nextIso}・${nextWeek.meetings.length}件／今週予定は保持）`,
      )
    } else {
      warnings.push(`月予定表に次週（${nextIso}）のデータが見つかりませんでした`)
    }
  }

  if ((scope === 'all' || scope === 'schedule-both') && master.schedule) {
    const thisWeek = master.schedule.weeks[doc.date]
    const nextIso = addDaysIso(doc.date, 7)
    const nextWeek = master.schedule.weeks[nextIso]

    if (thisWeek) {
      nextDoc = {
        ...nextDoc,
        page1: {
          ...nextDoc.page1,
          preacher: thisWeek.preacher || nextDoc.page1.preacher,
          presider: thisWeek.presider || nextDoc.page1.presider,
          organist: thisWeek.organist || nextDoc.page1.organist,
          duties: thisWeek.duties || nextDoc.page1.duties,
          communionServers: thisWeek.specials.communion
            ? thisWeek.specials.communionServers ||
              nextDoc.page1.communionServers
            : '',
          specialToggles: {
            ...nextDoc.page1.specialToggles,
            birthdayBlessing: {
              ...nextDoc.page1.specialToggles.birthdayBlessing,
              enabled: thisWeek.specials.birthdayBlessing,
            },
            communion: {
              ...nextDoc.page1.specialToggles.communion,
              enabled: thisWeek.specials.communion,
            },
            elderBlessing: {
              ...nextDoc.page1.specialToggles.elderBlessing,
              enabled: thisWeek.specials.elderBlessing,
            },
            childBlessing: {
              ...nextDoc.page1.specialToggles.childBlessing,
              enabled: thisWeek.specials.childBlessing,
            },
            bereavedIntro: {
              ...nextDoc.page1.specialToggles.bereavedIntro,
              enabled: thisWeek.specials.bereavedIntro,
            },
            anthem: {
              ...nextDoc.page1.specialToggles.anthem,
              enabled: thisWeek.specials.anthem,
            },
          },
          ...(Array.isArray(nextDoc.page1.orderItems)
            ? {
                orderItems: applySpecialFlagsToOrderItems(
                  nextDoc.page1,
                  thisWeek.specials,
                ),
              }
            : {}),
        },
        page2: {
          ...nextDoc.page2,
          thisWeekMeetings: thisWeek.meetings.map((m, idx) => ({
            ...m,
            id: `tw-xl-${Date.now()}-${idx}`,
            time: formatMeetingTime(m.time),
          })),
        },
      }
      appliedItems.push(
        `当週（${doc.date}）奉仕者・特別式順・今週予定（${thisWeek.meetings.length}件）`,
      )
    } else {
      warnings.push(`月予定表に当週（${doc.date}）のデータが見つかりませんでした`)
    }

    if (nextWeek) {
      nextDoc = applyNextWeekPreviewFromSchedule(nextDoc, master.schedule, {
        onlyFillEmpty: false,
      }).nextDoc
      nextDoc = {
        ...nextDoc,
        page2: {
          ...nextDoc.page2,
          nextWeekMeetings: nextWeek.meetings.map((m, idx) => ({
            ...m,
            id: `nw-xl-${Date.now()}-${idx}`,
            time: formatMeetingTime(m.time),
          })),
        },
      }
      appliedItems.push(
        `次週（${nextIso}）予告奉仕者・次週予定（${nextWeek.meetings.length}件）`,
      )
    } else {
      warnings.push(`月予定表に次週（${nextIso}）のデータが見つかりませんでした`)
    }
  }

  if ((scope === 'all' || scope === 'anniversaries') && master.anniversaries) {
    const weekly = extractWeeklyAnniversaries(master.anniversaries, doc.date)
    nextDoc = {
      ...nextDoc,
      page3: {
        ...nextDoc.page3,
        anniversaries: weekly,
      },
    }
    const total =
      weekly.birth.length + weekly.baptism.length + weekly.memorial.length
    appliedItems.push(
      `今週の記念日（誕生${weekly.birth.length}・受洗${weekly.baptism.length}・就眠${weekly.memorial.length}件 / 計${total}日分）`,
    )
  }

  return { nextDoc, appliedItems, warnings }
}
