import type {
  AnniversaryEntry,
  BulletinDocument,
  EditorSectionId,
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

export function Page3Preview({ doc, onSelectSection }: Page3PreviewProps) {
  const { notices, page3 } = doc
  const page2HasNotices = notices.some((n) => n.page === 2)
  const page3Notices = notices.filter((n) => n.page === 3)
  const { anniversaries, offerings, meetingReports } = page3
  const interactive = Boolean(onSelectSection)

  const renderBadge = (label: string) =>
    interactive ? (
      <span className="preview-block-badge" aria-hidden="true">
        {label}
      </span>
    ) : null

  const hasAnyAnniversary =
    anniversaries.birth.length > 0 ||
    anniversaries.baptism.length > 0 ||
    anniversaries.memorial.length > 0
  const hasPage3Notices = page3Notices.length > 0
  const hasBeforeAnniversaries = hasPage3Notices
  const hasBeforeOfferings = hasPage3Notices || hasAnyAnniversary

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

  return (
    <div className="flex flex-col text-neutral-900">
      {/* お知らせ（後半） */}
      {page3Notices.length > 0 && (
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
      {hasAnyAnniversary && (
        <div
          className={`${hasBeforeAnniversaries ? 'bulletin-chapter-gap' : ''} ${interactive ? 'preview-interactive-block' : ''}`}
          style={getBlockContainerStyle('anniversaries')}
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
          {renderBadge('今週の記念日')}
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
      )}

      {/* 献金報告 */}
      <div
        className={`${hasBeforeOfferings ? 'bulletin-chapter-gap' : ''} ${interactive ? 'preview-interactive-block' : ''}`}
        style={getBlockContainerStyle('offerings')}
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
        {renderBadge('献金報告')}
        <SectionBadge title="【献 金 報 告】" />
        <div
          className="bulletin-p-gap flex flex-col"
          style={{ gap: 'calc(var(--page-p-gap, 2.5pt) * 0.38)' }}
        >
          <div className="flex flex-wrap gap-x-5 tabular-nums">
            <span>礼拝 {formatOfferingAmount(offerings.worshipAmount)}</span>
            <span>月定 {formatOfferingAmount(offerings.monthlyAmount)}</span>
          </div>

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

      {/* 集会報告 */}
      <div
        className={`bulletin-chapter-gap ${interactive ? 'preview-interactive-block' : ''}`}
        style={getBlockContainerStyle('meetingReports')}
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
        {renderBadge('集会報告')}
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
    </div>
  )
}
