import type {
  ChurchHeaderLayout,
  HeaderElementLayout,
  HeaderIllustrationLayout,
  HeaderInfoBlockLayout,
} from '../types/bulletin'
import { UI_P1_ADJUST_DEFAULTS_KEY } from './uiStorage'

export const P1_ADJUST_DEFAULTS_STORAGE_KEY = UI_P1_ADJUST_DEFAULTS_KEY

export const HEADER_LAYOUT_BOUNDS = {
  illustration: {
    scale: { min: 50, max: 150, step: 1 },
    offsetX: { min: -15, max: 30, step: 0.5 },
    offsetY: { min: -20, max: 20, step: 0.5 },
  },
  title: {
    scale: { min: 60, max: 150, step: 1 },
    offsetX: { min: -20, max: 20, step: 0.5 },
  },
  infoBlock: {
    fontScale: { min: 70, max: 130, step: 1 },
    lineHeight: { min: 1.05, max: 1.6, step: 0.01 },
  },
} as const

export const DEFAULT_CHURCH_HEADER_LAYOUT: ChurchHeaderLayout = {
  illustration: { scale: 111, offsetX: 1.5, offsetY: -0.5 },
  bulletinTitle: { scale: 101, offsetX: 0 },
  denomination: { scale: 111, offsetX: 0 },
  churchName: { scale: 111, offsetX: -0.5 },
  infoBlock: { fontScale: 100, lineHeight: 1.19 },
}

export function cloneChurchHeaderLayout(
  layout: ChurchHeaderLayout,
): ChurchHeaderLayout {
  return {
    illustration: { ...layout.illustration },
    bulletinTitle: { ...layout.bulletinTitle },
    denomination: { ...layout.denomination },
    churchName: { ...layout.churchName },
    infoBlock: { ...layout.infoBlock },
  }
}

export function cloneDefaultChurchHeaderLayout(): ChurchHeaderLayout {
  return cloneChurchHeaderLayout(DEFAULT_CHURCH_HEADER_LAYOUT)
}

function clampFinite(
  val: unknown,
  fallback: number,
  bounds: { min: number; max: number },
): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback
  return Math.min(bounds.max, Math.max(bounds.min, val))
}

function normalizeElementLayout(
  raw: unknown,
  fallback: HeaderElementLayout,
): HeaderElementLayout {
  if (!raw || typeof raw !== 'object') return { ...fallback }
  const rec = raw as Record<string, unknown>
  return {
    scale: clampFinite(
      rec.scale,
      fallback.scale,
      HEADER_LAYOUT_BOUNDS.title.scale,
    ),
    offsetX: clampFinite(
      rec.offsetX,
      fallback.offsetX,
      HEADER_LAYOUT_BOUNDS.title.offsetX,
    ),
  }
}

function normalizeIllustrationLayout(
  raw: unknown,
  fallback: HeaderIllustrationLayout,
): HeaderIllustrationLayout {
  if (!raw || typeof raw !== 'object') return { ...fallback }
  const rec = raw as Record<string, unknown>
  return {
    scale: clampFinite(
      rec.scale,
      fallback.scale,
      HEADER_LAYOUT_BOUNDS.illustration.scale,
    ),
    offsetX: clampFinite(
      rec.offsetX,
      fallback.offsetX,
      HEADER_LAYOUT_BOUNDS.illustration.offsetX,
    ),
    offsetY: clampFinite(
      rec.offsetY,
      fallback.offsetY,
      HEADER_LAYOUT_BOUNDS.illustration.offsetY,
    ),
  }
}

function normalizeInfoBlockLayout(
  raw: unknown,
  fallback: HeaderInfoBlockLayout,
): HeaderInfoBlockLayout {
  if (!raw || typeof raw !== 'object') return { ...fallback }
  const rec = raw as Record<string, unknown>
  return {
    fontScale: clampFinite(
      rec.fontScale,
      fallback.fontScale,
      HEADER_LAYOUT_BOUNDS.infoBlock.fontScale,
    ),
    lineHeight: clampFinite(
      rec.lineHeight,
      fallback.lineHeight,
      HEADER_LAYOUT_BOUNDS.infoBlock.lineHeight,
    ),
  }
}

export function normalizeChurchHeaderLayout(
  raw: unknown,
  fallback: ChurchHeaderLayout = DEFAULT_CHURCH_HEADER_LAYOUT,
): ChurchHeaderLayout {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return cloneChurchHeaderLayout(fallback)
  }
  const rec = raw as Record<string, unknown>
  return {
    illustration: normalizeIllustrationLayout(
      rec.illustration,
      fallback.illustration,
    ),
    bulletinTitle: normalizeElementLayout(
      rec.bulletinTitle,
      fallback.bulletinTitle,
    ),
    denomination: normalizeElementLayout(
      rec.denomination,
      fallback.denomination,
    ),
    churchName: normalizeElementLayout(rec.churchName, fallback.churchName),
    infoBlock: normalizeInfoBlockLayout(rec.infoBlock, fallback.infoBlock),
  }
}

export function normalizeCustomIllustrationDataUrl(raw: unknown): string {
  if (typeof raw !== 'string') return ''
  const trimmed = raw.trim()
  if (!trimmed) return ''
  return trimmed.startsWith('data:image/') ? trimmed : ''
}

