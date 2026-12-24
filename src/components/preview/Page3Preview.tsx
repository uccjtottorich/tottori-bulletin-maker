import { Fragment, type Ref, useLayoutEffect, useRef, useState } from 'react'
import type {
  AnniversaryEntry,
  BulletinDocument,
  EditorSectionId,
  OfferingLabelStyle,
  Page3Data,
  PageKey,
} from '../../types/bulletin'
import {
  BASE_FONT_SIZE_PT,
  DEFAULT_OFFERING_LONG_LABEL_LETTER_SPACING_EM,
  DEFAULT_OFFERING_LONG_LABEL_SCALE_X,
  getBlockContainerStyle,
  getEffectiveBlockLayout,
  resolveOfferingLabelStyle,
  splitOfferingLabel,
} from '../../utils/autoFit'
import {
  calcFullwidthCharUnits,
  formatAnniversaryDay,
  formatFigureSpaceDate,
  formatFigureSpaceText,
  formatMeetingReportCount,
  formatOfferingAmount,
  tokenizeAnniversaryNames,
  tokenizeOfferingEntries,
} from '../../utils/textSanitize'
import { NoticeList, SectionBadge } from './Page2Preview'

interface Page3PreviewProps {
  doc: BulletinDocument
  onSelectSection?: (page: PageKey, sectionId: EditorSectionId) => void
}

const ANNIVERSARY_PER_DAY_MAX_NAMES_THRESHOLD = 3
const ANNIVERSARY_PER_DAY_TOTAL_NAMES_THRESHOLD = 12

export function shouldUsePerDayAnniversaryLayout(
  entries: ReadonlyArray<{ names: readonly string[] }>,
): boolean {
  let totalNames = 0
  for (const entry of entries) {
    if (entry.names.length >= ANNIVERSARY_PER_DAY_MAX_NAMES_THRESHOLD) {
      return true
    }
    totalNames += entry.names.length
  }
  return totalNames >= ANNIVERSARY_PER_DAY_TOTAL_NAMES_THRESHOLD
}

const CATEGORY_BODY_INDENT_CLASS = 'pl-[0.75em]'
const SECTION_BADGE_BODY_GAP = 'max(var(--page-p-gap, 2.5pt), 0.28em)'
const OFFERING_LABEL_VALUE_GAP_EM = 0.5
const OFFERING_LABEL_VALUE_GAP_CLASS = 'ml-[0.5em]'
const A5_INNER_WIDTH_MM = 148.5 - 22
const MM_PER_PT = 25.4 / 72
const OFFERING_INLINE_WIDTH_SAFETY_RATIO = 0.85

export function getOfferingInlineMaxFullwidthUnits(
  fontSizePt = BASE_FONT_SIZE_PT,
): number {
  const safePt =
    Number.isFinite(fontSizePt) && fontSizePt > 0 ? fontSizePt : BASE_FONT_SIZE_PT
  return (
    (A5_INNER_WIDTH_MM / (safePt * MM_PER_PT)) *
    OFFERING_INLINE_WIDTH_SAFETY_RATIO
  )
}

export function calcScaledOfferingInnerWidthEm(
  inner: string,
  longScaleX: number,
  longLetterSpacingEm: number,
  fontSizeEm = 1,
): number {
  const scale = longScaleX / 100
  const innerLen = Array.from(inner).length
  const raw = Math.max(
    1,
    (calcFullwidthCharUnits(inner) +
      Math.max(0, innerLen - 1) * longLetterSpacingEm) *
      fontSizeEm *
      scale,
  )
  return Math.round(raw * 10000) / 10000
}

