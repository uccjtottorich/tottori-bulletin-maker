/**
 * Strips rich-text artifacts, invisible characters, and normalizes line endings
 * so pasted text never brings foreign formatting or unexpected control glyphs.
 */
export function sanitizePlainText(raw: string, multiline: boolean): string {
  let cleaned = raw
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\u00A0/g, ' ')
    .replace(/\r\n?/g, '\n')

  if (!multiline) {
    cleaned = cleaned.replace(/\n+/g, ' ')
  }

  // Strip ASCII control chars except newline (\x0A) and tab (\x09)
  cleaned = cleaned.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')

  return cleaned
}

/**
 * 「【個人消息】」などの箇条書き先頭に手動入力された単一の白丸（○ / 〇）と直後の空白を除去し二重化を防ぐ。
 * 伏せ字の連続表記（「〇〇」「○○」）は本文として保持する。
 */
export function stripLeadingWhiteCircleBullet(text: string): string {
  return text.replace(
    /^[ \t\u3000]*(?:[○〇](?=[ \t\u3000]+)|○(?!○)|〇(?!〇))[ \t\u3000]*/,
    '',
  )
}

/**
 * 2面「季節・特別案内」のチャプター見出しを「【...】」形式で整形する。
 * 前後の空白と手動入力された外側の【】を取り除き、二重括弧を防ぐ。
 */
export function formatSeasonalSectionTitle(rawTitle: string): string {
  const inner = rawTitle
    .replace(/^[\s\u3000]+|[\s\u3000]+$/g, '')
    .replace(/^【+/, '')
    .replace(/】+$/, '')
    .replace(/^[\s\u3000]+|[\s\u3000]+$/g, '')
  if (!inner) return ''
  return `【${inner}】`
}

/**
 * Normalizes punctuation/digits if needed for tidy bulletin text.
 */
export function formatJapaneseDate(isoDate: string): string {
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) return isoDate
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  return `${year}年${month}月${day}日`
}

/**
 * 1面表紙右上向けに主日日付（例: 2026年12月13日）の半角数字を全角数字（２０２６年１２月１３日）へ変換する。
 */
export function formatFullwidthJapaneseDate(isoDate: string): string {
  return toFullwidthDigits(formatJapaneseDate(isoDate))
}

export const FIGURE_SPACE = '\u2007'

/**
 * 1桁の半角数字（1〜9）で表される月・日（例: 1月、6日）の直前に
 * フィギュアスペース（\u2007）を挿入し、2桁表記と縦位置を揃える。
 * 既存の半角スペース・フィギュアスペースは \u2007 1つ分に正規化し、
 * 0埋め2桁（06日等）・小数・全角数字は変更しない。
 */
export function formatFigureSpaceDate(text: string): string {
  if (!text) return text
  return text.replace(
    /(?<![0-9.])[ \u2007]*([1-9])(月|日(?!曜))/g,
    `${FIGURE_SPACE}$1$2`,
  )
}

/**
 * 3面「【今週の記念日】」の日付表記（例: 5日 → \u20075日、 5日 → \u20075日）を整形する。
 */
export function formatAnniversaryDay(day: string): string {
  if (!day) return day
  const formatted = formatFigureSpaceDate(day)
  if (/^[ \u2007]*[1-9]$/.test(formatted)) {
    return `${FIGURE_SPACE}${formatted.trim()}`
  }
  return formatted
}

const toFullwidthDigits = (s: string) =>
  s.replace(/[0-9]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0xfee0))

const toFullwidthLetters = (s: string) =>
  s.replace(/[A-Za-z]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0xfee0))

const toHalfwidthDigits = (s: string) =>
  s.replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))

/**
 * 1桁の半角数字（1〜9）で表される人数（〜名）の直前に
 * フィギュアスペース（\u2007）を挿入し、2桁の人数と位置を揃える。
 */
export function formatFigureSpaceCount(text: string): string {
  if (!text) return text
  return text.replace(
    /(?<![0-9.])[ \u2007]*([1-9])名/g,
    `${FIGURE_SPACE}$1名`,
  )
}

/**
 * 3面「【集会報告】」の人数入力値を正規化する（onBlur / プレビュー共通）。
 * 半角・全角数字（末尾の「名」任意）のみで構成される場合は半角数字＋「名」に揃える。
 * 空欄は空文字のまま返し、数字以外の文字を含む注記等は元の文字列を保持する。
 */
