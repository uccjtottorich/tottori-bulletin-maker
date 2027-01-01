import { Fragment, useLayoutEffect, useRef, useSyncExternalStore } from 'react'
import churchIllustration from '../../assets/church-illustration.jpg'
import type {
  BulletinDocument,
  EditorSectionId,
  FontFamilyKey,
  LeaderLineStyle,
  PageKey,
} from '../../types/bulletin'
import {
  cleanWorshipLabel,
  DEFAULT_SERVICE_TITLE_STYLE,
  getBlockContainerStyle,
  getEffectiveBlockLayout,
  getEffectiveLongLabelStyle,
  getServiceTitleInlineStyle,
  normalizeBottomNoteOffsetY,
} from '../../utils/autoFit'
import {
  normalizeChurchHeaderLayout,
  normalizeCustomIllustrationDataUrl,
} from '../../utils/churchHeaderLayout'
import { getFontOption } from '../../utils/fonts'
import {
  buildOrderContentFitCacheKey,
  computeOrderContentAutoFit,
  computeOrderContentAutoFitByEm,
  getCachedOrderContentFit,
  getOrderContentEffectiveWidthEm,
  measureOffscreenOrderContentAutoFit,
  ORDER_CONTENT_RIGHT_GAP_EM,
  setCachedOrderContentFit,
  subscribeOrderContentFit,
  TRAILING_LEADER_RESERVE_PX,
} from '../../utils/orderContentAutoFit'
import {
  buildOrderRoleFitCacheKey,
  classifyOrderRole,
  computeOrderRoleAutoFit,
  computeOrderRoleAutoFitByEm,
  getCachedOrderRoleFit,
  measureOffscreenOrderRoleAutoFit,
  setCachedOrderRoleFit,
  subscribeOrderRoleFit,
} from '../../utils/orderRoleAutoFit'
import { appendPageLabel } from '../../utils/scripturePage'
import {
  formatFullwidthJapaneseDate,
  formatIssueNumber,
  formatWorshipNumerals,
} from '../../utils/textSanitize'
import {
  buildOrderOfWorshipRows,
  hasCommunionOrderItem,
} from '../../utils/worshipOrder'

interface Page1PreviewProps {
  doc: BulletinDocument
  onSelectSection?: (page: PageKey, sectionId: EditorSectionId) => void
}

/**
 * Renders Japanese labels with evenly distributed character spacing so vertical
 * left/right column edges align cleanly across all rows without overflowing
 * into neighboring columns.
 */
export function JustifiedLabel({
  text,
  className = '',
}: {
  text: string
  className?: string
}) {
  const chars = Array.from(text.replace(/[\s\u3000]+/g, ''))
  if (chars.length === 0) return <span className={className} />
  if (chars.length === 1) {
    return (
      <span className={`inline-flex justify-center ${className}`}>
        {chars[0]}
      </span>
    )
  }

  return (
    <span
      className={`inline-flex items-baseline justify-between whitespace-nowrap ${className}`}
    >
      {chars.map((ch, idx) => (
        <span key={idx}>{ch}</span>
      ))}
    </span>
  )
}

function getLeaderBorderClass(style: LeaderLineStyle): string {
  return style === 'dotted'
    ? 'border-dotted border-neutral-500'
    : 'border-solid border-neutral-400'
}

function TrailingLeaderLine({ style }: { style: LeaderLineStyle }) {
  if (style === 'none') return null

  return (
    <span
      aria-hidden="true"
      className={`mx-[3px] min-w-[6px] flex-1 self-center border-t-[0.75px] ${getLeaderBorderClass(style)}`}
    />
  )
}

