import React, { useCallback, useEffect, useRef } from 'react'
import type { PageImageItem } from '../../types/bulletin'
import { clampPageImageCoord } from '../../utils/pageImages'

interface PageImageLayerProps {
  images: PageImageItem[]
  layer: 'behind' | 'front' | 'selected-handle'
  isPrint?: boolean
  selectedImageId?: string | null
  onSelectImage?: (imageId: string | null) => void
  onMoveImage?: (imageId: string, pos: { x: number; y: number }) => void
}

interface ActiveDragState {
  pointerId: number
  imageId: string
  startClientX: number
  startClientY: number
  startX: number
  startY: number
  pageWidth: number
  pageHeight: number
}

export function PageImageLayer({
  images,
  layer,
  isPrint = false,
  selectedImageId = null,
  onSelectImage,
  onMoveImage,
}: PageImageLayerProps) {
  const dragRef = useRef<ActiveDragState | null>(null)
  const onMoveImageRef = useRef(onMoveImage)
  onMoveImageRef.current = onMoveImage
  const cleanupListenersRef = useRef<(() => void) | null>(null)

  const stopDrag = useCallback(() => {
    dragRef.current = null
    cleanupListenersRef.current?.()
    cleanupListenersRef.current = null
  }, [])

  useEffect(() => {
    return () => {
      stopDrag()
    }
  }, [stopDrag])

  const filtered =
    layer === 'behind'
      ? images.filter((img) => img.behindText)
      : layer === 'front'
        ? images.filter((img) => !img.behindText)
        : isPrint
          ? []
          : images.filter((img) => img.behindText && img.id === selectedImageId)

  if (filtered.length === 0) return null

  const handlePointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    img: PageImageItem,
  ) => {
    if (isPrint) return
    if (e.button !== 0 && e.pointerType === 'mouse') return
    if (!Number.isFinite(e.clientX) || !Number.isFinite(e.clientY)) return
    e.stopPropagation()
    onSelectImage?.(img.id)

    if (!onMoveImage) return
    const pageEl = e.currentTarget.closest('.a5-page')
    if (!pageEl) return
    const rect = pageEl.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return

    try {
      e.currentTarget.setPointerCapture?.(e.pointerId)
    } catch {
      // Ignore synthetic events in tests or browsers without pointer capture
    }

    stopDrag()
    const dragState: ActiveDragState = {
      pointerId: e.pointerId,
      imageId: img.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startX: img.x,
      startY: img.y,
      pageWidth: rect.width,
      pageHeight: rect.height,
    }
    dragRef.current = dragState

    const onWindowPointerMove = (moveEvent: PointerEvent) => {
      const drag = dragRef.current
      if (!drag || moveEvent.pointerId !== drag.pointerId) return
      if (drag.pageWidth <= 0 || drag.pageHeight <= 0) return
      if (
        !Number.isFinite(moveEvent.clientX) ||
        !Number.isFinite(moveEvent.clientY)
      ) {
        return
      }
      const dxPct =
        ((moveEvent.clientX - drag.startClientX) / drag.pageWidth) * 100
      const dyPct =
        ((moveEvent.clientY - drag.startClientY) / drag.pageHeight) * 100
      onMoveImageRef.current?.(drag.imageId, {
        x: clampPageImageCoord(drag.startX + dxPct),
        y: clampPageImageCoord(drag.startY + dyPct),
      })
    }

    const onWindowPointerEnd = (endEvent: PointerEvent) => {
      const drag = dragRef.current
      if (!drag || endEvent.pointerId !== drag.pointerId) return
      stopDrag()
    }

    cleanupListenersRef.current = () => {
      window.removeEventListener('pointermove', onWindowPointerMove)
      window.removeEventListener('pointerup', onWindowPointerEnd)
      window.removeEventListener('pointercancel', onWindowPointerEnd)
    }

    window.addEventListener('pointermove', onWindowPointerMove)
    window.addEventListener('pointerup', onWindowPointerEnd)
    window.addEventListener('pointercancel', onWindowPointerEnd)
  }

  if (layer === 'selected-handle') {
    return (
      <div
        className="no-print page-image-layer-bounds"
        style={{ zIndex: 15 }}
      >
        {filtered.map((img) => (
          <div
            key={`handle-${img.id}`}
            data-page-image-handle={img.id}
            className="no-print page-image-interactive page-image-selected page-image-selection-handle pointer-events-auto"
            style={{
              position: 'absolute',
              left: `${img.x}%`,
              top: `${img.y}%`,
              width: `${img.width}%`,
              zIndex: 15,
            }}
            onPointerDown={(e) => handlePointerDown(e, img)}
            onClick={(e) => e.stopPropagation()}
            title={`${img.name || '挿入画像'}（ドラッグして移動）`}
          >
            <img
              src={img.dataUrl}
              alt=""
              aria-hidden="true"
              draggable={false}
              className="block h-auto w-full select-none opacity-0"
            />
          </div>
        ))}
      </div>
    )
  }

  const zIndex = layer === 'behind' ? 1 : 10

  return (
    <div
      className="page-image-layer-bounds"
      data-page-image-layer-bounds={layer}
      style={{ zIndex }}
    >
      {filtered.map((img) => {
        const isSelected = !isPrint && selectedImageId === img.id
        const interactiveClass = isPrint
          ? ''
          : `pointer-events-auto page-image-interactive${isSelected ? ' page-image-selected' : ''}`

        return (
          <div
            key={img.id}
            data-page-image-id={img.id}
            data-page-image-layer={img.behindText ? 'behind' : 'front'}
            className={interactiveClass || undefined}
            style={{
              position: 'absolute',
              left: `${img.x}%`,
              top: `${img.y}%`,
              width: `${img.width}%`,
              zIndex,
            }}
            onPointerDown={isPrint ? undefined : (e) => handlePointerDown(e, img)}
            onClick={isPrint ? undefined : (e) => e.stopPropagation()}
            title={
              isPrint
                ? undefined
                : `${img.name || '挿入画像'}（ドラッグして移動）`
            }
          >
            <img
              src={img.dataUrl}
              alt={img.name || '挿入画像'}
              draggable={false}
              className="block h-auto w-full select-none"
              style={{ opacity: img.opacity / 100 }}
            />
          </div>
        )
      })}
    </div>
  )
}