export function getOfferingLabelDisplayUnits(
  formattedLabel: string,
  longScaleX: number,
  longLetterSpacingEm: number,
  labelStyle?: OfferingLabelStyle,
): number {
  const resolved = resolveOfferingLabelStyle(formattedLabel, labelStyle, {
    scaleX: longScaleX,
    letterSpacingEm: longLetterSpacingEm,
  })
  const split = splitOfferingLabel(formattedLabel)

  if (resolved.widthMode === 'free') {
    if (split) {
      const innerLen = Array.from(split.inner).length
      const innerUnits = Math.max(
        1,
        calcFullwidthCharUnits(split.inner) +
          Math.max(0, innerLen - 1) * resolved.letterSpacingEm,
      )
      return (
        calcFullwidthCharUnits(split.open) +
        innerUnits +
        calcFullwidthCharUnits(split.close)
      )
    }
    const len = Array.from(formattedLabel).length
    return Math.max(
      1,
      calcFullwidthCharUnits(formattedLabel) +
        Math.max(0, len - 1) * resolved.letterSpacingEm,
    )
  }

  const needsStyled =
    resolved.scaleX < 100 ||
    Math.abs(resolved.letterSpacingEm) > 1e-6 ||
    Math.abs(resolved.fontSizeEm - 1) > 1e-6
  if (!needsStyled) {
    return calcFullwidthCharUnits(formattedLabel)
  }

  if (split) {
    return (
      calcFullwidthCharUnits(split.open) +
      calcScaledOfferingInnerWidthEm(
        split.inner,
        resolved.scaleX,
        resolved.letterSpacingEm,
        resolved.fontSizeEm,
      ) +
      calcFullwidthCharUnits(split.close)
    )
  }
  const scale = resolved.scaleX / 100
  const len = Array.from(formattedLabel).length
  return Math.max(
    1,
    (calcFullwidthCharUnits(formattedLabel) +
      Math.max(0, len - 1) * resolved.letterSpacingEm) *
      resolved.fontSizeEm *
      scale,
  )
}

export function shouldUseBlockOfferingLayout(
  formattedLabel: string,
  tokens: readonly string[],
  cumulativeText = '',
  maxFullwidthUnits = getOfferingInlineMaxFullwidthUnits(),
  labelUnitsOverride?: number,
): boolean {
  const labelUnits = labelUnitsOverride ?? calcFullwidthCharUnits(formattedLabel)
  const tokensUnits =
    tokens.reduce((sum, token) => sum + calcFullwidthCharUnits(token), 0) +
    Math.max(0, tokens.length - 1)
  const cumUnits = cumulativeText ? calcFullwidthCharUnits(cumulativeText) : 0
  const bodyUnits =
    tokens.length > 0 && cumulativeText
      ? tokensUnits + 1 + cumUnits
      : tokensUnits + cumUnits
  return (
    labelUnits + OFFERING_LABEL_VALUE_GAP_EM + bodyUnits > maxFullwidthUnits
  )
}

export function BulletDot({ className = '' }: { className?: string }) {
  return (
    <span
      className={`ml-[-0.25em] mr-[-0.2em] inline-block leading-none ${className}`.trim()}
      aria-hidden="true"
    >
      ・
    </span>
  )
}

export function formatCategoryLabel(label: string): string {
  const trimmed = label.trim()
  const chars = Array.from(trimmed.replace(/[\s\u3000]+/g, ''))
  if (chars.length === 2) {
    return `（${chars[0]}　${chars[1]}）`
  }
  return `（${trimmed}）`
}

function CategorySubheading({
  label,
  className = '',
  headingRef,
}: {
  label: string
  className?: string
  headingRef?: Ref<HTMLHeadingElement>
}) {
  return (
    <h3
      ref={headingRef}
      className={`bulletin-bold m-0 leading-[1.15] font-bold tracking-[0.02em] text-neutral-900 ${className}`.trim()}
    >
      {formatCategoryLabel(label)}
    </h3>
  )
}