export function normalizeMeetingReportCount(raw: string): string {
  const trimmed = raw.replace(/^[\s\u3000]+|[\s\u3000]+$/g, '')
  if (!trimmed) return ''

  const half = toHalfwidthDigits(trimmed)
  const match = half.match(/^(\d+)[ \t\u3000]*名*$/)
  if (!match) return raw

  const digits = match[1].replace(/^0+(?=\d)/, '')
  return `${digits}名`
}

/**
 * 3面「【集会報告】」の人数欄（例: 45 / 45名 → 45名、5 / 5名 → \u20075名）を整形する。
 */
export function formatMeetingReportCount(count: string): string {
  const normalized = normalizeMeetingReportCount(count)
  if (!normalized) return ''
  return formatFigureSpaceCount(normalized)
}

/**
 * 1桁の半角数字（1〜9）で表される番号・回数表記（No.5、第3回、3回 等）の直前に
 * フィギュアスペース（\u2007）を挿入する（全角数字は変更しない）。
 */
export function formatFigureSpaceNumbers(text: string): string {
  if (!text) return text
  return text
    .replace(
      /(No\.|NO\.|no\.|№)[ \u2007]*([1-9])(?![0-9])/g,
      `$1${FIGURE_SPACE}$2`,
    )
    .replace(/(?<![0-9.])[ \u2007]*([1-9])回/g, `${FIGURE_SPACE}$1回`)
}

/**
 * 1面表紙の週報番号（例: 38 / "３８"）の数字を全角数字（３８）に整形する。
 * 画面プレビュー・印刷出力専用（内部データの数値は変更しない）。
 */
export function formatIssueNumber(issueNumber: number | string): string {
  return toFullwidthDigits(String(issueNumber).trim())
}

/**
 * 週報番号の入力・JSON値（半角・全角数字または数値）を正の整数（1以上）へ正規化する。
 */
export function parseIssueNumber(raw: unknown, fallback = 1): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return Math.max(1, Math.floor(raw))
  }
  if (typeof raw === 'string') {
    const digits = toHalfwidthDigits(raw).replace(/[^0-9]/g, '')
    if (digits.length > 0) {
      const parsed = Number.parseInt(digits, 10)
      if (Number.isFinite(parsed)) {
        return Math.max(1, parsed)
      }
    }
  }
  return fallback
}

/**
 * 日付・人数・番号/回数表記に含まれる1桁の半角数字（1〜9）を一括でフィギュアスペース整形する。
 */
export function formatFigureSpaceText(text: string): string {
  if (!text) return text
  return formatFigureSpaceNumbers(
    formatFigureSpaceCount(formatFigureSpaceDate(text)),
  )
}

/**
 * 4面「定例集会」等の時刻表記に含まれる半角数字（0-9）および半角コロン（:）を全角（０-９、：）に統一する。
 */
export function formatFullwidthTime(text: string): string {
  if (!text) return text
  return toFullwidthDigits(text).replace(/:/g, '：')
}

/**
 * 4面「定例集会」等の時刻表記に含まれる全角数字（０-９）および全角コロン（：）を半角（0-9、:）に統一する。
 */
export function formatHalfwidthTime(text: string): string {
  if (!text) return text
  return toHalfwidthDigits(text).replace(/：/g, ':')
}

/**
 * 2面「今週の集会と予定」「次週以降の主な集会」の時刻欄を正規化する。
 * 数字は半角（0-9）を保ち、コロン（:）→全角（：）、チルダ・波ダッシュ・時刻間のハイフン（~ / 〜 / -）→全角チルダ（～）へ変換し、
 * 記号前後の不要な空白を除去する。「礼拝後」「愛餐会後」「〃」等の一般テキストはそのまま保持する。
 */
export function formatMeetingTime(raw: string): string {
  const trimmed = raw.replace(/^[\s\u3000]+|[\s\u3000]+$/g, '')
  if (!trimmed) return ''

  let s = toHalfwidthDigits(trimmed)
  s = s.replace(/[ \t\u3000]*[:：][ \t\u3000]*/g, '：')
  s = s.replace(/[ \t\u3000]*[~〜～][ \t\u3000]*/g, '～')
  s = s.replace(
    /(\d{1,2}(?:：\d{2}|時(?:\d{1,2}分)?))[ \t\u3000]*[-－‐−–—][ \t\u3000]*(?=(?:午前|午後)?\d{1,2}(?:：\d{2}|時))/g,
    '$1～',
  )
  s = s.replace(
    /(?<!\d)(\d{1,2})[ \t\u3000]*[-－‐−–—][ \t\u3000]*(?=\d{1,2}時)/g,
    '$1～',
  )
  return s
}

