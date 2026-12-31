import React, { useRef, useState } from 'react'
import { ImagePlus, Loader2, Trash2 } from 'lucide-react'
import type { EditorSectionId, PageImageItem } from '../../types/bulletin'
import {
  compressPageImageFileToDataUrl,
  createPageImageItem,
  PAGE_IMAGE_BOUNDS,
} from '../../utils/pageImages'
import { EditorSection } from './EditorMenu'

interface PageImagesSectionProps {
  pageKey: 'page2' | 'page3'
  sectionId: Extract<EditorSectionId, 'p2-images' | 'p3-images'>
  images: PageImageItem[]
  selectedImageId?: string | null
  onSelectImage?: (imageId: string | null) => void
  onChangeImages: (next: PageImageItem[]) => void
  highlighted?: boolean
  onToast?: (message: string, tone?: 'info' | 'error') => void
}

interface ImageSliderRowProps {
  label: string
  ariaLabel: string
  value: number
  min: number
  max: number
  step: number
  displayValue: string
  onChange: (value: number) => void
}

function ImageSliderRow({
  label,
  ariaLabel,
  value,
  min,
  max,
  step,
  displayValue,
  onChange,
}: ImageSliderRowProps) {
  return (
    <label className="grid grid-cols-[6rem_1fr_3.4rem] items-center gap-2 text-[11px] text-slate-600">
      <span className="truncate font-medium">{label}</span>
      <input
        type="range"
        aria-label={ariaLabel}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1.5 w-full cursor-pointer accent-indigo-600"
      />
      <span className="text-right font-mono text-[10px] tabular-nums text-slate-700">
        {displayValue}
      </span>
    </label>
  )
}