function OfferingCategorySubheading({
  label,
  className = '',
  headingRef,
  longScaleX,
  longLetterSpacingEm,
  labelStyle,
}: {
  label: string
  className?: string
  headingRef?: Ref<HTMLHeadingElement>
  longScaleX: number
  longLetterSpacingEm: number
  labelStyle?: OfferingLabelStyle
}) {
  const formatted = formatCategoryLabel(label)
  const resolved = resolveOfferingLabelStyle(label, labelStyle, {
    scaleX: longScaleX,
    letterSpacingEm: longLetterSpacingEm,
  })
  const headingClassName =
    `bulletin-bold m-0 leading-[1.15] font-bold tracking-[0.02em] text-neutral-900 ${className}`.trim()
  const split = splitOfferingLabel(formatted)

  if (resolved.widthMode === 'free') {
    if (Math.abs(resolved.letterSpacingEm) <= 1e-6) {
      return (
        <CategorySubheading
          label={label}
          className={className}
          headingRef={headingRef}
        />
      )
    }
    if (split) {
      return (
        <h3 ref={headingRef} className={headingClassName}>
          <span>{split.open}</span>
          <span
            data-offering-free-label-inner="true"
            style={{ letterSpacing: `${resolved.letterSpacingEm}em` }}
          >
            {split.inner}
          </span>
          <span>{split.close}</span>
        </h3>
      )
    }
    return (
      <h3 ref={headingRef} className={headingClassName}>
        <span
          data-offering-free-label-inner="true"
          style={{ letterSpacing: `${resolved.letterSpacingEm}em` }}
        >
          {formatted}
        </span>
      </h3>
    )
  }

  const needsStyledInner =
    resolved.scaleX < 100 ||
    Math.abs(resolved.letterSpacingEm) > 1e-6 ||
    Math.abs(resolved.fontSizeEm - 1) > 1e-6

  if (!needsStyledInner) {
    return (
      <CategorySubheading
        label={label}
        className={className}
        headingRef={headingRef}
      />
    )
  }

  const scale = resolved.scaleX / 100
  const innerStyle = {
    display: 'inline-block' as const,
    ...(Math.abs(resolved.fontSizeEm - 1) > 1e-6
      ? { fontSize: `${resolved.fontSizeEm}em` }
      : {}),
    transform: `scaleX(${scale})`,
    transformOrigin: 'left center',
    letterSpacing: `${resolved.letterSpacingEm}em`,
  }

  if (split) {
    const scaledInnerWidthEm = calcScaledOfferingInnerWidthEm(
      split.inner,
      resolved.scaleX,
      resolved.letterSpacingEm,
      resolved.fontSizeEm,
    )
    return (
      <h3 ref={headingRef} className={headingClassName}>
        <span>{split.open}</span>
        <span
          className="inline-block overflow-visible align-baseline whitespace-nowrap"
          style={{
            display: 'inline-block',
            width: `${scaledInnerWidthEm}em`,
          }}
        >
          <span
            data-offering-long-label-inner="true"
            className="inline-block whitespace-nowrap"
            style={innerStyle}
          >
            {split.inner}
          </span>
        </span>
        <span>{split.close}</span>
      </h3>
    )
  }

  return (
    <h3 ref={headingRef} className={headingClassName}>
      <span
        data-offering-long-label-inner="true"
        className="inline-block whitespace-nowrap"
        style={innerStyle}
      >
        {formatted}
      </span>
    </h3>
  )
}

function AnniversaryNameList({
  entryId,
  names,
}: {
  entryId: string
  names: string[]
}) {
  return (
    <>
      {names.map((name, idx) => {
        const isLong = calcFullwidthCharUnits(name) > 24
        return (
          <span
            key={`${entryId}-${idx}`}
            className={
              isLong
                ? 'min-w-0 max-w-full break-words'
                : 'whitespace-nowrap'
            }
          >
            {name}
          </span>
        )
      })}
    </>
  )
}

function AnniversaryGroup({
  categoryKey,
  label,
  entries,
}: {
  categoryKey: 'birth' | 'baptism' | 'memorial'
  label: string
  entries: AnniversaryEntry[]
}) {
  if (entries.length === 0) return null

  const parsed = entries.map((e) => {
    const formattedDay = formatAnniversaryDay(e.day)
    const dayText = formattedDay.trim() ? formattedDay : ''
    const names = tokenizeAnniversaryNames(e.names)
    return {
      id: e.id,
      dayText,
      names,
    }
  })

  const isPerDay = shouldUsePerDayAnniversaryLayout(parsed)

  return (
    <div
      data-anniversary-category={categoryKey}
      data-anniversary-layout={isPerDay ? 'per-day' : 'inline'}
      className="flex w-full flex-col"
    >
      <CategorySubheading label={label} />
      {isPerDay ? (
        <div
          className={`mt-[0.04em] grid w-full grid-cols-[auto_minmax(0,1fr)] items-baseline ${CATEGORY_BODY_INDENT_CLASS}`}
        >
          {parsed.map((item) => (
            <Fragment key={item.id}>
              <span className="flex min-w-[3em] items-baseline justify-end pr-[1em] tabular-nums whitespace-nowrap">
                {item.dayText}
              </span>
              <div className="flex min-w-0 w-full flex-wrap items-baseline gap-x-[1em]">
                <AnniversaryNameList entryId={item.id} names={item.names} />
              </div>
            </Fragment>
          ))}
        </div>
      ) : (
        <div
          className={`mt-[0.04em] flex w-full min-w-0 flex-wrap items-baseline gap-x-[1.75em] ${CATEGORY_BODY_INDENT_CLASS}`}
        >
          {parsed.map((item) => {
            const totalUnits =
              calcFullwidthCharUnits(item.dayText) +
              item.names.reduce(
                (sum, n) => sum + calcFullwidthCharUnits(n),
                0,
              ) +
              Math.max(0, item.names.length - 1) +
              (item.dayText && item.names.length > 0 ? 1 : 0)
            const keepTogether = totalUnits <= 24
            return (
              <span
                key={item.id}
                className={
                  keepTogether
                    ? 'inline-flex items-baseline whitespace-nowrap'
                    : 'inline-flex min-w-0 max-w-full flex-wrap items-baseline'
                }
              >
                {item.dayText && (
                  <span className="mr-[1em] inline-block min-w-[2em] shrink-0 text-right tabular-nums whitespace-nowrap">
                    {item.dayText}
                  </span>
                )}
                {item.names.length > 0 && (
                  <span
                    className={
                      keepTogether
                        ? 'inline-flex items-baseline gap-x-[1em]'
                        : 'inline-flex min-w-0 flex-wrap items-baseline gap-x-[1em]'
                    }
                  >
                    <AnniversaryNameList
                      entryId={item.id}
                      names={item.names}
                    />
                  </span>
                )}
              </span>
            )
          })}
        </div>
      )}
    </div>
  )
}

