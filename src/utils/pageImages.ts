import type { PageImageItem } from '../types/bulletin'

export const PAGE_IMAGE_BOUNDS = {
  x: { min: 0, max: 100, step: 0.5 },
  y: { min: 0, max: 100, step: 0.5 },
  width: { min: 10, max: 100, step: 1 },
  opacity: { min: 10, max: 100, step: 1 },
} as const

export const DEFAULT_PAGE_IMAGE_MAX_LONG_SIDE_PX = 1200
export const DEFAULT_PAGE_IMAGE_QUALITY = 0.8

const ALLOWED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
])

const ALLOWED_EXTENSIONS = new Map<string, string>([
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.webp', 'image/webp'],
])

function clampNumber(
  value: unknown,
  fallback: number,
  min: number,
  max: number,
): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  return Math.min(max, Math.max(min, value))
}

export function clampPageImageCoord(value: number): number {
  if (!Number.isFinite(value)) return 0
  const clamped = Math.min(
    PAGE_IMAGE_BOUNDS.x.max,
    Math.max(PAGE_IMAGE_BOUNDS.x.min, value),
  )
  return Math.round(clamped * 10) / 10
}

export function normalizePageImages(raw: unknown): PageImageItem[] {
  if (!Array.isArray(raw)) return []
  const result: PageImageItem[] = []
  raw.forEach((entry, idx) => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return
    const rec = entry as Record<string, unknown>
    const dataUrl = typeof rec.dataUrl === 'string' ? rec.dataUrl.trim() : ''
    if (!dataUrl.startsWith('data:image/')) return

    const id =
      typeof rec.id === 'string' && rec.id.trim().length > 0
        ? rec.id.trim()
        : `img-${idx}`
    const name =
      typeof rec.name === 'string' && rec.name.trim().length > 0
        ? rec.name.trim()
        : undefined

    const x = clampNumber(
      rec.x,
      15,
      PAGE_IMAGE_BOUNDS.x.min,
      PAGE_IMAGE_BOUNDS.x.max,
    )
    const y = clampNumber(
      rec.y,
      65,
      PAGE_IMAGE_BOUNDS.y.min,
      PAGE_IMAGE_BOUNDS.y.max,
    )
    const width = clampNumber(
      rec.width,
      35,
      PAGE_IMAGE_BOUNDS.width.min,
      PAGE_IMAGE_BOUNDS.width.max,
    )
    const opacity = clampNumber(
      rec.opacity,
      100,
      PAGE_IMAGE_BOUNDS.opacity.min,
      PAGE_IMAGE_BOUNDS.opacity.max,
    )
    const behindText = Boolean(rec.behindText)

    result.push({
      id,
      dataUrl,
      ...(name !== undefined ? { name } : {}),
      x,
      y,
      width,
      opacity,
      behindText,
    })
  })
  return result
}

let imageSeq = 0

export function createPageImageItem(
  dataUrl: string,
  name: string | undefined,
  existingCount: number,
): PageImageItem {
  const seq = imageSeq++
  const trimmedName = name?.trim()
  return {
    id: `img-${Date.now()}-${existingCount}-${seq}`,
    dataUrl,
    ...(trimmedName ? { name: trimmedName } : {}),
    x: Math.min(60, 15 + (existingCount % 4) * 8),
    y: Math.min(75, 62 + (existingCount % 3) * 5),
    width: 35,
    opacity: 100,
    behindText: false,
  }
}

function resolveAllowedMimeType(file: File): string | null {
  const mime = (file.type || '').toLowerCase().trim()
  if (ALLOWED_MIME_TYPES.has(mime)) {
    return mime
  }
  const nameLower = (file.name || '').toLowerCase()
  for (const [ext, resolvedMime] of ALLOWED_EXTENSIONS.entries()) {
    if (nameLower.endsWith(ext)) return resolvedMime
  }
  return null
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

export async function compressPageImageFileToDataUrl(
  file: File,
  options?: { maxLongSidePx?: number; quality?: number },
): Promise<string> {
  const targetMime = resolveAllowedMimeType(file)
  if (!targetMime) {
    throw new Error('PNG / JPG / WebP 形式の画像ファイルを選択してください。')
  }

  const maxLongSidePx =
    options?.maxLongSidePx ?? DEFAULT_PAGE_IMAGE_MAX_LONG_SIDE_PX
  const quality = options?.quality ?? DEFAULT_PAGE_IMAGE_QUALITY

  const rawDataUrl = await readFileAsDataUrl(file)
  const img = await loadImageFromSrc(rawDataUrl)
  const srcW = img.naturalWidth || img.width
  const srcH = img.naturalHeight || img.height
  if (srcW <= 0 || srcH <= 0) {
    throw new Error('画像サイズを取得できませんでした。')
  }

  const longSide = Math.max(srcW, srcH)
  const ratio = Math.min(1, maxLongSidePx / longSide)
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

  const encoded =
    targetMime === 'image/png'
      ? canvas.toDataURL('image/png')
      : targetMime === 'image/webp'
        ? canvas.toDataURL('image/webp', quality)
        : canvas.toDataURL('image/jpeg', quality)

  if (ratio === 1 && encoded.length > rawDataUrl.length) {
    return rawDataUrl
  }
  return encoded
}