export function isChurchHeaderLayoutModified(
  layout: ChurchHeaderLayout,
  baseline: ChurchHeaderLayout = DEFAULT_CHURCH_HEADER_LAYOUT,
): boolean {
  return (
    Math.abs(layout.illustration.scale - baseline.illustration.scale) > 1e-6 ||
    Math.abs(layout.illustration.offsetX - baseline.illustration.offsetX) >
      1e-6 ||
    Math.abs(layout.illustration.offsetY - baseline.illustration.offsetY) >
      1e-6 ||
    Math.abs(layout.bulletinTitle.scale - baseline.bulletinTitle.scale) >
      1e-6 ||
    Math.abs(layout.bulletinTitle.offsetX - baseline.bulletinTitle.offsetX) >
      1e-6 ||
    Math.abs(layout.denomination.scale - baseline.denomination.scale) > 1e-6 ||
    Math.abs(layout.denomination.offsetX - baseline.denomination.offsetX) >
      1e-6 ||
    Math.abs(layout.churchName.scale - baseline.churchName.scale) > 1e-6 ||
    Math.abs(layout.churchName.offsetX - baseline.churchName.offsetX) >
      1e-6 ||
    Math.abs(layout.infoBlock.fontScale - baseline.infoBlock.fontScale) >
      1e-6 ||
    Math.abs(layout.infoBlock.lineHeight - baseline.infoBlock.lineHeight) > 1e-6
  )
}

const HEADER_LAYOUT_SECTIONS = [
  'illustration',
  'bulletinTitle',
  'denomination',
  'churchName',
  'infoBlock',
] as const

export function loadSavedChurchHeaderLayoutDefault(): ChurchHeaderLayout | null {
  if (typeof localStorage === 'undefined') return null
  try {
    const rawText = localStorage.getItem(P1_ADJUST_DEFAULTS_STORAGE_KEY)
    if (!rawText) return null
    const parsed = JSON.parse(rawText) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null
    }
    const rec = parsed as Record<string, unknown>
    const hasKnownSection = HEADER_LAYOUT_SECTIONS.some((key) => {
      const val = rec[key]
      return Boolean(val && typeof val === 'object' && !Array.isArray(val))
    })
    if (!hasKnownSection) return null
    return normalizeChurchHeaderLayout(parsed, DEFAULT_CHURCH_HEADER_LAYOUT)
  } catch {
    return null
  }
}

export function saveChurchHeaderLayoutDefault(
  layout: ChurchHeaderLayout,
): ChurchHeaderLayout {
  const normalized = normalizeChurchHeaderLayout(
    layout,
    DEFAULT_CHURCH_HEADER_LAYOUT,
  )
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(
        P1_ADJUST_DEFAULTS_STORAGE_KEY,
        JSON.stringify(normalized),
      )
    } catch {
      // Ignore storage quota errors cleanly
    }
  }
  return normalized
}

export function clearSavedChurchHeaderLayoutDefault(): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.removeItem(P1_ADJUST_DEFAULTS_STORAGE_KEY)
  } catch {
    // Ignore storage removal errors cleanly
  }
}

export function getEffectiveChurchHeaderLayoutDefault(
  savedOverride?: ChurchHeaderLayout | null,
): ChurchHeaderLayout {
  if (savedOverride !== undefined) {
    return savedOverride
      ? cloneChurchHeaderLayout(savedOverride)
      : cloneDefaultChurchHeaderLayout()
  }
  const saved = loadSavedChurchHeaderLayoutDefault()
  return saved
    ? cloneChurchHeaderLayout(saved)
    : cloneDefaultChurchHeaderLayout()
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? ''))
    reader.onerror = () =>
      reject(new Error('画像ファイルの読み込みに失敗しました。'))
    reader.readAsDataURL(file)
  })
}

function loadImageFromSrc(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () =>
      reject(new Error('画像データをデコードできませんでした。'))
    img.src = src
  })
}

/**
 * 選択されたローカル画像をブラウザ上で適正解像度（最大幅・最大高さ maxWidthPx）に
 * リサイズ・圧縮し、JSON保存用の Data URL を返す。
 */
export async function resizeIllustrationFileToDataUrl(
  file: File,
  maxWidthPx = 600,
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('画像ファイル（PNG / JPG / SVG / WebP 等）を選択してください。')
  }

  const rawDataUrl = await readFileAsDataUrl(file)
  if (file.type === 'image/svg+xml') {
    return rawDataUrl
  }

  const img = await loadImageFromSrc(rawDataUrl)
  const srcW = img.naturalWidth || img.width
  const srcH = img.naturalHeight || img.height
  if (srcW <= 0 || srcH <= 0) {
    throw new Error('画像サイズを取得できませんでした。')
  }

  const ratio = Math.min(1, maxWidthPx / Math.max(srcW, srcH))
  const dstW = Math.max(1, Math.round(srcW * ratio))
  const dstH = Math.max(1, Math.round(srcH * ratio))

  const canvas = document.createElement('canvas')
  canvas.width = dstW
  canvas.height = dstH
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    return rawDataUrl
  }
  ctx.drawImage(img, 0, 0, dstW, dstH)

  if (file.type === 'image/png') {
    return canvas.toDataURL('image/png')
  }
  return canvas.toDataURL('image/jpeg', 0.85)
}