function OfferingRow({
  categoryKey,
  label,
  value,
  cumulative,
  fontSizePt,
  fontFamily,
  longScaleX,
  longLetterSpacingEm,
  labelStyle,
}: {
  categoryKey: string
  label: string
  value: string
  cumulative?: string
  fontSizePt: number
  fontFamily: string
  longScaleX: number
  longLetterSpacingEm: number
  labelStyle?: OfferingLabelStyle
}) {
  const isEmpty = !value.trim() && !cumulative?.trim()
  const tokens = isEmpty
    ? []
    : value
        .split(/\r?\n/)
        .flatMap((line) =>
          tokenizeOfferingEntries(line.replace(/\t+/g, '\u3000')),
        )
  const trimmedCum = isEmpty ? '' : formatOfferingAmount(cumulative ?? '').trim()
  const cumulativeText = trimmedCum ? `（累計：${trimmedCum}）` : ''
  const formattedLabel = formatCategoryLabel(label)
  const labelDisplayUnits = getOfferingLabelDisplayUnits(
    formattedLabel,
    longScaleX,
    longLetterSpacingEm,
    labelStyle,
  )
  const fallbackIsBlock = isEmpty
    ? false
    : shouldUseBlockOfferingLayout(
        formattedLabel,
        tokens,
        cumulativeText,
        getOfferingInlineMaxFullwidthUnits(fontSizePt),
        labelDisplayUnits,
      )

  const rowRef = useRef<HTMLDivElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const [isBlock, setIsBlock] = useState(fallbackIsBlock)

  useLayoutEffect(() => {
    if (isEmpty) return

    const measure = () => {
      const rowEl = rowRef.current
      const headingEl = headingRef.current
      const bodyEl = bodyRef.current
      if (!rowEl || !headingEl || !bodyEl) return

      const availablePx = rowEl.clientWidth
      if (availablePx <= 0) {
        setIsBlock((prev) => (prev !== fallbackIsBlock ? fallbackIsBlock : prev))
        return
      }

      const prevHeadingCss = headingEl.style.cssText
      const prevBodyCss = bodyEl.style.cssText

      headingEl.style.display = 'inline-block'
      headingEl.style.width = 'max-content'
      headingEl.style.whiteSpace = 'nowrap'

      bodyEl.style.display = 'inline-flex'
      bodyEl.style.flexWrap = 'nowrap'
      bodyEl.style.width = 'max-content'
      bodyEl.style.flex = 'none'
      bodyEl.style.marginLeft = '0'
      bodyEl.style.whiteSpace = 'nowrap'

      const headingPx =
        headingEl.offsetWidth > 0
          ? headingEl.offsetWidth
          : headingEl.scrollWidth
      const bodyPx = bodyEl.scrollWidth

      headingEl.style.cssText = prevHeadingCss
      bodyEl.style.cssText = prevBodyCss

      if (headingPx > 0 && bodyPx > 0) {
        const computedFontPx = Number.parseFloat(
          window.getComputedStyle(rowEl).fontSize,
        )
        const fontSizePx =
          Number.isFinite(computedFontPx) && computedFontPx > 0
            ? computedFontPx
            : fontSizePt * (96 / 72)
        const gapPx = fontSizePx * OFFERING_LABEL_VALUE_GAP_EM
        const nextIsBlock = headingPx + gapPx + bodyPx > availablePx + 0.5
        setIsBlock((prev) => (prev !== nextIsBlock ? nextIsBlock : prev))
      } else {
        setIsBlock((prev) => (prev !== fallbackIsBlock ? fallbackIsBlock : prev))
      }
    }

    measure()
    const observer =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null
    if (observer && rowRef.current) observer.observe(rowRef.current)

    let active = true
    document.fonts?.ready
      ?.then(() => {
        if (active) measure()
      })
      .catch(() => {})
    window.addEventListener('beforeprint', measure)

    return () => {
      active = false
      observer?.disconnect()
      window.removeEventListener('beforeprint', measure)
    }
  }, [
    isEmpty,
    formattedLabel,
    value,
    cumulativeText,
    fontSizePt,
    fontFamily,
    longScaleX,
    longLetterSpacingEm,
    labelStyle?.widthMode,
    labelStyle?.scaleX,
    labelStyle?.letterSpacingEm,
    fallbackIsBlock,
  ])

  if (isEmpty) return null

  const contentNodes = (
    <>
      {tokens.map((token, tokIdx) => (
        <span
          key={tokIdx}
          className={
            calcFullwidthCharUnits(token) > 24
              ? 'min-w-0 max-w-full break-words'
              : 'whitespace-nowrap'
          }
        >
          {token}
        </span>
      ))}
      {cumulativeText && (
        <span className="ml-auto shrink-0 text-right tabular-nums whitespace-nowrap">
          {cumulativeText}
        </span>
      )}
    </>
  )

  if (!isBlock) {
    return (
      <div
        ref={rowRef}
        data-offering-category={categoryKey}
        data-offering-layout="inline"
        className="flex w-full min-w-0 items-baseline"
      >
        <OfferingCategorySubheading
          label={label}
          className="shrink-0 whitespace-nowrap"
          headingRef={headingRef}
          longScaleX={longScaleX}
          longLetterSpacingEm={longLetterSpacingEm}
          labelStyle={labelStyle}
        />
        <div
          ref={bodyRef}
          data-offering-body="true"
          className={`${OFFERING_LABEL_VALUE_GAP_CLASS} flex min-w-0 flex-1 flex-wrap items-baseline gap-x-[1em]`}
        >
          {contentNodes}
        </div>
      </div>
    )
  }

  return (
    <div
      ref={rowRef}
      data-offering-category={categoryKey}
      data-offering-layout="block"
      className="flex w-full flex-col"
    >
      <OfferingCategorySubheading
        label={label}
        headingRef={headingRef}
        longScaleX={longScaleX}
        longLetterSpacingEm={longLetterSpacingEm}
        labelStyle={labelStyle}
      />
      <div className={`mt-[0.04em] w-full min-w-0 ${CATEGORY_BODY_INDENT_CLASS}`}>
        <div
          ref={bodyRef}
          data-offering-body="true"
          className="flex w-full min-w-0 flex-wrap items-baseline gap-x-[1em]"
        >
          {contentNodes}
        </div>
      </div>
    </div>
  )
}