const PAGE_REF_PATTERN =
  '(?<![A-Za-zＡ-Ｚａ-ｚ0-9０-９/_.-])([pPｐＰ]{1,2})[.．][\\s\\u3000]*([0-9０-９]+(?:[\\s\\u3000]*(?:[-－‐‑‒–—―−]|[〜～])[\\s\\u3000]*[0-9０-９]+)?)'

const PAGE_NOTATION_RE = new RegExp(
  `(https?://[^\\s\\u3000）)]+)|${PAGE_REF_PATTERN}`,
  'g',
)

const WORSHIP_NUMERAL_RE = new RegExp(
  `(https?://[^\\s\\u3000）)]+)|${PAGE_REF_PATTERN}|([0-9０-９]+):([0-9０-９]+)|([0-9]+)|([A-Za-z]+)`,
  'g',
)

function formatMatchedPageRef(pagePrefix: string, pageNumbers: string): string {
  const normalizedPrefix = pagePrefix.length === 2 ? 'pp.' : 'p.'
  const normalizedNumbers = toHalfwidthDigits(pageNumbers)
    .replace(/[\s\u3000]*[-－‐‑‒–—―−][\s\u3000]*/g, '-')
    .replace(/[\s\u3000]*([〜～])[\s\u3000]*/g, '$1')
  return `${normalizedPrefix}${normalizedNumbers}`
}

/**
 * ページ表記（P.103 / Ｐ．103 / p. 103 / PP.10-12 等）を半角小文字 `p.` / `pp.`＋半角数字へ統一する。
 * URL や一般英字略語・讃美歌記号（93-5-A 等）は誤変換しない。
 */
export function normalizePageNotation(text: string): string {
  if (!text) return text
  return text.replace(
    PAGE_NOTATION_RE,
    (
      match,
      url: string | undefined,
      pagePrefix: string | undefined,
      pageNumbers: string | undefined,
    ) => {
      if (url !== undefined) return url
      if (pagePrefix !== undefined && pageNumbers !== undefined) {
        return formatMatchedPageRef(pagePrefix, pageNumbers)
      }
      return match
    },
  )
}

/**
 * Formats numbers and ASCII letters in Order of Worship and Next-Week Preview:
 * - Converts general digits (0-9), ASCII letters (A-Z, a-z), and time/chapter colons (:) to fullwidth.
 * - Normalizes page references ("P." / "Ｐ．" / "p. " / "PP." etc.) to halfwidth lowercase "p." / "pp." with halfwidth digits.
 */
export function formatWorshipNumerals(text: string): string {
  if (!text) return text
  return text.replace(
    WORSHIP_NUMERAL_RE,
    (
      match,
      url: string | undefined,
      pagePrefix: string | undefined,
      pageNumbers: string | undefined,
      leftNum: string | undefined,
      rightNum: string | undefined,
      plainDigits: string | undefined,
      asciiLetters: string | undefined,
    ) => {
      if (url !== undefined) {
        return url
      }
      if (pagePrefix !== undefined && pageNumbers !== undefined) {
        return formatMatchedPageRef(pagePrefix, pageNumbers)
      }
      if (leftNum !== undefined && rightNum !== undefined) {
        return `${toFullwidthDigits(leftNum)}：${toFullwidthDigits(rightNum)}`
      }
      if (plainDigits !== undefined) {
        return toFullwidthDigits(plainDigits)
      }
      if (asciiLetters !== undefined) {
        return toFullwidthLetters(asciiLetters)
      }
      return match
    },
  )
}

/**
 * 4面「次週礼拝予告」見出し向けに、日付と礼拝・節気名の間を全角スペース1つで正規化して連結する。
 * 前後の半角・全角スペースによる二重空白を防ぎ、日付・礼拝名いずれかが空のときは余分な空白を付けない。
 */
export function formatNextWeekHeading(
  dateLabel: string,
  serviceTitle: string,
): string {
  const cleanDate = formatWorshipNumerals(
    dateLabel.replace(/^[\s\u3000]+|[\s\u3000]+$/g, ''),
  )
  const cleanTitle = formatWorshipNumerals(
    serviceTitle.replace(/^[\s\u3000]+|[\s\u3000]+$/g, ''),
  )
  if (!cleanDate) return cleanTitle
  if (!cleanTitle) return cleanDate
  return `${cleanDate}\u3000${cleanTitle}`
}

/**
 * 3面「【献金報告】」の金額（礼拝献金・月定献金・特別献金累計額）を整形する。
 * 純粋な半角/全角数字（カンマ・末尾の「円」任意）のみで構成される場合は、
 * 半角3桁カンマ区切り＋「円」（例: "2000" / "２０００" → "2,000円"）に変換する。
 * 空欄は空欄のまま維持し、数字以外のテキストを含む場合は元の文字列を保持する。
 */
