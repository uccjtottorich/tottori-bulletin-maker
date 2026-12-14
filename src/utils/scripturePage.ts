import type { BibleTestament, WorshipOrderItem } from '../types/bulletin'

/**
 * 交読詩編・聖書本文のページ番号入力の構造化ユーティリティ。
 *
 * - 入力欄には数字（0-9）とページ範囲用ハイフン（-）のみを保存する。
 * - 印刷/プレビュー時に `讃美歌後部 p.{page}` / `旧約 P.{page}` / `新約 P.{page}` を自動付与する。
 * - ページが空の場合は接頭辞を出力しない。
 * - 旧形式（本文文字列内に `（旧約p.1152）` 等が混在）からの非破壊マイグレーションを提供する。
 */

export type PageFieldKind = 'psalm' | 'scripture'

export const BIBLE_TESTAMENTS: readonly BibleTestament[] = ['旧約', '新約']
export const DEFAULT_BIBLE_TESTAMENT: BibleTestament = '旧約'
export const PSALM_PAGE_PREFIX = '讃美歌後部 p.'

const DASH_CHARS_RE = /[‐‑‒–—―−－ー〜～~]/g
const DASH_CLASS = '[‐‑‒–—―−－ー〜～~\\-]'
const SPACE_CLASS = '[\\s\\u3000]'
const PAGE_NUM = `[0-9０-９]+(?:${SPACE_CLASS}*${DASH_CLASS}${SPACE_CLASS}*[0-9０-９]+)?`
const PAGE_MARK = `(?<![A-Za-zＡ-Ｚａ-ｚ])[pPｐＰ]{1,2}${SPACE_CLASS}*[.．]${SPACE_CLASS}*`
/** 括弧で囲まれたページ表記: （旧約p.1152） / (讃美歌後部 p.21) / （新約 P.12-13 ほか） */
const PAREN_PAGE_RE = new RegExp(
  `[（(][^（）()]*?${PAGE_MARK}(${PAGE_NUM})[^（）()]*?[）)]`,
  'g',
)
/** 括弧なしのページ表記: 旧P.850 / 新約 P.125 / 讃美歌後部 p.12 / p.21 */
const BARE_PAGE_RE = new RegExp(
  `(?:(?:讃美歌後部|後部|旧約|新約|旧|新)${SPACE_CLASS}*)?${PAGE_MARK}(${PAGE_NUM})`,
  'g',
)

function toHalfwidthDigits(text: string): string {
  return text.replace(/[０-９]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0xfee0),
  )
}

/**
 * ページ入力値を半角数字とハイフンのみに正規化する。
 * 全角数字は半角へ、各種ダッシュ・波ダッシュ・長音記号はハイフンへ変換し、それ以外の文字は除去する。
 */
export function normalizePageNumberInput(raw: unknown): string {
  if (typeof raw !== 'string') return ''
  return toHalfwidthDigits(raw)
    .replace(DASH_CHARS_RE, '-')
    .replace(/[^0-9-]/g, '')
}

/** 数字を1文字以上含むページ値のみ「入力あり」とみなす（`-` 単独は空扱い） */
export function hasPageNumber(page: string | undefined | null): page is string {
  return typeof page === 'string' && /[0-9]/.test(page)
}

/** 「新」を含めば新約、それ以外は旧約（文字列以外は fallback） */
export function normalizeTestament(
  raw: unknown,
  fallback: BibleTestament = DEFAULT_BIBLE_TESTAMENT,
): BibleTestament {
  if (typeof raw !== 'string') return fallback
  return raw.includes('新') ? '新約' : '旧約'
}

export function formatPsalmPageLabel(page: string | undefined | null): string {
  const clean = normalizePageNumberInput(page ?? '')
  return hasPageNumber(clean) ? `${PSALM_PAGE_PREFIX}${clean}` : ''
}

export function formatScripturePageLabel(
  testament: BibleTestament | undefined | null,
  page: string | undefined | null,
): string {
  const clean = normalizePageNumberInput(page ?? '')
  if (!hasPageNumber(clean)) return ''
  return `${normalizeTestament(testament)} P.${clean}`
}

/**
 * 本文（章節）にページ表記を全角括弧で連結する。
 * 例: `イザヤ書５５：１〜１１` + `旧約 P.1152` → `イザヤ書５５：１〜１１（旧約 P.1152）`
 * ページ表記が空なら本文をそのまま返し、本文が空ならページ表記のみを返す。
 */
export function appendPageLabel(content: string, pageLabel: string): string {
  if (!pageLabel) return content
  const trimmed = content.replace(/[\s\u3000]+$/, '')
  return trimmed ? `${trimmed}（${pageLabel}）` : pageLabel
}