function FittedRoleCell({
  rowKey,
  text,
  fontSizeScale,
  fontFamily,
  cssFontFamily,
  fontSizePt,
}: {
  rowKey: string
  text: string
  fontSizeScale: number
  fontFamily: FontFamilyKey
  cssFontFamily: string
  fontSizePt: number
}) {
  const boxRef = useRef<HTMLSpanElement>(null)
  const textRef = useRef<HTMLSpanElement>(null)
  const cacheKey = buildOrderRoleFitCacheKey({
    fontFamily,
    fontSizePt,
    fontSizeScale,
    text,
  })

  const cached = useSyncExternalStore(
    (onStoreChange) => subscribeOrderRoleFit(cacheKey, onStoreChange),
    () => getCachedOrderRoleFit(cacheKey),
    () => getCachedOrderRoleFit(cacheKey),
  )

  useLayoutEffect(() => {
    const measure = () => {
      const boxEl = boxRef.current
      const textEl = textRef.current
      if (boxEl && textEl && boxEl.clientWidth > 0) {
        const prevCssText = textEl.style.cssText
        textEl.style.display = 'inline-block'
        textEl.style.whiteSpace = 'nowrap'
        textEl.style.transform = 'none'
        textEl.style.fontSize = fontSizeScale < 1 ? `${fontSizeScale}em` : ''

        const boxRect = boxEl.getBoundingClientRect()
        const textRect = textEl.getBoundingClientRect()
        let availablePx = 0
        let naturalPx = 0
        if (boxRect.width > 0 && textRect.width > 0) {
          availablePx = boxRect.width
          naturalPx = textRect.width
        } else if (textEl.scrollWidth > 0) {
          availablePx = boxEl.clientWidth
          naturalPx = textEl.scrollWidth
        }

        textEl.style.cssText = prevCssText

        if (availablePx > 0 && naturalPx > 0) {
          const result = computeOrderRoleAutoFit(
            naturalPx,
            availablePx,
            fontSizeScale,
            { tolerance: 0.5 },
          )
          setCachedOrderRoleFit(cacheKey, result)
        }
      } else if (!getCachedOrderRoleFit(cacheKey)) {
        const offscreen = measureOffscreenOrderRoleAutoFit({
          text,
          cssFontFamily,
          fontSizePt,
          fontSizeScale,
        })
        if (offscreen) {
          setCachedOrderRoleFit(cacheKey, offscreen)
        }
      }
    }

    measure()
    const boxEl = boxRef.current
    const observer =
      boxEl && typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(measure)
        : null
    if (observer && boxEl) observer.observe(boxEl)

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
  }, [cacheKey, cssFontFamily, fontSizePt, fontSizeScale, text])

  const fit = cached ?? computeOrderRoleAutoFitByEm(text, fontSizeScale)

  return (
    <span
      ref={boxRef}
      data-order-role-box={rowKey}
      data-order-role-mode={fontSizeScale < 1 ? 'fit-5plus' : 'fit-4'}
      className="inline-flex w-[3.5em] shrink-0 items-center justify-end whitespace-nowrap"
    >
      <span
        ref={textRef}
        data-order-role-text={rowKey}
        className="inline-block shrink-0 whitespace-nowrap"
        style={{
          ...(fit.fontSizeScale < 1
            ? { fontSize: `${fit.fontSizeScale}em` }
            : {}),
          ...(fit.scaleX < 1
            ? {
                transformOrigin: 'right center',
                transform: `scaleX(${fit.scaleX.toFixed(4)})`,
              }
            : {}),
        }}
      >
        {text}
      </span>
    </span>
  )
}

function RoleCell({
  rowKey,
  role,
  fontFamily,
  cssFontFamily,
  fontSizePt,
}: {
  rowKey: string
  role: string
  fontFamily: FontFamilyKey
  cssFontFamily: string
  fontSizePt: number
}) {
  const classification = classifyOrderRole(role)
  if (classification.kind === 'empty') {
    return (
      <span
        data-order-role-text={rowKey}
        data-order-role-mode="empty"
        className="inline-block w-[3.5em]"
      />
    )
  }
  if (classification.kind === 'repeat') {
    return (
      <span
        data-order-role-text={rowKey}
        data-order-role-mode="repeat"
        className="inline-block w-[3.5em] text-center"
      >
        〃
      </span>
    )
  }
  if (classification.kind === 'single' || classification.kind === 'justified') {
    return (
      <span
        data-order-role-mode={classification.kind}
        className="inline-flex w-[3.5em] items-center"
      >
        <JustifiedLabel text={classification.text} className="w-[3.5em]" />
      </span>
    )
  }
  return (
    <FittedRoleCell
      rowKey={rowKey}
      text={classification.text}
      fontSizeScale={classification.fontSizeScale}
      fontFamily={fontFamily}
      cssFontFamily={cssFontFamily}
      fontSizePt={fontSizePt}
    />
  )
}