export function hasAnniversariesContent(page3: Page3Data): boolean {
  return (
    page3.anniversaries.birth.length > 0 ||
    page3.anniversaries.baptism.length > 0 ||
    page3.anniversaries.memorial.length > 0
  )
}

export function hasOfferingsContent(page3: Page3Data): boolean {
  const o = page3.offerings
  if (
    o.worshipAmount.trim() ||
    o.monthlyAmount.trim() ||
    (o.extraAmounts ?? []).some((a) => a.label.trim() || a.amount.trim()) ||
    o.birth.trim() ||
    o.baptism.trim() ||
    o.marriage.trim() ||
    o.memorial.trim() ||
    o.thanksgiving.trim() ||
    o.designated.trim()
  ) {
    return true
  }
  return (o.specialOfferings ?? []).some(
    (sp) => sp.label.trim() || sp.names.trim() || sp.cumulative.trim(),
  )
}

export function hasMeetingReportsContent(page3: Page3Data): boolean {
  return (page3.meetingReports ?? []).some(
    (rep) => rep.dateText.trim() || rep.title.trim() || rep.count.trim(),
  )
}

interface RoutedSectionProps {
  doc: BulletinDocument
  targetPage: 'page2' | 'page3' | 'page4'
  gapClass?: string
  onSelectSection?: (page: PageKey, sectionId: EditorSectionId) => void
}

