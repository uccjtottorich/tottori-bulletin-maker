import type {
  AnniversaryEntry,
  BulletinDocument,
  EditorSectionId,
  Page3Data,
  PageKey,
} from '../../types/bulletin'
import {
  DEFAULT_OFFERING_LONG_LABEL_LETTER_SPACING_EM,
  DEFAULT_OFFERING_LONG_LABEL_SCALE_X,
  getBlockContainerStyle,
  isLongOfferingLabel,
  splitOfferingLabel,
} from '../../utils/autoFit'
import {
  calcFullwidthCharUnits,
  formatAnniversaryDay,
  formatFigureSpaceDate,
  formatFigureSpaceText,
  formatMeetingReportCount,
  formatOfferingAmount,
  layoutOfferingWithCumulative,
  OFFERING_NAMES_MAX_FULLWIDTH_CHARS,
  tokenizeAnniversaryNames,
  tokenizeOfferingEntries,
} from '../../utils/textSanitize'
import { NoticeList, SectionBadge } from './Page2Preview'

interface Page3PreviewProps {
  doc: BulletinDocument
  onSelectSection?: (page: PageKey, sectionId: EditorSectionId) => void
}

function AnniversaryGroup({
  label,
  entries,
}: {
  label: string
  entries: AnniversaryEntry[]
}) {
  if (entries.length === 0) return null

  const tokens: Array<{ key: string; text: string; isDateStart: boolean }> = []
  for (const e of entries) {
    const dayPrefix = `（${formatAnniversaryDay(e.day)}）`
    const names = tokenizeAnniversaryNames(e.names)
    if (names.length === 0) {
      tokens.push({ key: e.id, text: dayPrefix, isDateStart: true })
      continue
    }
    tokens.push({
      key: `${e.id}-0`,
      text: `${dayPrefix}${names[0]}`,
      isDateStart: true,
    })
    for (let idx = 1; idx < names.length; idx += 1) {
      tokens.push({
        key: `${e.id}-${idx}`,
        text: names[idx],
        isDateStart: false,
      })
    }
  }

  return (
    <div className="flex items-baseline">
      <span className="w-[5.2em] shrink-0 whitespace-nowrap">{label}</span>
      <div className="mr-[-1em] flex min-w-0 flex-1 flex-wrap items-baseline pl-[1em]">
        {tokens.map((token, idx) => {
          const next = tokens[idx + 1]
          const isLong = calcFullwidthCharUnits(token.text) > 24
          const mlClass = token.isDateStart ? 'ml-[-1em]' : 'ml-0'
          const mrClass = next?.isDateStart ? 'mr-[2em]' : 'mr-[1em]'
          const wrapClass = isLong
            ? token.isDateStart
              ? 'min-w-0 max-w-full break-words'
              : 'min-w-0 max-w-[calc(100%-1em)] break-words'
            : 'whitespace-nowrap'
          return (
            <span
              key={token.key}
              className={`${mlClass} ${mrClass} ${wrapClass}`}
            >
              {token.text}
            </span>
          )
        })}
      </div>
    </div>
  )
}

function OfferingLabel({
  label,
  longScaleX,
  longLetterSpacingEm,
}: {
  label: string
  longScaleX: number
  longLetterSpacingEm: number
}) {
  const isLong = isLongOfferingLabel(label)
  if (!isLong) {
    return (
      <span className="block min-w-0 overflow-visible whitespace-nowrap">
        {label}
      </span>
    )
  }

  const split = splitOfferingLabel(label)
  const scale = longScaleX / 100

  if (split) {
    const innerLen = Array.from(split.inner).length
    const scaledInnerWidthEm = Math.max(
      1,
      (innerLen + Math.max(0, innerLen - 1) * longLetterSpacingEm) * scale,
    )
    return (
      <span className="block min-w-0 overflow-visible whitespace-nowrap">
        <span>{split.open}</span>
        <span
          className="inline-block overflow-visible align-baseline whitespace-nowrap"
          style={{ width: `${scaledInnerWidthEm}em` }}
        >
          <span
            className="inline-block whitespace-nowrap"
            style={{
              transform: `scaleX(${scale})`,
              transformOrigin: 'left center',
              letterSpacing: `${longLetterSpacingEm}em`,
            }}
          >
            {split.inner}
          </span>
        </span>
        <span>{split.close}</span>
      </span>
    )
  }

  return (
    <span className="block min-w-0 overflow-visible whitespace-nowrap">
      <span
        className="inline-block whitespace-nowrap"
        style={{
          transform: `scaleX(${scale})`,
          transformOrigin: 'left center',
          letterSpacing: `${longLetterSpacingEm}em`,
        }}
      >
        {label}
      </span>
    </span>
  )
}