function OrderContentColumn({
  rowKey,
  displayContent,
  fontFamily,
  cssFontFamily,
  fontSizePt,
  fontSizeOffsetPt,
  leaderStyle,
  hasLeader,
}: {
  rowKey: string
  displayContent: string
  fontFamily: FontFamilyKey
  cssFontFamily: string
  fontSizePt: number
  fontSizeOffsetPt: number
  leaderStyle: LeaderLineStyle
  hasLeader: boolean
}) {
  const boxRef = useRef<HTMLDivElement>(null)
  const textRef = useRef<HTMLSpanElement>(null)
  const hasTrailingLeader = hasLeader && leaderStyle !== 'none'
  const effectiveFontSizePt = Math.max(4, fontSizePt + fontSizeOffsetPt)
  const cacheKey = buildOrderContentFitCacheKey({
    fontFamily,
    fontSizePt: effectiveFontSizePt,
    hasTrailingLeader,
    text: displayContent,
  })

  const cached = useSyncExternalStore(
    (onStoreChange) => subscribeOrderContentFit(cacheKey, onStoreChange),
    () => getCachedOrderContentFit(cacheKey),
    () => getCachedOrderContentFit(cacheKey),
  )

  useLayoutEffect(() => {
    const measure = () => {
      const boxEl = boxRef.current
      const textEl = textRef.current
      if (boxEl && textEl && boxEl.clientWidth > 0) {
        const boxStyle = window.getComputedStyle(boxEl)
        const rowEmPx = fontSizePt * (96 / 72)
        const padLeft = parseFloat(boxStyle.paddingLeft) || 0
        const rawPadRight = boxStyle.paddingRight
        let padRightPx = rawPadRight.endsWith('em')
          ? (parseFloat(rawPadRight) || 0) * rowEmPx
          : parseFloat(rawPadRight) || 0
        if (padRightPx <= 0) {
          padRightPx = ORDER_CONTENT_RIGHT_GAP_EM * rowEmPx
        }
        const leaderReservePx = hasTrailingLeader
          ? TRAILING_LEADER_RESERVE_PX
          : 0
        const availablePx =
          boxEl.clientWidth - padLeft - padRightPx - leaderReservePx

        const prevCssText = textEl.style.cssText
        textEl.style.display = 'inline-block'
        textEl.style.whiteSpace = 'nowrap'
        textEl.style.maxWidth = 'none'
        textEl.style.width = 'auto'
        textEl.style.transform = 'none'
        textEl.style.letterSpacing = ''

        if (textEl.scrollWidth > 0 && availablePx > 0) {
          const result = computeOrderContentAutoFit(
            displayContent,
            availablePx,
            (ls) => {
              textEl.style.letterSpacing =
                ls === 0 ? '' : `${ls.toFixed(2)}em`
              return textEl.scrollWidth
            },
            { tolerance: 0.5 },
          )
          textEl.style.cssText = prevCssText
          setCachedOrderContentFit(cacheKey, result)
        } else {
          textEl.style.cssText = prevCssText
        }
      } else if (!getCachedOrderContentFit(cacheKey)) {
        const offscreen = measureOffscreenOrderContentAutoFit({
          text: displayContent,
          cssFontFamily,
          fontSizePt: effectiveFontSizePt,
          hasTrailingLeader,
        })
        if (offscreen) {
          setCachedOrderContentFit(cacheKey, offscreen)
        }
      }
    }

    measure()
    const boxEl = boxRef.current
    const observer =
      boxEl && typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(measure)
        : null
    if (observer && boxEl) observer.observe(boxEl)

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
    cacheKey,
    cssFontFamily,
    displayContent,
    effectiveFontSizePt,
    hasTrailingLeader,
  ])

  const fit =
    cached ??
    computeOrderContentAutoFitByEm(
      displayContent,
      getOrderContentEffectiveWidthEm(effectiveFontSizePt, {
        hasTrailingLeader,
      }),
    )

  const inlineStyle = fit.isAutoFitted
    ? {
        display: 'inline-block' as const,
        whiteSpace: 'nowrap' as const,
        ...(fit.letterSpacingEm < 0
          ? { letterSpacing: `${fit.letterSpacingEm.toFixed(2)}em` }
          : {}),
        ...(fit.scaleX < 1
          ? {
              maxWidth: '100%',
              transformOrigin: 'left center',
              transform: `scaleX(${fit.scaleX.toFixed(4)})`,
            }
          : {}),
        ...(fontSizeOffsetPt !== 0
          ? { fontSize: `calc(1em + ${fontSizeOffsetPt}pt)` }
          : {}),
      }
    : fontSizeOffsetPt !== 0
      ? { fontSize: `calc(1em + ${fontSizeOffsetPt}pt)` }
      : undefined

  return (
    <div
      ref={boxRef}
      data-order-content-col={rowKey}
      className="flex w-full min-w-0 flex-1 items-center pr-[1em]"
    >
      <div className="bulletin-order-content-clip flex min-w-0 flex-1 items-center">
        <span
          ref={textRef}
          data-order-content-text={rowKey}
          className="min-w-0 text-left leading-snug"
          style={inlineStyle}
        >
          {displayContent}
        </span>
        {hasLeader && <TrailingLeaderLine style={leaderStyle} />}
      </div>
    </div>
  )
}