export function AnniversariesSection({
  doc,
  targetPage,
  gapClass = '',
  onSelectSection,
}: RoutedSectionProps) {
  const { anniversaries } = doc.page3
  if (!hasAnniversariesContent(doc.page3)) return null
  const interactive = Boolean(onSelectSection)

  return (
    <div
      data-section-id="p3-anniversaries"
      className={`w-full ${gapClass} ${interactive ? 'preview-interactive-block' : ''}`.trim()}
      style={
        targetPage === 'page3'
          ? getBlockContainerStyle('anniversaries')
          : undefined
      }
      title={interactive ? 'クリックして「今週の記念日」を編集' : undefined}
      onClick={
        onSelectSection
          ? (e) => {
              e.stopPropagation()
              onSelectSection('page3', 'p3-anniversaries')
            }
          : undefined
      }
    >
      {interactive && (
        <span className="preview-block-badge" aria-hidden="true">
          今週の記念日
        </span>
      )}
      <SectionBadge title="【今週の記念日】" />
      <div
        className="bulletin-p-gap flex w-full flex-col"
        style={{
          gap: 'calc(var(--page-p-gap, 2.5pt) * 0.34)',
          marginTop: SECTION_BADGE_BODY_GAP,
        }}
      >
        <AnniversaryGroup
          categoryKey="birth"
          label="誕生"
          entries={anniversaries.birth}
        />
        <AnniversaryGroup
          categoryKey="baptism"
          label="受洗"
          entries={anniversaries.baptism}
        />
        <AnniversaryGroup
          categoryKey="memorial"
          label="就眠"
          entries={anniversaries.memorial}
        />
      </div>
    </div>
  )
}

