import { estimateTextWidthEm } from './autoFit'
import { ORDER_ROLE_COL_WIDTH_EM } from './orderRoleAutoFit'

export const ORDER_CONTENT_RIGHT_GAP_EM = 1.0

export const ORDER_CONTENT_AUTO_FIT_LIMITS = {
  maxTightenLetterSpacingEm: -0.08,
  letterSpacingStepEm: 0.01,
  minScaleX: 0.78,
} as const

export interface OrderContentAutoFitResult {
  letterSpacingEm: number
  scaleX: number
  isAutoFitted: boolean
}

export const NO_AUTO_FIT_RESULT: OrderContentAutoFitResult = {
  letterSpacingEm: 0,
  scaleX: 1,
  isAutoFitted: false,
}

const PX_PER_MM = 96 / 25.4
const A5_INNER_WIDTH_MM = 148.5 - 22 // padding: 10mm 11mm in index.css
const ROUNDED_BOX_CHROME_PX = 22 // border (1px * 2) + px-2.5 (10px * 2)
const LEFT_COL_WIDTH_EM = 7.8
const RIGHT_ROLE_WIDTH_EM = ORDER_ROLE_COL_WIDTH_EM
export const TRAILING_LEADER_RESERVE_PX = 12 // min-w-[6px] + mx-[3px]

/**
 * Computes the available width in CSS pixels for the center "内容" text
 * inside the Page 1 Order of Worship row, excluding the 1em right gap.
 */
export function getOrderContentEffectiveWidthPx(
  fontSizePt: number,
  options?: { hasTrailingLeader?: boolean },
): number {
  if (!Number.isFinite(fontSizePt) || fontSizePt <= 0) return 0
  const emPx = fontSizePt * (96 / 72)
  const pageInnerPx = A5_INNER_WIDTH_MM * PX_PER_MM
  const rowWidthPx = pageInnerPx - ROUNDED_BOX_CHROME_PX
  const leaderReservePx = options?.hasTrailingLeader
    ? TRAILING_LEADER_RESERVE_PX
    : 0
  const reservedPx =
    (LEFT_COL_WIDTH_EM + RIGHT_ROLE_WIDTH_EM + ORDER_CONTENT_RIGHT_GAP_EM) *
      emPx +
    leaderReservePx
  return Math.max(0, rowWidthPx - reservedPx)
}

/**
 * Computes the available width in em units for the center "内容" text.
 */
export function getOrderContentEffectiveWidthEm(
  fontSizePt: number,
  options?: { hasTrailingLeader?: boolean },
): number {
  if (!Number.isFinite(fontSizePt) || fontSizePt <= 0) return 0
  const emPx = fontSizePt * (96 / 72)
  return getOrderContentEffectiveWidthPx(fontSizePt, options) / emPx
}

/**
 * 2-stage auto-fit for a single Order of Worship content string:
 * 1) Tighten letter-spacing stepwise down to -0.08em.
 * 2) If still wider than availableWidth, apply horizontal scaleX down to 0.78.
 */
export function computeOrderContentAutoFit(
  text: string,
  availableWidth: number,
  measureWidthAtLetterSpacing: (letterSpacingEm: number) => number,
  options?: { tolerance?: number },
): OrderContentAutoFitResult {
  if (!text.trim() || !Number.isFinite(availableWidth) || availableWidth <= 0) {
    return NO_AUTO_FIT_RESULT
  }

  const tolerance = options?.tolerance ?? 0
  const naturalWidth = measureWidthAtLetterSpacing(0)
  if (
    !Number.isFinite(naturalWidth) ||
    naturalWidth <= 0 ||
    naturalWidth <= availableWidth + tolerance
  ) {
    return NO_AUTO_FIT_RESULT
  }

  const charCount = Array.from(text).length
  if (charCount >= 2) {
    for (let step = 1; step <= 8; step += 1) {
      const ls = -Math.round(step * 1) / 100
      const w = measureWidthAtLetterSpacing(ls)
      if (Number.isFinite(w) && w <= availableWidth + tolerance) {
        return {
          letterSpacingEm: ls,
          scaleX: 1,
          isAutoFitted: true,
        }
      }
    }
  }

  const minLs =
    charCount >= 2 ? ORDER_CONTENT_AUTO_FIT_LIMITS.maxTightenLetterSpacingEm : 0
  const widthAtMinLs =
    minLs === 0 ? naturalWidth : measureWidthAtLetterSpacing(minLs)

  if (!Number.isFinite(widthAtMinLs) || widthAtMinLs <= availableWidth + tolerance) {
    return {
      letterSpacingEm: minLs,
      scaleX: 1,
      isAutoFitted: minLs < 0,
    }
  }

  const rawScale = availableWidth / widthAtMinLs
  const clampedScale = Math.max(
    ORDER_CONTENT_AUTO_FIT_LIMITS.minScaleX,
    Math.min(1, rawScale),
  )
  const scaleX = Math.max(
    ORDER_CONTENT_AUTO_FIT_LIMITS.minScaleX,
    Math.floor(clampedScale * 10000) / 10000,
  )

  return {
    letterSpacingEm: minLs,
    scaleX,
    isAutoFitted: true,
  }
}

