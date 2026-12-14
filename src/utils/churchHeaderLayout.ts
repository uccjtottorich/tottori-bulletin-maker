import type {
  ChurchHeaderLayout,
  HeaderElementLayout,
  HeaderIllustrationLayout,
  HeaderInfoBlockLayout,
} from '../types/bulletin'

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
    lineHeight: { min: 1.05, max: 1.6, step: 0.02 },
  },
} as const

export const DEFAULT_CHURCH_HEADER_LAYOUT: ChurchHeaderLayout = {
  illustration: { scale: 111, offsetX: 1.5, offsetY: -0.5 },
  bulletinTitle: { scale: 101, offsetX: 0 },
  denomination: { scale: 111, offsetX: 0 },
  churchName: { scale: 111, offsetX: -0.5 },
  infoBlock: { fontScale: 100, lineHeight: 1.26 },
}

export function cloneDefaultChurchHeaderLayout(): ChurchHeaderLayout {
  return {
    illustration: { ...DEFAULT_CHURCH_HEADER_LAYOUT.illustration },
    bulletinTitle: { ...DEFAULT_CHURCH_HEADER_LAYOUT.bulletinTitle },
    denomination: { ...DEFAULT_CHURCH_HEADER_LAYOUT.denomination },
    churchName: { ...DEFAULT_CHURCH_HEADER_LAYOUT.churchName },
    infoBlock: { ...DEFAULT_CHURCH_HEADER_LAYOUT.infoBlock },
  }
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

export function normalizeChurchHeaderLayout(raw: unknown): ChurchHeaderLayout {
  if (!raw || typeof raw !== 'object') return cloneDefaultChurchHeaderLayout()
  const rec = raw as Record<string, unknown>
  return {
    illustration: normalizeIllustrationLayout(
      rec.illustration,
      DEFAULT_CHURCH_HEADER_LAYOUT.illustration,
    ),
    bulletinTitle: normalizeElementLayout(
      rec.bulletinTitle,
      DEFAULT_CHURCH_HEADER_LAYOUT.bulletinTitle,
    ),
    denomination: normalizeElementLayout(
      rec.denomination,
      DEFAULT_CHURCH_HEADER_LAYOUT.denomination,
    ),
    churchName: normalizeElementLayout(
      rec.churchName,
      DEFAULT_CHURCH_HEADER_LAYOUT.churchName,
    ),
    infoBlock: normalizeInfoBlockLayout(
      rec.infoBlock,
      DEFAULT_CHURCH_HEADER_LAYOUT.infoBlock,
    ),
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
): boolean {
  const d = DEFAULT_CHURCH_HEADER_LAYOUT
  return (
    layout.illustration.scale !== d.illustration.scale ||
    layout.illustration.offsetX !== d.illustration.offsetX ||
    layout.illustration.offsetY !== d.illustration.offsetY ||
    layout.bulletinTitle.scale !== d.bulletinTitle.scale ||
    layout.bulletinTitle.offsetX !== d.bulletinTitle.offsetX ||
    layout.denomination.scale !== d.denomination.scale ||
    layout.denomination.offsetX !== d.denomination.offsetX ||
    layout.churchName.scale !== d.churchName.scale ||
    layout.churchName.offsetX !== d.churchName.offsetX ||
    layout.infoBlock.fontScale !== d.infoBlock.fontScale ||
    Math.abs(layout.infoBlock.lineHeight - d.infoBlock.lineHeight) > 1e-6
  )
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