export function OfferingsSection({
  doc,
  targetPage,
  gapClass = '',
  onSelectSection,
}: RoutedSectionProps) {
  const { page3 } = doc
  const { offerings } = page3
  if (!hasOfferingsContent(page3)) return null
  const interactive = Boolean(onSelectSection)
  const effectiveFontSizePt =
    targetPage === 'page3'
      ? getEffectiveBlockLayout(doc.density.page3, 'offerings').fontSizePt
      : doc.density[targetPage].fontSizePt
  const offeringLongScaleX =
    page3.offeringLongLabelScaleX ?? DEFAULT_OFFERING_LONG_LABEL_SCALE_X
  const offeringLongLetterSpacingEm =
    page3.offeringLongLabelLetterSpacingEm ??
    DEFAULT_OFFERING_LONG_LABEL_LETTER_SPACING_EM

  const hasHeaderAmounts =
    offerings.worshipAmount.trim().length > 0 ||
    offerings.monthlyAmount.trim().length > 0

  const visibleExtraAmounts = (offerings.extraAmounts ?? []).filter(
    (a) => a.label.trim().length > 0 || a.amount.trim().length > 0,
  )

  const hasOfferingCategories =
    offerings.birth.trim().length > 0 ||
    offerings.baptism.trim().length > 0 ||
    offerings.marriage.trim().length > 0 ||
    offerings.memorial.trim().length > 0 ||
    offerings.thanksgiving.trim().length > 0 ||
    offerings.designated.trim().length > 0 ||
    (offerings.specialOfferings ?? []).some(
      (sp) => sp.names.trim().length > 0 || sp.cumulative.trim().length > 0,
    )

  return (
    <div
      data-section-id="p3-offerings"
      className={`w-full ${gapClass} ${interactive ? 'preview-interactive-block' : ''}`.trim()}
      style={
        targetPage === 'page3' ? getBlockContainerStyle('offerings') : undefined
      }
      title={interactive ? 'クリックして「献金報告」を編集' : undefined}
      onClick={
        onSelectSection
          ? (e) => {
              e.stopPropagation()
              onSelectSection('page3', 'p3-offerings')
            }
          : undefined
      }
    >
      {interactive && (
        <span className="preview-block-badge" aria-hidden="true">
          献金報告
        </span>
      )}
      <SectionBadge title="【献 金 報 告】" />
      <div
        className="bulletin-p-gap flex w-full flex-col"
        style={{
          gap: 'calc(var(--page-p-gap, 2.5pt) * 0.34)',
          marginTop: SECTION_BADGE_BODY_GAP,
        }}
      >
        {hasHeaderAmounts && (
          <div
            data-offering-header-amounts="true"
            className={`flex w-full flex-wrap items-baseline gap-x-[1.5em] tabular-nums ${
              hasOfferingCategories && visibleExtraAmounts.length === 0
                ? 'mb-[0.2em]'
                : ''
            }`.trim()}
          >
            <span className="inline-flex items-baseline whitespace-nowrap">
              <span className="bulletin-bold font-bold text-neutral-900">
                {formatCategoryLabel('礼拝')}
              </span>
              <span className={OFFERING_LABEL_VALUE_GAP_CLASS}>
                {formatOfferingAmount(offerings.worshipAmount)}
              </span>
            </span>
            <span className="inline-flex items-baseline whitespace-nowrap">
              <span className="bulletin-bold font-bold text-neutral-900">
                {formatCategoryLabel('月定')}
              </span>
              <span className={OFFERING_LABEL_VALUE_GAP_CLASS}>
                {formatOfferingAmount(offerings.monthlyAmount)}
              </span>
            </span>
          </div>
        )}

        {visibleExtraAmounts.length > 0 && (
          <div
            data-offering-extra-amounts="true"
            className={`flex w-full flex-col tabular-nums ${
              hasOfferingCategories ? 'mb-[0.2em]' : ''
            }`.trim()}
            style={{ gap: 'calc(var(--page-p-gap, 2.5pt) * 0.34)' }}
          >
            {visibleExtraAmounts.map((item) => {
              const trimmedLabel = item.label.trim()
              const formattedAmount = formatOfferingAmount(item.amount).trim()
              return (
                <div
                  key={item.id}
                  data-offering-extra-amount={item.id}
                  className="flex w-full flex-wrap items-baseline"
                >
                  {trimmedLabel && (
                    <span className="bulletin-bold font-bold text-neutral-900">
                      {formatCategoryLabel(trimmedLabel)}
                    </span>
                  )}
                  {formattedAmount && (
                    <span
                      className={trimmedLabel ? OFFERING_LABEL_VALUE_GAP_CLASS : ''}
                    >
                      {formattedAmount}
                    </span>
                  )}
                </div>
              )
            })}
          </div>
        )}

        <OfferingRow
          categoryKey="birth"
          label="誕生"
          value={offerings.birth}
          fontSizePt={effectiveFontSizePt}
          fontFamily={doc.fontFamily}
          longScaleX={offeringLongScaleX}
          longLetterSpacingEm={offeringLongLetterSpacingEm}
        />
        <OfferingRow
          categoryKey="baptism"
          label="受洗"
          value={offerings.baptism}
          fontSizePt={effectiveFontSizePt}
          fontFamily={doc.fontFamily}
          longScaleX={offeringLongScaleX}
          longLetterSpacingEm={offeringLongLetterSpacingEm}
        />
        <OfferingRow
          categoryKey="marriage"
          label="結婚"
          value={offerings.marriage}
          fontSizePt={effectiveFontSizePt}
          fontFamily={doc.fontFamily}
          longScaleX={offeringLongScaleX}
          longLetterSpacingEm={offeringLongLetterSpacingEm}
        />
        <OfferingRow
          categoryKey="memorial"
          label="就眠"
          value={offerings.memorial}
          fontSizePt={effectiveFontSizePt}
          fontFamily={doc.fontFamily}
          longScaleX={offeringLongScaleX}
          longLetterSpacingEm={offeringLongLetterSpacingEm}
        />
        <OfferingRow
          categoryKey="thanksgiving"
          label="感謝"
          value={offerings.thanksgiving}
          fontSizePt={effectiveFontSizePt}
          fontFamily={doc.fontFamily}
          longScaleX={offeringLongScaleX}
          longLetterSpacingEm={offeringLongLetterSpacingEm}
        />
        <OfferingRow
          categoryKey="designated"
          label="指定"
          value={offerings.designated}
          fontSizePt={effectiveFontSizePt}
          fontFamily={doc.fontFamily}
          longScaleX={offeringLongScaleX}
          longLetterSpacingEm={offeringLongLetterSpacingEm}
        />
        {(offerings.specialOfferings ?? []).map((sp) => (
          <OfferingRow
            key={sp.id}
            categoryKey={sp.id}
            label={sp.label.trim() || '特別'}
            value={sp.names}
            cumulative={sp.cumulative}
            fontSizePt={effectiveFontSizePt}
            fontFamily={doc.fontFamily}
            longScaleX={offeringLongScaleX}
            longLetterSpacingEm={offeringLongLetterSpacingEm}
            labelStyle={sp.labelStyle}
          />
        ))}
      </div>
    </div>
  )
}