/**
 * Deterministic em-based fallback used before DOM measurement or in non-layout environments.
 */
export function computeOrderContentAutoFitByEm(
  text: string,
  availableEm: number,
): OrderContentAutoFitResult {
  const charCount = Array.from(text).length
  const baseEm = estimateTextWidthEm(text)
  return computeOrderContentAutoFit(
    text,
    availableEm,
    (ls) => Math.max(0, baseEm + Math.max(0, charCount - 1) * ls),
    { tolerance: 1e-4 },
  )
}

let offscreenRulerEl: HTMLSpanElement | null = null

function getOrCreateOffscreenRuler(): HTMLSpanElement | null {
  if (typeof document === 'undefined' || !document.body) return null
  if (offscreenRulerEl && offscreenRulerEl.isConnected) {
    return offscreenRulerEl
  }
  const span = document.createElement('span')
  span.setAttribute('aria-hidden', 'true')
  span.className = 'no-print'
  span.style.cssText = [
    'position: fixed',
    'left: -99999px',
    'top: 0',
    'visibility: hidden',
    'pointer-events: none',
    'white-space: nowrap',
    'display: inline-block',
    'margin: 0',
    'padding: 0',
    'border: 0',
    'font-weight: 400',
    'font-feature-settings: "palt" 0, "tnum" 1',
    'font-variant-numeric: tabular-nums',
  ].join('; ')
  document.body.appendChild(span)
  offscreenRulerEl = span
  return span
}

/**
 * Measures Order of Worship content in a hidden off-screen span using physical A5 dimensions.
 * Used as a fallback for hidden PrintSheets when Page 1 is not visible on screen.
 */
export function measureOffscreenOrderContentAutoFit(params: {
  text: string
  cssFontFamily: string
  fontSizePt: number
  hasTrailingLeader: boolean
}): OrderContentAutoFitResult | null {
  const ruler = getOrCreateOffscreenRuler()
  if (!ruler) return null

  ruler.style.fontFamily = params.cssFontFamily
  ruler.style.fontSize = `${params.fontSizePt}pt`
  ruler.style.letterSpacing = ''
  ruler.textContent = params.text

  if (ruler.scrollWidth <= 0) {
    return null
  }

  const availablePx = getOrderContentEffectiveWidthPx(params.fontSizePt, {
    hasTrailingLeader: params.hasTrailingLeader,
  })

  return computeOrderContentAutoFit(
    params.text,
    availablePx,
    (ls) => {
      ruler.style.letterSpacing = ls === 0 ? '' : `${ls.toFixed(2)}em`
      return ruler.scrollWidth
    },
    { tolerance: 0.5 },
  )
}

const MAX_CACHE_ENTRIES = 500
const fitCache = new Map<string, OrderContentAutoFitResult>()
const fitListeners = new Map<string, Set<() => void>>()

export function buildOrderContentFitCacheKey(params: {
  fontFamily: string
  fontSizePt: number
  hasTrailingLeader: boolean
  text: string
}): string {
  return `${params.fontFamily}|${params.fontSizePt.toFixed(2)}|${params.hasTrailingLeader ? 1 : 0}|${params.text}`
}

export function getCachedOrderContentFit(
  key: string,
): OrderContentAutoFitResult | undefined {
  return fitCache.get(key)
}

export function setCachedOrderContentFit(
  key: string,
  value: OrderContentAutoFitResult,
): void {
  const existing = fitCache.get(key)
  if (
    existing &&
    Math.abs(existing.letterSpacingEm - value.letterSpacingEm) <= 1e-4 &&
    Math.abs(existing.scaleX - value.scaleX) <= 1e-4 &&
    existing.isAutoFitted === value.isAutoFitted
  ) {
    return
  }

  if (!existing && fitCache.size >= MAX_CACHE_ENTRIES) {
    fitCache.clear()
  }
  fitCache.set(key, value)

  const listeners = fitListeners.get(key)
  if (listeners) {
    for (const listener of listeners) {
      listener()
    }
  }
}

export function subscribeOrderContentFit(
  key: string,
  listener: () => void,
): () => void {
  let set = fitListeners.get(key)
  if (!set) {
    set = new Set()
    fitListeners.set(key, set)
  }
  set.add(listener)
  return () => {
    const current = fitListeners.get(key)
    if (!current) return
    current.delete(listener)
    if (current.size === 0) {
      fitListeners.delete(key)
    }
  }
}

export function clearOrderContentFitCache(): void {
  fitCache.clear()
}