export function formatOfferingAmount(raw: string): string {
  const trimmed = raw.replace(/^[\s\u3000]+|[\s\u3000]+$/g, '')
  if (!trimmed) return ''

  const normalized = toHalfwidthDigits(trimmed).replace(/，/g, ',')
  if (!/^[0-9,]+円?$/.test(normalized)) {
    return raw
  }

  const digits = normalized.replace(/[,円]/g, '')
  if (!/^\d+$/.test(digits)) {
    return raw
  }

  const stripped = digits.replace(/^0+(?=\d)/, '')
  const formatted = stripped.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return `${formatted}円`
}

export const OFFERING_NAMES_MAX_FULLWIDTH_CHARS = 28

export function calcFullwidthCharUnits(text: string): number {
  let units = 0
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0
    const isHalf = code <= 0x007f || (code >= 0xff61 && code <= 0xff9f)
    units += isHalf ? 0.5 : 1.0
  }
  return units
}

function containsParen(s: string): boolean {
  return /[（()）]/.test(s)
}

/**
 * 3面「【今週の記念日】」の氏名一覧文字列を個人単位のトークン配列に分割する。
 * 括弧内の空白で分断せず、全角スペース（\u3000）・タブ・改行・2連続以上の半角スペースで区切る。
 * 姓・名間の単一半角スペース（例：「光田 大希」）は1つの個人名として保持する。
 */
export function tokenizeAnniversaryNames(raw: string): string[] {
  const trimmed = raw.trim()
  if (!trimmed) return []

  const tokens: string[] = []
  let buf = ''
  let depth = 0
  let i = 0

  while (i < trimmed.length) {
    const ch = trimmed[i]
    if (ch === '（' || ch === '(') {
      depth += 1
      buf += ch
      i += 1
      continue
    }
    if (ch === '）' || ch === ')') {
      depth = Math.max(0, depth - 1)
      buf += ch
      i += 1
      continue
    }

    if (depth === 0) {
      if (ch === '\u3000') {
        if (buf.trim()) tokens.push(buf.trim())
        buf = ''
        while (i < trimmed.length && trimmed[i] === '\u3000') i += 1
        continue
      }
      if (ch === '\t' || ch === '\n' || ch === '\r') {
        if (buf.trim()) tokens.push(buf.trim())
        buf = ''
        while (
          i < trimmed.length &&
          (trimmed[i] === '\t' || trimmed[i] === '\n' || trimmed[i] === '\r')
        ) {
          i += 1
        }
        continue
      }
      if (ch === ' ' && trimmed[i + 1] === ' ') {
        if (buf.trim()) tokens.push(buf.trim())
        buf = ''
        while (i < trimmed.length && trimmed[i] === ' ') i += 1
        continue
      }
    }

    buf += ch
    i += 1
  }

  if (buf.trim()) tokens.push(buf.trim())
  return tokens
}

/**
 * 献金報告の献金者名テキストを、括弧内の空白で分断せず、
 * 姓・名間に全角空白を含む日本語氏名（例：「中村　良子・健・優」「青木　太郎」）を
 * 1つの原子トークンとしてまとめた配列に分割する。
 */