export function MeetingReportsSection({
  doc,
  targetPage,
  gapClass = '',
  onSelectSection,
}: RoutedSectionProps) {
  const { meetingReports } = doc.page3
  if (!hasMeetingReportsContent(doc.page3)) return null
  const interactive = Boolean(onSelectSection)

  return (
    <div
      data-section-id="p3-meeting-reports"
      className={`${gapClass} ${interactive ? 'preview-interactive-block' : ''}`.trim()}
      style={
        targetPage === 'page3'
          ? getBlockContainerStyle('meetingReports')
          : undefined
      }
      title={interactive ? 'クリックして「集会報告」を編集' : undefined}
      onClick={
        onSelectSection
          ? (e) => {
              e.stopPropagation()
              onSelectSection('page3', 'p3-meeting-reports')
            }
          : undefined
      }
    >
      {interactive && (
        <span className="preview-block-badge" aria-hidden="true">
          集会報告
        </span>
      )}
      <SectionBadge title="【集 会 報 告】" />
      <div
        className="bulletin-p-gap flex flex-col"
        style={{
          gap: 'calc(var(--page-p-gap, 2.5pt) * 0.42)',
          marginTop: SECTION_BADGE_BODY_GAP,
        }}
      >
        {meetingReports.map((rep) => {
          const trimmedDate = rep.dateText.trim()
          return (
            <div
              key={rep.id}
              className="grid grid-cols-[7.6em_1fr_3.6em] items-baseline gap-x-1.5"
            >
              <div className="tabular-nums whitespace-nowrap">
                {rep.sameAsAbove ? (
                  <span className="inline-block w-full text-center">〃</span>
                ) : trimmedDate ? (
                  <>
                    <BulletDot />
                    {formatFigureSpaceDate(trimmedDate)}
                  </>
                ) : null}
              </div>
              <div className="min-w-0">{formatFigureSpaceText(rep.title)}</div>
              <div className="text-right tabular-nums whitespace-nowrap">
                {formatMeetingReportCount(rep.count)}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function Page3Preview({ doc, onSelectSection }: Page3PreviewProps) {
  const { notices, page3 } = doc
  const page2HasNotices = notices.some((n) => n.page === 2)
  const page3Notices = notices.filter((n) => n.page === 3)
  const interactive = Boolean(onSelectSection)

  const renderBadge = (label: string) =>
    interactive ? (
      <span className="preview-block-badge" aria-hidden="true">
        {label}
      </span>
    ) : null

  const showPage3Notices = page3Notices.length > 0
  const showAnniversariesOn3 =
    (page3.anniversariesPage ?? 3) === 3 && hasAnniversariesContent(page3)
  const showOfferingsOn3 =
    (page3.offeringsPage ?? 3) === 3 && hasOfferingsContent(page3)
  const showMeetingReportsOn3 =
    (page3.meetingReportsPage ?? 3) === 3 && hasMeetingReportsContent(page3)

  const hasBeforeAnniversaries = showPage3Notices
  const hasBeforeOfferings = showPage3Notices || showAnniversariesOn3
  const hasBeforeMeetingReports =
    showPage3Notices || showAnniversariesOn3 || showOfferingsOn3

  return (
    <div className="flex flex-col text-neutral-900">
      {/* お知らせ（後半） */}
      {showPage3Notices && (
        <div
          className={interactive ? 'preview-interactive-block' : undefined}
          style={getBlockContainerStyle('notices')}
          title={interactive ? 'クリックして「お知らせ（後半）」を編集' : undefined}
          onClick={
            onSelectSection
              ? (e) => {
                  e.stopPropagation()
                  onSelectSection('page3', 'p3-notices')
                }
              : undefined
          }
        >
          {renderBadge('お知らせ（後半）')}
          {!page2HasNotices && <SectionBadge title="【お 知 ら せ】" />}
          <div
            className={!page2HasNotices ? 'bulletin-p-gap' : undefined}
            style={
              !page2HasNotices ? { marginTop: SECTION_BADGE_BODY_GAP } : undefined
            }
          >
            <NoticeList notices={page3Notices} />
          </div>
        </div>
      )}

      {/* 今週の記念日 */}
      {showAnniversariesOn3 && (
        <AnniversariesSection
          doc={doc}
          targetPage="page3"
          gapClass={hasBeforeAnniversaries ? 'bulletin-chapter-gap' : ''}
          onSelectSection={onSelectSection}
        />
      )}

      {/* 献金報告 */}
      {showOfferingsOn3 && (
        <OfferingsSection
          doc={doc}
          targetPage="page3"
          gapClass={hasBeforeOfferings ? 'bulletin-chapter-gap' : ''}
          onSelectSection={onSelectSection}
        />
      )}

      {/* 集会報告 */}
      {showMeetingReportsOn3 && (
        <MeetingReportsSection
          doc={doc}
          targetPage="page3"
          gapClass={hasBeforeMeetingReports ? 'bulletin-chapter-gap' : ''}
          onSelectSection={onSelectSection}
        />
      )}
    </div>
  )
}
