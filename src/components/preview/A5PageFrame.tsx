import React, { useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import { AlertTriangle } from 'lucide-react'
import type {
  PageDensitySettings,
  PageImageItem,
  PageKey,
  PageMeasurement,
} from '../../types/bulletin'
import { getBlockStyleVars, measurePageElements } from '../../utils/autoFit'
import type { FontOption } from '../../utils/fonts'
import { PageImageLayer } from './PageImageLayer'

export interface PageDOMRefs {
  pageEl: HTMLDivElement
  contentBoxEl: HTMLDivElement
  contentFlowEl: HTMLDivElement
}

interface A5PageFrameProps {
  pageKey: PageKey
  density: PageDensitySettings
  fontOption: FontOption
  measurement?: PageMeasurement
  isPrint?: boolean
  onRegisterRefs?: (pageKey: PageKey, refs: PageDOMRefs | null) => void
  onMeasure?: (pageKey: PageKey, measurement: PageMeasurement) => void
  pageImages?: PageImageItem[]
  selectedImageId?: string | null
  onSelectImage?: (imageId: string | null) => void
  onMoveImage?: (imageId: string, pos: { x: number; y: number }) => void
  children: React.ReactNode
}

export function A5PageFrame({
  pageKey,
  density,
  fontOption,
  measurement,
  isPrint = false,
  onRegisterRefs,
  onMeasure,
  pageImages,
  selectedImageId = null,
  onSelectImage,
  onMoveImage,
  children,
}: A5PageFrameProps) {
  const pageRef = useRef<HTMLDivElement>(null)
  const contentBoxRef = useRef<HTMLDivElement>(null)
  const contentFlowRef = useRef<HTMLDivElement>(null)
  const latestMeasurementRef = useRef<PageMeasurement | undefined>(measurement)
  latestMeasurementRef.current = measurement

  const runMeasure = useCallback(() => {
    if (isPrint || !onMeasure) return
    const box = contentBoxRef.current
    const flow = contentFlowRef.current
    if (!box || !flow || box.clientHeight <= 0) return
    const next = measurePageElements(box, flow)
    const prev = latestMeasurementRef.current
    if (
      prev &&
      prev.usedHeight === next.usedHeight &&
      prev.availableHeight === next.availableHeight &&
      prev.overflowPx === next.overflowPx &&
      prev.isOverflowing === next.isOverflowing &&
      Math.abs(prev.occupancy - next.occupancy) < 1e-4
    ) {
      return
    }
    latestMeasurementRef.current = next
    onMeasure(pageKey, next)
  }, [isPrint, onMeasure, pageKey])

  useEffect(() => {
    if (isPrint || !onRegisterRefs) return
    const pageEl = pageRef.current
    const contentBoxEl = contentBoxRef.current
    const contentFlowEl = contentFlowRef.current
    if (pageEl && contentBoxEl && contentFlowEl) {
      onRegisterRefs(pageKey, { pageEl, contentBoxEl, contentFlowEl })
    }
    return () => {
      onRegisterRefs(pageKey, null)
    }
  }, [isPrint, onRegisterRefs, pageKey])

  useLayoutEffect(() => {
    runMeasure()
  })

  useEffect(() => {
    if (isPrint) return
    const flow = contentFlowRef.current
    const box = contentBoxRef.current
    if (!flow || !box) return

    let rafId: number | null = null
    const scheduleMeasure = () => {
      if (rafId !== null) return
      rafId = window.requestAnimationFrame(() => {
        rafId = null
        runMeasure()
      })
    }

    const ro = new ResizeObserver(scheduleMeasure)
    ro.observe(flow)
    ro.observe(box)

    let active = true
    const fontSet = document.fonts
    const handleFontsDone = () => {
      if (active) runMeasure()
    }

    if (fontSet?.ready) {
      fontSet.ready.then(handleFontsDone).catch(() => {})
    }
    if (fontSet && typeof fontSet.addEventListener === 'function') {
      fontSet.addEventListener('loadingdone', handleFontsDone)
    }

    return () => {
      active = false
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId)
        rafId = null
      }
      ro.disconnect()
      if (fontSet && typeof fontSet.removeEventListener === 'function') {
        fontSet.removeEventListener('loadingdone', handleFontsDone)
      }
    }
  }, [isPrint, runMeasure])

  const style = {
    '--bulletin-font': fontOption.cssFamily,
    '--bulletin-font-regular': fontOption.cssFamily,
    '--bulletin-font-bold': fontOption.cssBoldFamily,
    '--page-font-size': `${density.fontSizePt}pt`,
    '--page-line-height': `${density.lineHeight}`,
    '--page-p-gap': `${density.paragraphSpacingPt}pt`,
    '--page-sec-gap': `${density.sectionSpacingPt}pt`,
    ...getBlockStyleVars(pageKey, density),
  } as React.CSSProperties

  const isOverflow = !isPrint && Boolean(measurement?.isOverflowing)
  const hasPageImages = Boolean(pageImages && pageImages.length > 0)

  return (
    <div
      ref={pageRef}
      className={`a5-page ${isOverflow ? 'ring-2 ring-red-500' : ''}`}
      style={style}
      data-page={pageKey}
      data-separate-bold={fontOption.useSeparateBoldFace ? 'true' : 'false'}
      onClick={
        !isPrint && selectedImageId
          ? () => onSelectImage?.(null)
          : undefined
      }
    >
      {hasPageImages && pageImages && (
        <PageImageLayer
          images={pageImages}
          layer="behind"
          isPrint={isPrint}
          selectedImageId={selectedImageId}
          onSelectImage={onSelectImage}
          onMoveImage={onMoveImage}
        />
      )}

      <div
        ref={contentBoxRef}
        className="pointer-events-none relative z-[2] h-full w-full overflow-hidden"
      >
        <div ref={contentFlowRef} className="pointer-events-auto flex flex-col">
          {children}
        </div>
      </div>

      {hasPageImages && pageImages && (
        <>
          <PageImageLayer
            images={pageImages}
            layer="front"
            isPrint={isPrint}
            selectedImageId={selectedImageId}
            onSelectImage={onSelectImage}
            onMoveImage={onMoveImage}
          />
          {!isPrint && (
            <PageImageLayer
              images={pageImages}
              layer="selected-handle"
              isPrint={false}
              selectedImageId={selectedImageId}
              onSelectImage={onSelectImage}
              onMoveImage={onMoveImage}
            />
          )}
        </>
      )}

      {isOverflow && measurement && (
        <div className="no-print pointer-events-none absolute inset-x-0 bottom-0 z-30 flex items-center justify-center gap-1.5 border-t-2 border-red-500 bg-red-600/95 px-2 py-1 text-[10pt] font-bold text-white shadow-md">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          <span>
            ページ溢れ（{Math.round(measurement.occupancy * 100)}% / 超過{' '}
            {Math.round(measurement.overflowPx)}px）— 自動調整または調整が必要です
          </span>
        </div>
      )}
    </div>
  )
}