function OfferingRow({
  label,
  value,
  cumulative,
  longScaleX,
  longLetterSpacingEm,
}: {
  label: string
  value: string
  cumulative?: string
  longScaleX: number
  longLetterSpacingEm: number
}) {
  if (!value.trim() && !cumulative?.trim()) return null
  const { nameLines, cumulativeText, cumulativeInlineOnLastLine } =
    layoutOfferingWithCumulative(
      value,
      cumulative ?? '',
      OFFERING_NAMES_MAX_FULLWIDTH_CHARS,
    )

  return (
    <div className="grid grid-cols-[6em_minmax(0,1fr)] items-baseline">
      <OfferingLabel
        label={label}
        longScaleX={longScaleX}
        longLetterSpacingEm={longLetterSpacingEm}
      />
      <div className="min-w-0 w-full">
        {nameLines.map((tokens, lineIdx) => {
          const isLastWithInlineCum =
            cumulativeInlineOnLastLine && lineIdx === nameLines.length - 1
          return (
            <div
              key={lineIdx}
              className={`flex flex-wrap items-baseline gap-x-[1em] ${
                isLastWithInlineCum ? 'w-full' : 'max-w-[28em]'
              }`}
            >
              {tokens.map((token, tokIdx) => (
                <span
                  key={tokIdx}
                  className={
                    calcFullwidthCharUnits(token) > 22
                      ? 'min-w-0 break-words'
                      : 'inline-block whitespace-nowrap'
                  }
                >
                  {token}
                </span>
              ))}
              {isLastWithInlineCum && (
                <span className="ml-auto shrink-0 text-right tabular-nums whitespace-nowrap">
                  {cumulativeText}
                </span>
              )}
            </div>
          )
        })}
        {cumulativeText && !cumulativeInlineOnLastLine && (
          <div className="w-full text-right tabular-nums whitespace-nowrap">
            {cumulativeText}
          </div>
        )}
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
      className={`${gapClass} ${interactive ? 'preview-interactive-block' : ''}`.trim()}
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
        className="bulletin-p-gap flex flex-col"
        style={{ gap: 'calc(var(--page-p-gap, 2.5pt) * 0.42)' }}
      >
        <AnniversaryGroup label="（誕　生）" entries={anniversaries.birth} />
        <AnniversaryGroup label="（受　洗）" entries={anniversaries.baptism} />
        <AnniversaryGroup label="（就　眠）" entries={anniversaries.memorial} />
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

  const combineBirthAndBaptism =
    offerings.birth.trim().length > 0 &&
    offerings.baptism.trim().length > 0 &&
    !offerings.birth.includes('\n') &&
    !offerings.baptism.includes('\n') &&
    calcFullwidthCharUnits(offerings.birth.trim()) +
      calcFullwidthCharUnits(offerings.baptism.trim()) <=
      20

  const offeringLongScaleX =
    page3.offeringLongLabelScaleX ?? DEFAULT_OFFERING_LONG_LABEL_SCALE_X
  const offeringLongLsEm =
    page3.offeringLongLabelLetterSpacingEm ??
    DEFAULT_OFFERING_LONG_LABEL_LETTER_SPACING_EM

  const hasHeaderAmounts =
    offerings.worshipAmount.trim().length > 0 ||
    offerings.monthlyAmount.trim().length > 0

  return (
    <div
      data-section-id="p3-offerings"
      className={`${gapClass} ${interactive ? 'preview-interactive-block' : ''}`.trim()}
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
        className="bulletin-p-gap flex flex-col"
        style={{ gap: 'calc(var(--page-p-gap, 2.5pt) * 0.38)' }}
      >
        {hasHeaderAmounts && (
          <div className="flex flex-wrap gap-x-5 tabular-nums">
            <span>礼拝 {formatOfferingAmount(offerings.worshipAmount)}</span>
            <span>月定 {formatOfferingAmount(offerings.monthlyAmount)}</span>
          </div>
        )}

        {combineBirthAndBaptism ? (
          (() => {
            const birthTokens = tokenizeOfferingEntries(offerings.birth)
            const baptismTokens = tokenizeOfferingEntries(offerings.baptism)
            const firstBaptismToken = baptismTokens[0]
              ? `（受　洗）${baptismTokens[0]}`
              : '（受　洗）'
            return (
              <div className="grid grid-cols-[6em_minmax(0,1fr)] items-baseline">
                <OfferingLabel
                  label="（誕　生）"
                  longScaleX={offeringLongScaleX}
                  longLetterSpacingEm={offeringLongLsEm}
                />
                <div className="flex min-w-0 max-w-[28em] flex-wrap items-baseline gap-x-[2em]">
                  <div className="flex min-w-0 flex-wrap items-baseline gap-x-[1em]">
                    {birthTokens.map((tok, idx) => (
                      <span
                        key={idx}
                        className={
                          calcFullwidthCharUnits(tok) > 22
                            ? 'min-w-0 break-words'
                            : 'inline-block whitespace-nowrap'
                        }
                      >
                        {tok}
                      </span>
                    ))}
                  </div>
                  <div className="flex min-w-0 flex-wrap items-baseline gap-x-[1em]">
                    <span
                      className={
                        calcFullwidthCharUnits(firstBaptismToken) > 22
                          ? 'min-w-0 break-words'
                          : 'inline-block whitespace-nowrap'
                      }
                    >
                      {firstBaptismToken}
                    </span>
                    {baptismTokens.slice(1).map((tok, idx) => (
                      <span
                        key={idx + 1}
                        className={
                          calcFullwidthCharUnits(tok) > 22
                            ? 'min-w-0 break-words'
                            : 'inline-block whitespace-nowrap'
                        }
                      >
                        {tok}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            )
          })()
        ) : (
          <>
            <OfferingRow
              label="（誕　生）"
              value={offerings.birth}
              longScaleX={offeringLongScaleX}
              longLetterSpacingEm={offeringLongLsEm}
            />
            <OfferingRow
              label="（受　洗）"
              value={offerings.baptism}
              longScaleX={offeringLongScaleX}
              longLetterSpacingEm={offeringLongLsEm}
            />
          </>
        )}

        <OfferingRow
          label="（結　婚）"
          value={offerings.marriage}
          longScaleX={offeringLongScaleX}
          longLetterSpacingEm={offeringLongLsEm}
        />
        <OfferingRow
          label="（就　眠）"
          value={offerings.memorial}
          longScaleX={offeringLongScaleX}
          longLetterSpacingEm={offeringLongLsEm}
        />
        <OfferingRow
          label="（感　謝）"
          value={offerings.thanksgiving}
          longScaleX={offeringLongScaleX}
          longLetterSpacingEm={offeringLongLsEm}
        />
        <OfferingRow
          label="（指　定）"
          value={offerings.designated}
          longScaleX={offeringLongScaleX}
          longLetterSpacingEm={offeringLongLsEm}
        />
        {(offerings.specialOfferings ?? []).map((sp) => (
          <OfferingRow
            key={sp.id}
            label={`（${sp.label.trim() || '特別'}）`}
            value={sp.names}
            cumulative={sp.cumulative}
            longScaleX={offeringLongScaleX}
            longLetterSpacingEm={offeringLongLsEm}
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
        style={{ gap: 'calc(var(--page-p-gap, 2.5pt) * 0.42)' }}
      >
        {meetingReports.map((rep) => (
          <div
            key={rep.id}
            className="grid grid-cols-[6.6em_1fr_3.6em] items-baseline gap-x-1.5"
          >
            <div className="tabular-nums whitespace-nowrap">
              {rep.sameAsAbove ? (
                <span className="inline-block w-full text-center">〃</span>
              ) : (
                formatFigureSpaceDate(rep.dateText)
              )}
            </div>
            <div className="min-w-0">{formatFigureSpaceText(rep.title)}</div>
            <div className="text-right tabular-nums whitespace-nowrap">
              {formatMeetingReportCount(rep.count)}
            </div>
          </div>
        ))}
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
          <div className={!page2HasNotices ? 'bulletin-p-gap' : undefined}>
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
