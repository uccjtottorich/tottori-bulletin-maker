import { estimateTextWidthEm } from './autoFit'

export const ORDER_ROLE_COL_WIDTH_EM = 3.5
export const ORDER_ROLE_LONG_FONT_SCALE = 0.85
export const ORDER_ROLE_LONG_MIN_CHARS = 5
export const ORDER_ROLE_MIN_SCALE_X = 0.25

export type OrderRoleKind = 'empty' | 'repeat' | 'single' | 'justified' | 'fit'

export interface OrderRoleClassification {
  kind: OrderRoleKind
  text: string
  compactCharCount: number
  fontSizeScale: number
}

export interface OrderRoleAutoFitResult {
  fontSizeScale: number
  scaleX: number
  isAutoFitted: boolean
}

export function classifyOrderRole(rawRole: string): OrderRoleClassification {
  const trimmed = rawRole.replace(/^[\s\u3000]+|[\s\u3000]+$/g, '')
  if (!trimmed) {
    return {
      kind: 'empty',
      text: '',
      compactCharCount: 0,
      fontSizeScale: 1,
    }
  }
  if (trimmed === '〃') {
    return {
      kind: 'repeat',
      text: '〃',
      compactCharCount: 1,
      fontSizeScale: 1,
    }
  }

  const compact = trimmed.replace(/[\s\u3000]+/g, '')
  const compactCharCount = Array.from(compact).length
  if (compactCharCount === 1) {
    return {
      kind: 'single',
      text: compact,
      compactCharCount: 1,
      fontSizeScale: 1,
    }
  }
  if (compactCharCount <= 3) {
    return {
      kind: 'justified',
      text: compact,
      compactCharCount,
      fontSizeScale: 1,
    }
  }

  const fontSizeScale =
    compactCharCount >= ORDER_ROLE_LONG_MIN_CHARS
      ? ORDER_ROLE_LONG_FONT_SCALE
      : 1

  return {
    kind: 'fit',
    text: trimmed,
    compactCharCount,
    fontSizeScale,
  }
}

export function computeOrderRoleAutoFit(
  naturalWidth: number,
  availableWidth: number,
  fontSizeScale: number,
  options?: { tolerance?: number },
): OrderRoleAutoFitResult {
  if (
    !Number.isFinite(naturalWidth) ||
    naturalWidth <= 0 ||
    !Number.isFinite(availableWidth) ||
    availableWidth <= 0
  ) {
    return {
      fontSizeScale,
      scaleX: 1,
      isAutoFitted: fontSizeScale < 1,
    }
  }

  const tolerance = options?.tolerance ?? 0
  if (naturalWidth <= availableWidth + tolerance) {
    return {
      fontSizeScale,
      scaleX: 1,
      isAutoFitted: fontSizeScale < 1,
    }
  }

  const rawScale = availableWidth / naturalWidth
  const clamped = Math.max(ORDER_ROLE_MIN_SCALE_X, Math.min(1, rawScale))
  const scaleX = Math.max(
    ORDER_ROLE_MIN_SCALE_X,
    Math.floor(clamped * 10000) / 10000,
  )

  return {
    fontSizeScale,
    scaleX,
    isAutoFitted: true,
  }
}

export function computeOrderRoleAutoFitByEm(
  text: string,
  fontSizeScale: number,
  availableEm = ORDER_ROLE_COL_WIDTH_EM,
): OrderRoleAutoFitResult {
  const naturalEm = estimateTextWidthEm(text) * fontSizeScale
  return computeOrderRoleAutoFit(naturalEm, availableEm, fontSizeScale, {
    tolerance: 1e-4,
  })
}

let offscreenRoleRulerEl: HTMLSpanElement | null = null

function getOrCreateOffscreenRoleRuler(): HTMLSpanElement | null {
  if (typeof document === 'undefined' || !document.body) return null
  if (offscreenRoleRulerEl && offscreenRoleRulerEl.isConnected) {
    return offscreenRoleRulerEl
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
  offscreenRoleRulerEl = span
  return span
}

/**
 * Measures Order of Worship role text in a hidden off-screen span using physical A5 dimensions.
 * Used as a fallback for hidden PrintSheets when Page 1 is not visible on screen.
 */
export function measureOffscreenOrderRoleAutoFit(params: {
  text: string
  cssFontFamily: string
  fontSizePt: number
  fontSizeScale: number
}): OrderRoleAutoFitResult | null {
  const ruler = getOrCreateOffscreenRoleRuler()
  if (!ruler) return null

  ruler.style.fontFamily = params.cssFontFamily
  ruler.style.fontSize = `${params.fontSizePt * params.fontSizeScale}pt`
  ruler.textContent = params.text

  const naturalPx = ruler.getBoundingClientRect().width || ruler.scrollWidth
  if (naturalPx <= 0) {
    return null
  }

  const availablePx = ORDER_ROLE_COL_WIDTH_EM * params.fontSizePt * (96 / 72)

  return computeOrderRoleAutoFit(naturalPx, availablePx, params.fontSizeScale, {
    tolerance: 0.5,
  })
}

const MAX_CACHE_ENTRIES = 500
const roleFitCache = new Map<string, OrderRoleAutoFitResult>()
const roleFitListeners = new Map<string, Set<() => void>>()

export function buildOrderRoleFitCacheKey(params: {
  fontFamily: string
  fontSizePt: number
  fontSizeScale: number
  text: string
}): string {
  return `${params.fontFamily}|${params.fontSizePt.toFixed(2)}|${params.fontSizeScale.toFixed(2)}|${params.text}`
}

export function getCachedOrderRoleFit(
  key: string,
): OrderRoleAutoFitResult | undefined {
  return roleFitCache.get(key)
}

export function setCachedOrderRoleFit(
  key: string,
  value: OrderRoleAutoFitResult,
): void {
  const existing = roleFitCache.get(key)
  if (
    existing &&
    Math.abs(existing.fontSizeScale - value.fontSizeScale) <= 1e-4 &&
    Math.abs(existing.scaleX - value.scaleX) <= 1e-4 &&
    existing.isAutoFitted === value.isAutoFitted
  ) {
    return
  }

  if (!existing && roleFitCache.size >= MAX_CACHE_ENTRIES) {
    roleFitCache.clear()
  }
  roleFitCache.set(key, value)

  const listeners = roleFitListeners.get(key)
  if (listeners) {
    for (const listener of listeners) {
      listener()
    }
  }
}

export function subscribeOrderRoleFit(
  key: string,
  listener: () => void,
): () => void {
  let set = roleFitListeners.get(key)
  if (!set) {
    set = new Set()
    roleFitListeners.set(key, set)
  }
  set.add(listener)
  return () => {
    const current = roleFitListeners.get(key)
    if (!current) return
    current.delete(listener)
    if (current.size === 0) {
      roleFitListeners.delete(key)
    }
  }
}

export function clearOrderRoleFitCache(): void {
  roleFitCache.clear()
}