export function tokenizeOfferingEntries(raw: string): string[] {
  const trimmed = raw.trim()
  if (!trimmed) return []

  const rawTokens: string[] = []
  let buf = ''
  let depth = 0
  let i = 0
  while (i < trimmed.length) {
    const ch = trimmed[i]
    if (ch === '（' || ch === '(') {
      depth += 1
      buf += ch
      i += 1
      continue
    }
    if (ch === '）' || ch === ')') {
      depth = Math.max(0, depth - 1)
      buf += ch
      i += 1
      continue
    }

    if (depth === 0) {
      if (ch === '\u3000') {
        if (buf.trim()) rawTokens.push(buf.trim())
        buf = ''
        while (i < trimmed.length && trimmed[i] === '\u3000') i += 1
        continue
      }
      if (ch === ' ' && trimmed[i + 1] === ' ') {
        if (buf.trim()) rawTokens.push(buf.trim())
        buf = ''
        while (i < trimmed.length && trimmed[i] === ' ') i += 1
        continue
      }
    }

    buf += ch
    i += 1
  }
  if (buf.trim()) rawTokens.push(buf.trim())

  const merged: string[] = []
  for (let idx = 0; idx < rawTokens.length; idx++) {
    const cur = rawTokens[idx]
    const next = rawTokens[idx + 1]
    const nextBeforeParen = next ? next.replace(/[（(][\s\S]*$/, '') : ''
    if (
      next &&
      !containsParen(cur) &&
      Array.from(cur).length <= 2 &&
      nextBeforeParen.length > 0 &&
      (Array.from(nextBeforeParen).length <= 2 || nextBeforeParen.includes('・'))
    ) {
      merged.push(`${cur}　${next}`)
      idx += 1
    } else {
      merged.push(cur)
    }
  }
  return merged
}

/**
 * 献金者名エリアを全角28文字相当を上限として氏名・項目単位で折り返した行配列を返す。
 */
export function wrapOfferingEntries(
  raw: string,
  maxUnits = OFFERING_NAMES_MAX_FULLWIDTH_CHARS,
): string[][] {
  const lines = raw.split('\n')
  const result: string[][] = []

  for (const line of lines) {
    const tokens = tokenizeOfferingEntries(line)
    if (tokens.length === 0) continue

    let currentLine: string[] = []
    let currentUnits = 0

    for (const token of tokens) {
      const tokenUnits = calcFullwidthCharUnits(token)
      const addedUnits = currentLine.length === 0 ? tokenUnits : 1 + tokenUnits
      if (currentLine.length > 0 && currentUnits + addedUnits > maxUnits) {
        result.push(currentLine)
        currentLine = [token]
        currentUnits = tokenUnits
      } else {
        currentLine.push(token)
        currentUnits += addedUnits
      }
    }

    if (currentLine.length > 0) {
      result.push(currentLine)
    }
  }

  return result
}

export interface OfferingValueLayout {
  nameLines: string[][]
  cumulativeText: string
  cumulativeInlineOnLastLine: boolean
}

/**
 * 献金者名（全角28文字上限折り返し）と末尾の累計表示の配置を計算する。
 * 最終行の献金者名＋全角1文字分余白＋累計表示が上限（28文字相当）以内なら同行右端に配置し、
 * 超える場合は最終行として独立して右寄せ表示する。
 */
export function layoutOfferingWithCumulative(
  namesRaw: string,
  cumulativeRaw: string,
  maxUnits = OFFERING_NAMES_MAX_FULLWIDTH_CHARS,
): OfferingValueLayout {
  const nameLines = wrapOfferingEntries(namesRaw, maxUnits)
  const trimmedCum = formatOfferingAmount(cumulativeRaw).trim()
  const cumulativeText = trimmedCum ? `（累計：${trimmedCum}）` : ''

  let cumulativeInlineOnLastLine = false
  if (nameLines.length > 0 && cumulativeText) {
    const lastLine = nameLines[nameLines.length - 1]
    const lastLineUnits =
      lastLine.reduce((sum, tok) => sum + calcFullwidthCharUnits(tok), 0) +
      Math.max(0, lastLine.length - 1)
    const cumUnits = calcFullwidthCharUnits(cumulativeText)
    cumulativeInlineOnLastLine = lastLineUnits + 1 + cumUnits <= maxUnits
  }

  return {
    nameLines,
    cumulativeText,
    cumulativeInlineOnLastLine,
  }
}

const COMMUNION_DUTY_PREFIX_RE =
  /^(?:[\s\u3000]*当番[\s\u3000]*[:：][\s\u3000]*)+/

/**
 * 前後の空白を除去し、内部の連続する空白（半角スペース・タブ・全角スペース）を
 * 単一の全角スペース（\u3000）へ正規化する。
 */
export function normalizeFullwidthSpaces(raw: string): string {
  return raw
    .replace(/^[\s\u3000]+|[\s\u3000]+$/g, '')
    .replace(/[ \t\u3000]+/g, '\u3000')
}

/**
 * 聖餐式当番入力欄の onBlur 用正規化。
 * 氏名間の空白を全角スペース1つへ整え、先頭に「当番：」が入力されている場合は重複や余分な空白を取り除く。
 */
export function normalizeCommunionDutyInput(raw: string): string {
  const hasPrefix = COMMUNION_DUTY_PREFIX_RE.test(raw)
  const stripped = raw.replace(COMMUNION_DUTY_PREFIX_RE, '')
  const normalized = normalizeFullwidthSpaces(stripped)
  if (!normalized) return ''
  return hasPrefix ? `当番：${normalized}` : normalized
}

/**
 * 1面「聖餐式」下部に表示する「当番：...」行の文字列を整形する。
 * 既に入力値に「当番：」が含まれていても二重にならず、空欄時は空文字を返す。
 */
export function formatCommunionDutyLine(raw: string): string {
  const stripped = raw.replace(COMMUNION_DUTY_PREFIX_RE, '')
  const normalized = normalizeFullwidthSpaces(stripped)
  return normalized ? `当番：${normalized}` : ''
}