export interface LegacyPageExtraction {
  /** ページ表記を取り除いた本文 */
  content: string
  /** 半角数字・ハイフンのみのページ値（見つからなければ空文字） */
  page: string
  /** 検出したページ表記の元テキスト（旧約/新約判定に使用） */
  matchedText: string
  matched: boolean
}

function findLastMatch(re: RegExp, text: string): RegExpExecArray | null {
  re.lastIndex = 0
  let last: RegExpExecArray | null = null
  let m: RegExpExecArray | null
  while ((m = re.exec(text)) !== null) {
    last = m
    if (m[0].length === 0) re.lastIndex += 1
  }
  re.lastIndex = 0
  return last
}

/**
 * 旧形式の本文文字列（例: `イザヤ書55：1〜11（旧約p.1152）`）からページ表記を分離する。
 * 入力文字列は変更せず、新しい値を返す。
 */
export function extractLegacyPageFromContent(text: string): LegacyPageExtraction {
  const match = findLastMatch(PAREN_PAGE_RE, text) ?? findLastMatch(BARE_PAGE_RE, text)
  if (!match) {
    return { content: text, page: '', matchedText: '', matched: false }
  }
  const before = text.slice(0, match.index)
  const after = text.slice(match.index + match[0].length)
  const content = (before.replace(/[\s\u3000]+$/, '') + after)
    .replace(/[\s\u3000]+$/, '')
    .replace(/^[\s\u3000]+/, (lead) => (before ? lead : ''))
  return {
    content,
    page: normalizePageNumberInput(match[1]),
    matchedText: match[0],
    matched: true,
  }
}

/**
 * 単独のページ文字列（例: `讃美歌後部 p.12` / `旧P.850` / `新約 P.125` / `１２`）を数字・ハイフンのみへ変換する。
 */
export function parseLegacyPageText(text: unknown): string {
  if (typeof text !== 'string') return ''
  const extracted = extractLegacyPageFromContent(text)
  if (extracted.matched) return extracted.page
  return normalizePageNumberInput(text)
}

export interface StructuredPageResult {
  /** 本文。生データに本文が無い場合は undefined（呼び出し側で既定値を使う） */
  content: string | undefined
  page: string
  testament: BibleTestament
}

/**
 * 生JSONの本文・ページ・旧新約の値から、構造化されたページ情報を求める（JSON読込時の正規化用）。
 * - ページ値が文字列で存在する（新形式・単独文字列の旧形式）: 数字・ハイフンのみを抽出。
 * - ページ値が無く本文のみ（旧形式）: 本文内のページ表記を分離して移行。
 * - どちらも無い: null（呼び出し側の既定値をそのまま使う）。
 */
export function resolveStructuredPage(params: {
  rawContent: unknown
  rawPage: unknown
  rawTestament?: unknown
}): StructuredPageResult | null {
  const { rawContent, rawPage, rawTestament } = params
  const content = typeof rawContent === 'string' ? rawContent : undefined
  const explicitTestament =
    typeof rawTestament === 'string' ? normalizeTestament(rawTestament) : null

  if (typeof rawPage === 'string') {
    return {
      content,
      page: parseLegacyPageText(rawPage),
      testament: explicitTestament ?? normalizeTestament(rawPage),
    }
  }
  if (content !== undefined) {
    const extracted = extractLegacyPageFromContent(content)
    if (extracted.matched) {
      return {
        content: extracted.content,
        page: extracted.page,
        testament: explicitTestament ?? normalizeTestament(extracted.matchedText),
      }
    }
    return {
      content,
      page: '',
      testament: explicitTestament ?? DEFAULT_BIBLE_TESTAMENT,
    }
  }
  if (explicitTestament) {
    return { content: undefined, page: '', testament: explicitTestament }
  }
  return null
}

/** 式順項目がページ入力欄（交読詩編 / 聖書）を持つかを判定する */
export function getOrderItemPageKind(
  item: Pick<WorshipOrderItem, 'id' | 'label'>,
): PageFieldKind | null {
  if (item.id === 'psalm') return 'psalm'
  if (item.id === 'scripture') return 'scripture'
  const label = (item.label ?? '').replace(/[\s\u3000]+/g, '')
  if (label === '交読詩編' || label === '交読詩篇') return 'psalm'
  if (label === '聖書') return 'scripture'
  return null
}

/** 式順項目のページ表記（印刷/プレビュー用）。ページ欄を持たない項目・空ページは空文字 */
export function formatOrderItemPageLabel(
  item: Pick<WorshipOrderItem, 'id' | 'label' | 'page' | 'testament'>,
): string {
  const kind = getOrderItemPageKind(item)
  if (kind === 'psalm') return formatPsalmPageLabel(item.page)
  if (kind === 'scripture') {
    return formatScripturePageLabel(item.testament, item.page)
  }
  return ''
}