export function Page1Preview({ doc, onSelectSection }: Page1PreviewProps) {
  const { churchHeader, page1, issueNumber, date } = doc
  const leaderStyle = page1.leaderLineStyle ?? 'none'
  const showCommunionServers = hasCommunionOrderItem(page1)
  const interactive = Boolean(onSelectSection)
  const bottomNoteOffsetY = normalizeBottomNoteOffsetY(page1.bottomNoteOffsetY)
  const headerLayout = normalizeChurchHeaderLayout(churchHeader.layout)
  const illustrationSrc =
    normalizeCustomIllustrationDataUrl(churchHeader.customIllustrationDataUrl) ||
    churchIllustration
  const {
    illustration: illusLayout,
    bulletinTitle: titleLayout,
    denomination: denomLayout,
    churchName: churchNameLayout,
    infoBlock: infoLayout,
  } = headerLayout

  const selectProps = (sectionId: EditorSectionId, label: string) =>
    onSelectSection
      ? {
          className: 'preview-interactive-block',
          title: `クリックして「${label}」を編集`,
          onClick: (e: React.MouseEvent) => {
            e.stopPropagation()
            onSelectSection('page1', sectionId)
          },
        }
      : {}

  const renderBadge = (label: string) =>
    interactive ? (
      <span className="preview-block-badge" aria-hidden="true">
        {label}
      </span>
    ) : null

  const rows = buildOrderOfWorshipRows(page1)
  const orderFontSizePt = getEffectiveBlockLayout(
    doc.density.page1,
    'orderOfWorship',
  ).fontSizePt
  const fontOption = getFontOption(doc.fontFamily)
  const scriptureStyle = page1.scriptureStyle ?? DEFAULT_SERVICE_TITLE_STYLE
  const hasManualScriptureHorizontal =
    scriptureStyle.scaleX !== 100 ||
    Math.abs(scriptureStyle.letterSpacingEm) > 1e-6

  return (
    <div className="flex flex-col text-neutral-900">
      {/* Top Church Header + Issue Banner (matches sample_outer.png) */}
      <div
        className={`relative flex flex-col justify-between ${churchHeader.showIllustration ? 'min-h-[39mm]' : 'min-h-[31mm]'}`}
      >
        {churchHeader.showIllustration && (
          <div
            data-testid="church-illustration-layer"
            className="pointer-events-none absolute top-0 left-0 z-0"
          >
            <img
              src={illustrationSrc}
              alt="教会イラスト"
              className="block w-auto max-w-none object-contain mix-blend-multiply contrast-[1.22] brightness-[1.03]"
              style={{
                height: `${(39 * illusLayout.scale) / 100}mm`,
                ...(illusLayout.offsetX !== 0 || illusLayout.offsetY !== 0
                  ? {
                      transform: `translate(${illusLayout.offsetX}mm, ${illusLayout.offsetY}mm)`,
                    }
                  : {}),
              }}
            />
          </div>
        )}

        <div
          className="relative z-10 flex w-full min-w-0 flex-1 flex-col justify-between"
          style={getBlockContainerStyle('header')}
        >
          <div
            className={`${churchHeader.showIllustration ? 'ml-[37mm]' : ''} ${interactive ? 'preview-interactive-block' : ''}`.trim() || undefined}
            title={interactive ? 'クリックして「号数・日付・礼拝名」を編集' : undefined}
            onClick={
              onSelectSection
                ? (e) => {
                    e.stopPropagation()
                    onSelectSection('page1', 'p1-issue')
                  }
                : undefined
            }
          >
            <div className="w-full border-b-[0.75px] border-neutral-500 pb-0.5 text-right text-[0.94em] tracking-[0.06em]">
              {formatFullwidthJapaneseDate(date)}
            </div>

            <div className="mt-1 flex w-full items-baseline justify-start gap-2.5 pl-[0.25em]">
              <span
                className="bulletin-title-gyosho whitespace-nowrap text-[2.65em] leading-none"
                style={{
                  ...(titleLayout.scale !== 100
                    ? { fontSize: `calc(2.65em * ${titleLayout.scale / 100})` }
                    : {}),
                  ...(titleLayout.offsetX !== 0
                    ? {
                        display: 'inline-block',
                        transform: `translateX(${titleLayout.offsetX}mm)`,
                      }
                    : {}),
                }}
              >
                週　　報
              </span>
              <span className="shrink-0 whitespace-nowrap text-[0.95em] tracking-[0.06em]">
                No.{formatIssueNumber(issueNumber)}
              </span>
            </div>
            {renderBadge('号数・日付')}
          </div>

          <div
            data-testid="church-header-info-block"
            className={`mt-1 w-full text-right ${interactive ? 'preview-interactive-block' : ''}`}
            style={{ lineHeight: infoLayout.lineHeight }}
            title={interactive ? 'クリックして「教会ヘッダー」を編集' : undefined}
            onClick={
              onSelectSection
                ? (e) => {
                    e.stopPropagation()
                    onSelectSection('page1', 'p1-church-header')
                  }
                : undefined
            }
          >
            <div className="whitespace-nowrap">
              <span
                className="bulletin-bold font-bold text-[0.92em] tracking-[0.08em]"
                style={{
                  ...(denomLayout.scale !== 100
                    ? { fontSize: `calc(0.92em * ${denomLayout.scale / 100})` }
                    : {}),
                  ...(denomLayout.offsetX !== 0
                    ? {
                        display: 'inline-block',
                        transform: `translateX(${denomLayout.offsetX}mm)`,
                      }
                    : {}),
                }}
              >
                {churchHeader.denomination}
              </span>
              <span
                className="bulletin-bold font-bold ml-1 text-[1.45em] tracking-[0.16em]"
                style={{
                  ...(churchNameLayout.scale !== 100
                    ? {
                        fontSize: `calc(1.45em * ${churchNameLayout.scale / 100})`,
                      }
                    : {}),
                  ...(churchNameLayout.offsetX !== 0
                    ? {
                        display: 'inline-block',
                        transform: `translateX(${churchNameLayout.offsetX}mm)`,
                      }
                    : {}),
                }}
              >
                {churchHeader.churchName}
              </span>
              <span
                className="ml-0.5 text-[0.72em]"
                style={
                  infoLayout.fontScale !== 100
                    ? {
                        fontSize: `calc(0.72em * ${infoLayout.fontScale / 100})`,
                      }
                    : undefined
                }
              >
                ({churchHeader.founded})
              </span>
            </div>
            <div
              style={
                infoLayout.fontScale !== 100
                  ? { fontSize: `${infoLayout.fontScale}%` }
                  : undefined
              }
            >
              <div className="mt-0.5 text-[0.88em]">{churchHeader.pastors}</div>
              <div className="text-[0.80em]">{churchHeader.address}</div>
              <div className="text-[0.80em]">{churchHeader.contact}</div>
              <div className="text-[0.80em]">
                Homepage {churchHeader.homepage}
              </div>
            </div>
            {renderBadge('教会ヘッダー')}
          </div>
        </div>
      </div>

      {/* Rounded Box: Order of Worship & Duty List */}
      <div className="bulletin-sec-gap rounded-[10px] border border-neutral-800 px-2.5 py-1.5">
        <div
          style={getBlockContainerStyle('orderOfWorship')}
          {...selectProps('p1-order', '礼拝式順')}
        >
          {renderBadge('礼拝式順')}
          <div className="bulletin-order-heading-row flex items-baseline justify-between pl-[4.8em] text-left">
            <span
              className="bulletin-bold font-bold tracking-[0.26em]"
              style={{ fontSize: 'calc(1em * 15 / 11)' }}
            >
              礼拝式順
            </span>
            <span className="text-[0.98em] whitespace-nowrap">
              {formatWorshipNumerals(page1.startTime)} 開始
            </span>
          </div>

          <div className="bulletin-p-gap pl-[4.8em] text-left">
            <span
              style={getServiceTitleInlineStyle(
                page1.serviceTitleStyle ?? DEFAULT_SERVICE_TITLE_STYLE,
                0.04,
                { compensateWidth: true },
              )}
            >
              {formatWorshipNumerals(page1.serviceTitle)}
            </span>
          </div>

          {/* Left-aligned Order of Worship rows; 5+ char labels scale horizontally within the 4-char width */}
          <div
            className="mt-1 flex flex-col"
            style={{ gap: 'calc(var(--page-p-gap, 2.5pt) * 0.34)' }}
          >
            {rows.map((row) => {
              const cleanLabel = formatWorshipNumerals(
                cleanWorshipLabel(row.label),
              )
              const charCount = Array.from(cleanLabel).length
              const displayContent = appendPageLabel(
                formatWorshipNumerals(row.content),
                row.pageLabel,
              )
              const hasContent = displayContent.trim().length > 0
              const hasLeader = row.leader.trim().length > 0
              const effectiveLongStyle = getEffectiveLongLabelStyle(
                page1.longLabelOverrides,
                row.key,
                charCount,
              )
              const longScaleX = effectiveLongStyle.scaleX / 100
              const longLsEm = effectiveLongStyle.letterSpacingEm
              const longWidthEm = Math.max(
                2.5,
                (charCount + (charCount - 1) * longLsEm) * longScaleX,
              )

              const labelNode =
                charCount <= 4 ? (
                  <JustifiedLabel
                    text={cleanLabel}
                    className="w-[4.65em] shrink-0"
                  />
                ) : (
                  <span
                    className="inline-block shrink-0 overflow-visible whitespace-nowrap"
                    style={{ width: `${longWidthEm}em` }}
                  >
                    <span
                      className="inline-block origin-left whitespace-nowrap"
                      style={{
                        transform: `scaleX(${longScaleX})`,
                        letterSpacing: `${longLsEm}em`,
                      }}
                    >
                      {cleanLabel}
                    </span>
                  </span>
                )

              return (
                <Fragment key={row.key}>
                  <div
                    data-order-row={row.key}
                    className={`bulletin-order-row ${hasContent ? '' : 'bulletin-order-row--no-content'}`.trim()}
                  >
                    {hasContent ? (
                      <>
                        {/* Fixed 7.8em left block (◎ + label + remaining front space) locks content start X */}
                        <div className="flex w-[7.8em] shrink-0 items-center">
                          <span className="inline-block w-[1.15em] shrink-0 text-center">
                            {row.stand ? '◎' : ''}
                          </span>
                          {labelNode}
                          <span className="flex min-w-[6px] flex-1 items-center self-center px-[3px]">
                            {leaderStyle !== 'none' && (
                              <span
                                aria-hidden="true"
                                className={`w-full border-t-[0.75px] ${getLeaderBorderClass(leaderStyle)}`}
                              />
                            )}
                          </span>
                        </div>

                        {/* Content left-aligned + 1em right gap + trailing leader line */}
                        {row.key === 'scripture' &&
                        hasManualScriptureHorizontal ? (
                          <div
                            data-order-content-col="scripture"
                            className="flex w-full min-w-0 flex-1 items-center pr-[1em]"
                          >
                            <div className="bulletin-order-content-clip flex min-w-0 flex-1 items-center">
                              {(() => {
                                const useFullWidthBox =
                                  leaderStyle === 'none' &&
                                  scriptureStyle.scaleX < 100
                                return (
                                  <span
                                    className={
                                      useFullWidthBox
                                        ? 'min-w-0 flex-1 text-left leading-snug'
                                        : 'min-w-0 text-left leading-snug'
                                    }
                                  >
                                    <span
                                      style={getServiceTitleInlineStyle(
                                        scriptureStyle,
                                        0,
                                        {
                                          allowWrapAtDefaultScale: true,
                                          compensateWidth: useFullWidthBox,
                                        },
                                      )}
                                    >
                                      {displayContent}
                                    </span>
                                  </span>
                                )
                              })()}
                              {hasLeader && (
                                <TrailingLeaderLine style={leaderStyle} />
                              )}
                            </div>
                          </div>
                        ) : (
                          <OrderContentColumn
                            rowKey={row.key}
                            displayContent={displayContent}
                            fontFamily={doc.fontFamily}
                            cssFontFamily={fontOption.cssFamily}
                            fontSizePt={orderFontSizePt}
                            fontSizeOffsetPt={
                              row.key === 'scripture'
                                ? scriptureStyle.fontSizeOffsetPt
                                : 0
                            }
                            leaderStyle={leaderStyle}
                            hasLeader={hasLeader}
                          />
                        )}
                      </>
                    ) : (
                      <>
                        {/* 2-element row: label + continuous leader line to right role */}
                        <div className="flex shrink-0 items-center">
                          <span className="inline-block w-[1.15em] shrink-0 text-center">
                            {row.stand ? '◎' : ''}
                          </span>
                          {labelNode}
                        </div>
                        <div className="flex w-full min-w-0 flex-1 items-center">
                          {hasLeader && leaderStyle !== 'none' && (
                            <TrailingLeaderLine style={leaderStyle} />
                          )}
                        </div>
                      </>
                    )}

                    {/* Right Role */}
                    <div
                      data-order-role-col={row.key}
                      className="bulletin-order-role-col flex w-[3.5em] shrink-0 items-center justify-end whitespace-nowrap"
                    >
                      <RoleCell
                        rowKey={row.key}
                        role={row.leader}
                        fontFamily={doc.fontFamily}
                        cssFontFamily={fontOption.cssFamily}
                        fontSizePt={orderFontSizePt}
                      />
                    </div>
                  </div>
                  {row.subLine && (
                    <div className="flex items-baseline">
                      <div className="w-[7.8em] shrink-0" aria-hidden="true" />
                      <div className="min-w-0 flex-1 text-left">
                        {formatWorshipNumerals(row.subLine)}
                      </div>
                    </div>
                  )}
                </Fragment>
              )
            })}
          </div>
        </div>

        {/* Dashed divider before ministers block */}
        <div className="my-1.5 border-t border-dashed border-neutral-600" />

        <div
          className={`flex flex-col ${interactive ? 'preview-interactive-block' : ''}`}
          style={{
            ...getBlockContainerStyle('ministersAndNote'),
            gap: 'calc(var(--page-p-gap, 2.5pt) * 0.32)',
          }}
          title={interactive ? 'クリックして「奉仕者欄」を編集' : undefined}
          onClick={
            onSelectSection
              ? (e) => {
                  e.stopPropagation()
                  onSelectSection('page1', 'p1-ministers')
                }
              : undefined
          }
        >
          {renderBadge('奉仕者欄')}
          <div className="flex items-baseline">
            <JustifiedLabel text="説教" className="w-[3.4em] shrink-0" />
            <span>：{page1.preacher}</span>
          </div>
          <div className="flex flex-wrap items-baseline gap-x-3">
            <span className="flex items-baseline">
              <JustifiedLabel text="司式者" className="w-[3.4em] shrink-0" />
              <span>：{page1.presider}</span>
            </span>
            <span>奏楽者：{page1.organist}</span>
          </div>
          {showCommunionServers && (
            <div className="flex items-baseline">
              <JustifiedLabel text="配餐" className="w-[3.4em] shrink-0" />
              <span>：{page1.communionServers || '（未入力）'}</span>
            </div>
          )}
          <div className="flex items-baseline">
            <JustifiedLabel text="当番" className="w-[3.4em] shrink-0" />
            <span>：</span>
            <span className="min-w-0 flex-1">{page1.duties}</span>
          </div>
        </div>
      </div>

      {/* Bottom Standing Note */}
      {page1.bottomNote.trim() && (
        <div
          data-testid="page1-bottom-note"
          className={`px-0.5 whitespace-pre-wrap ${interactive ? 'preview-interactive-block' : ''}`}
          style={{
            ...getBlockContainerStyle('ministersAndNote'),
            marginTop: '3pt',
            ...(bottomNoteOffsetY !== 0
              ? { transform: `translateY(${bottomNoteOffsetY}mm)` }
              : {}),
          }}
          title={interactive ? 'クリックして「下部注記」を編集' : undefined}
          onClick={
            onSelectSection
              ? (e) => {
                  e.stopPropagation()
                  onSelectSection('page1', 'p1-note')
                }
              : undefined
          }
        >
          {renderBadge('下部注記')}
          <div className="text-[0.91em]">{page1.bottomNote}</div>
        </div>
      )}
    </div>
  )
}