export function PageImagesSection({
  pageKey,
  sectionId,
  images,
  selectedImageId = null,
  onSelectImage,
  onChangeImages,
  highlighted = false,
  onToast,
}: PageImagesSectionProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const pageLabel = pageKey === 'page2' ? '2面' : '3面'

  const handleFilesSelected = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const fileList = e.target.files
    if (!fileList || fileList.length === 0) return
    const files = Array.from(fileList)
    e.target.value = ''

    setUploading(true)
    try {
      const added: PageImageItem[] = []
      const errors: string[] = []

      for (const file of files) {
        try {
          const dataUrl = await compressPageImageFileToDataUrl(file)
          added.push(
            createPageImageItem(dataUrl, file.name, images.length + added.length),
          )
        } catch (err) {
          errors.push(
            err instanceof Error
              ? `${file.name}: ${err.message}`
              : `${file.name}: 画像の読み込みに失敗しました。`,
          )
        }
      }

      if (added.length > 0) {
        onChangeImages([...images, ...added])
        onSelectImage?.(added[added.length - 1].id)
      }

      if (errors.length > 0) {
        onToast?.(errors.join(' / '), 'error')
      }
    } finally {
      setUploading(false)
    }
  }

  const updateItem = (id: string, patch: Partial<PageImageItem>) => {
    onChangeImages(
      images.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    )
  }

  const removeItem = (id: string) => {
    onChangeImages(images.filter((item) => item.id !== id))
    if (selectedImageId === id) {
      onSelectImage?.(null)
    }
  }

  return (
    <EditorSection
      sectionId={sectionId}
      className={`rounded-lg border border-slate-200 bg-white p-3.5 shadow-2xs ${
        highlighted ? 'editor-section-highlight' : ''
      }`}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5">
            <h3 className="text-sm font-bold text-slate-800">
              挿入画像（フリー配置）
            </h3>
            <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700 ring-1 ring-indigo-200">
              {pageLabel}
            </span>
            <span className="text-[11px] font-medium text-slate-500 tabular-nums">
              {images.length}枚
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-slate-500">
            余白にイラスト・写真・QRコード等を自由に配置できます（PNG / JPG / WebP・自動圧縮）。プレビュー上でドラッグ移動も可能です。
          </p>
        </div>

        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            multiple
            onChange={handleFilesSelected}
            className="sr-only"
            aria-label={`${pageLabel}の挿入画像ファイルを選択`}
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-indigo-600 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-wait disabled:opacity-60"
          >
            {uploading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <ImagePlus className="h-3.5 w-3.5" />
            )}
            <span>{uploading ? '圧縮中...' : '画像を追加'}</span>
          </button>
        </div>
      </div>

      {images.length === 0 ? (
        <div className="rounded-md border border-dashed border-slate-300 bg-slate-50/70 px-3 py-4 text-center text-xs text-slate-500">
          挿入画像はありません。「画像を追加」からPNG・JPG・WebP画像を追加してください。
        </div>
      ) : (
        <div className="space-y-3">
          {images.map((item, idx) => {
            const isSelected = selectedImageId === item.id
            const itemLabel = item.name || `画像 #${idx + 1}`

            return (
              <div
                key={item.id}
                data-page-image-card={item.id}
                onClick={() => onSelectImage?.(item.id)}
                className={`rounded-lg border p-2.5 transition ${
                  isSelected
                    ? 'border-indigo-400 bg-indigo-50/40 ring-1 ring-indigo-300'
                    : 'border-slate-200 bg-slate-50/60 hover:border-slate-300'
                }`}
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <img
                      src={item.dataUrl}
                      alt={itemLabel}
                      className="h-9 w-9 shrink-0 rounded border border-slate-200 bg-white object-contain"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="shrink-0 rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-bold text-slate-700">
                          #{idx + 1}
                        </span>
                        <span
                          className="truncate text-xs font-semibold text-slate-800"
                          title={itemLabel}
                        >
                          {itemLabel}
                        </span>
                        <span
                          className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                            item.behindText
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-sky-100 text-sky-800'
                          }`}
                        >
                          {item.behindText ? '背面' : '前面'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      removeItem(item.id)
                    }}
                    aria-label={`${itemLabel}を削除`}
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-red-200 bg-white px-2 py-1 text-[11px] font-semibold text-red-600 transition hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>削除</span>
                  </button>
                </div>

                <div className="space-y-1.5">
                  <ImageSliderRow
                    label="位置 X（%）"
                    ariaLabel={`画像 #${idx + 1} 位置 X（%）`}
                    value={item.x}
                    min={PAGE_IMAGE_BOUNDS.x.min}
                    max={PAGE_IMAGE_BOUNDS.x.max}
                    step={PAGE_IMAGE_BOUNDS.x.step}
                    displayValue={`${item.x.toFixed(1)}%`}
                    onChange={(x) => updateItem(item.id, { x })}
                  />
                  <ImageSliderRow
                    label="位置 Y（%）"
                    ariaLabel={`画像 #${idx + 1} 位置 Y（%）`}
                    value={item.y}
                    min={PAGE_IMAGE_BOUNDS.y.min}
                    max={PAGE_IMAGE_BOUNDS.y.max}
                    step={PAGE_IMAGE_BOUNDS.y.step}
                    displayValue={`${item.y.toFixed(1)}%`}
                    onChange={(y) => updateItem(item.id, { y })}
                  />
                  <ImageSliderRow
                    label="幅・サイズ（%）"
                    ariaLabel={`画像 #${idx + 1} 幅・サイズ（%）`}
                    value={item.width}
                    min={PAGE_IMAGE_BOUNDS.width.min}
                    max={PAGE_IMAGE_BOUNDS.width.max}
                    step={PAGE_IMAGE_BOUNDS.width.step}
                    displayValue={`${item.width}%`}
                    onChange={(width) => updateItem(item.id, { width })}
                  />
                  <ImageSliderRow
                    label="不透明度（%）"
                    ariaLabel={`画像 #${idx + 1} 不透明度（%）`}
                    value={item.opacity}
                    min={PAGE_IMAGE_BOUNDS.opacity.min}
                    max={PAGE_IMAGE_BOUNDS.opacity.max}
                    step={PAGE_IMAGE_BOUNDS.opacity.step}
                    displayValue={`${item.opacity}%`}
                    onChange={(opacity) => updateItem(item.id, { opacity })}
                  />
                </div>

                <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={item.behindText}
                    onChange={(e) =>
                      updateItem(item.id, { behindText: e.target.checked })
                    }
                    className="accent-indigo-600"
                  />
                  <span className="font-medium">テキストの背面</span>
                </label>
              </div>
            )
          })}
        </div>
      )}
    </EditorSection>
  )
}
