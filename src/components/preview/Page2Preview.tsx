import { useLayoutEffect, useRef, useState } from 'react'
import type {
  BulletinDocument,
  EditorSectionId,
  MeetingItem,
  NoticeItem,
  PageKey,
} from '../../types/bulletin'
import {
  computeMeetingTimeScaleX,
  getBlockContainerStyle,
  normalizeMeetingLetterSpacing,
} from '../../utils/autoFit'
import {
  formatFigureSpaceDate,
  formatFigureSpaceText,
  formatMeetingTime,
  formatSeasonalSectionTitle,
  stripLeadingWhiteCircleBullet,
} from '../../utils/textSanitize'
import {
  AnniversariesSection,
  BulletDot,
  hasAnniversariesContent,
  hasOfferingsContent,
  OfferingsSection,
} from './Page3Preview'

interface Page2PreviewProps {
  doc: BulletinDocument
  onSelectSection?: (page: PageKey, sectionId: EditorSectionId) => void
}

export function SectionBadge({ title }: { title: string }) {
  return (
    <div className="bulletin-section-badge-wrap">
      <h2 className="bulletin-section-badge bulletin-bold font-bold m-0">
        {title}
      </h2>
    </div>
  )
}

const MEETING_TIME_COL_WIDTH_EM = 8.5

function AutoFitTimeCell({ text }: { text: string }) {
  const boxRef = useRef<HTMLDivElement>(null)
  const textRef = useRef<HTMLSpanElement>(null)
  const [scale, setScale] = useState(() =>
    computeMeetingTimeScaleX(text, MEETING_TIME_COL_WIDTH_EM),
  )

  useLayoutEffect(() => {
    const measure = () => {
      const boxWidth = boxRef.current?.clientWidth ?? 0
      const textWidth = textRef.current?.scrollWidth ?? 0
      const next = computeMeetingTimeScaleX(
        text,
        MEETING_TIME_COL_WIDTH_EM,
        boxWidth,
        textWidth,
      )
      setScale((prev) => (Math.abs(prev - next) > 0.002 ? next : prev))
    }

    measure()
    const observer =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null
    if (observer && boxRef.current) observer.observe(boxRef.current)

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
  }, [text])

  return (
    <div
      ref={boxRef}
      className="min-w-0 text-right tabular-nums whitespace-nowrap"
    >
      <span
        ref={textRef}
        className="inline-block whitespace-nowrap"
        style={
          scale < 1
            ? {
                transform: `scaleX(${scale.toFixed(4)})`,
                transformOrigin: 'left center',
              }
            : undefined
        }
      >
        {text}
      </span>
    </div>
  )
}

function MeetingTable({ items }: { items: MeetingItem[] }) {
  return (
    <div
      className="bulletin-p-gap flex flex-col"
      style={{ gap: 'calc(var(--page-p-gap, 2.5pt) * 0.42)' }}
    >
      {items.map((item) => {
        const trimmedDate = item.dateText.trim()
        const isDateSame = item.sameAsAbove || trimmedDate === '〃'
        const formattedTime = formatMeetingTime(item.time)
        const isTimeSame = formattedTime === '〃'
        const letterSpacing = normalizeMeetingLetterSpacing(item.letterSpacing)
        return (
          <div
            key={item.id}
            className="grid grid-cols-[7.6em_1fr_8.5em] items-baseline gap-x-1.5"
          >
            <div className="tabular-nums whitespace-nowrap">
              {isDateSame ? (
                <span className="inline-block w-full text-center">〃</span>
              ) : trimmedDate ? (
                <>
                  <BulletDot />
                  {formatFigureSpaceDate(trimmedDate)}
                </>
              ) : null}
            </div>
            <div
              className="min-w-0"
              style={
                letterSpacing !== undefined
                  ? { letterSpacing: `${letterSpacing}em` }
                  : undefined
              }
            >
              {formatFigureSpaceText(item.title)}
            </div>
            {isTimeSame ? (
              <div className="text-right tabular-nums whitespace-nowrap">
                <span className="inline-block w-[3em] text-center">〃</span>
              </div>
            ) : (
              <AutoFitTimeCell text={formattedTime} />
            )}
          </div>
        )
      })}
    </div>
  )
}

export function NoticeList({ notices }: { notices: NoticeItem[] }) {
  return (
    <div
      className="flex flex-col"
      style={{ gap: 'var(--page-p-gap, 2.5pt)' }}
    >
      {notices.map((notice) => {
        const bullet = notice.bullet ?? '●'
        const trimmedTag = notice.tag.trim()
        const hasTrailingClosingBracket = /[】）」』〕》〉］｝]$/.test(
          trimmedTag,
        )
        const hasTitleRow =
          notice.title.trim().length > 0 || trimmedTag.length > 0

        return (
          <div key={notice.id} className="flex items-start gap-1">
            {bullet !== 'none' && (
              <span className="w-[1.3em] shrink-0 text-center text-[0.95em]">
                {bullet}
              </span>
            )}
            <div className="min-w-0 flex-1">
              {hasTitleRow && (
                <div className="bulletin-bold font-bold flex items-baseline justify-between gap-2">
                  <span>{formatFigureSpaceText(notice.title)}</span>
                  {trimmedTag && (
                    <span
                      className="shrink-0 text-right"
                      style={
                        hasTrailingClosingBracket
                          ? { marginRight: '-0.46em' }
                          : undefined
                      }
                    >
                      {trimmedTag}
                    </span>
                  )}
                </div>
              )}
              {notice.body.trim() && (
                <div className="text-justify whitespace-pre-wrap">
                  {formatFigureSpaceText(notice.body)}
                </div>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

export function Page2Preview({ doc, onSelectSection }: Page2PreviewProps) {
  const { page2, notices } = doc
  const page2Notices = notices.filter((n) => n.page === 2)
  const seasonalNotice = page2.seasonalNotice ?? {
    enabled: false,
    title: '',
    keepNextWeek: false,
    items: [],
  }
  const formattedSeasonalTitle = formatSeasonalSectionTitle(seasonalNotice.title)
  const seasonalBadgeLabel = seasonalNotice.title
    .replace(/^[\s\u3000]+|[\s\u3000]+$/g, '')
    .replace(/^【+|】+$/g, '')
    .trim()
  const normalizedSeasonalItems = (seasonalNotice.items ?? [])
    .map((item) => ({
      id: item.id,
      displayText: stripLeadingWhiteCircleBullet(item.text),
    }))
    .filter((item) => item.displayText.trim().length > 0)
  const showSeasonalNotice =
    Boolean(seasonalNotice.enabled) &&
    (formattedSeasonalTitle.length > 0 || normalizedSeasonalItems.length > 0)
  const personalNews = page2.personalNews ?? { enabled: false, items: [] }
  const personalNewsItems = personalNews.items ?? []
  const normalizedPersonalNewsItems = personalNewsItems
    .map((item) => ({
      id: item.id,
      displayText: stripLeadingWhiteCircleBullet(item.text),
    }))
    .filter((item) => item.displayText.trim().length > 0)
  const hasPersonalNews = Boolean(personalNews.enabled)
  const hasReports = page2.reports.trim().length > 0
  const showMovedAnniversaries =
    doc.page3.anniversariesPage === 2 && hasAnniversariesContent(doc.page3)
  const showMovedOfferings =
    doc.page3.offeringsPage === 2 && hasOfferingsContent(doc.page3)
  const interactive = Boolean(onSelectSection)

  const renderBadge = (label: string) =>
    interactive ? (
      <span className="preview-block-badge" aria-hidden="true">
        {label}
      </span>
    ) : null

  return (
    <div className="flex flex-col text-neutral-900">
      {/* 季節・特別案内（有効かつタイトルまたは項目あり時のみ表示） */}
      {showSeasonalNotice && (
        <div
          data-block-key="seasonalNotice"
          className={`bulletin-chapter-gap-bottom ${interactive ? 'preview-interactive-block' : ''}`}
          style={getBlockContainerStyle('seasonalNotice')}
          title={
            interactive
              ? `クリックして「${seasonalBadgeLabel || '季節・特別案内'}」を編集`
              : undefined
          }
          onClick={
            onSelectSection
              ? (e) => {
                  e.stopPropagation()
                  onSelectSection('page2', 'p2-seasonal-notice')
                }
              : undefined
          }
        >
          {renderBadge(seasonalBadgeLabel || '季節・特別案内')}
          {formattedSeasonalTitle && (
            <SectionBadge
              title={formatFigureSpaceText(formattedSeasonalTitle)}
            />
          )}
          {normalizedSeasonalItems.length > 0 && (
            <div
              className={`${formattedSeasonalTitle ? 'bulletin-p-gap ' : ''}flex flex-col`}
              style={{ gap: 'calc(var(--page-p-gap, 2.5pt) * 0.42)' }}
            >
              {normalizedSeasonalItems.map((item) => (
                <div key={item.id} className="flex items-start gap-1">
                  <span className="w-[1.3em] shrink-0 text-center text-[0.95em]">
                    ○
                  </span>
                  <div className="min-w-0 flex-1 text-justify whitespace-pre-wrap">
                    {formatFigureSpaceText(item.displayText)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 集会予定（今週・次週） */}
      <div style={getBlockContainerStyle('meetings')}>
        <div
          data-section-id="p2-this-week"
          className={interactive ? 'preview-interactive-block' : undefined}
          title={interactive ? 'クリックして「今週の集会と予定」を編集' : undefined}
          onClick={
            onSelectSection
              ? (e) => {
                  e.stopPropagation()
                  onSelectSection('page2', 'p2-this-week')
                }
              : undefined
          }
        >
          {renderBadge('今週の集会')}
          <SectionBadge title="【今週の集会と予定】" />
          <MeetingTable items={page2.thisWeekMeetings} />
        </div>

        <div
          data-section-id="p2-next-week"
          className={`bulletin-chapter-gap ${interactive ? 'preview-interactive-block' : ''}`}
          title={interactive ? 'クリックして「次週以降の主な集会」を編集' : undefined}
          onClick={
            onSelectSection
              ? (e) => {
                  e.stopPropagation()
                  onSelectSection('page2', 'p2-next-week')
                }
              : undefined
          }
        >
          {renderBadge('次週以降の集会')}
          <SectionBadge title="【次週以降の主な集会】" />
          <MeetingTable items={page2.nextWeekMeetings} />
        </div>
      </div>

      {/* 個人消息・報告 */}
      {(hasPersonalNews || hasReports) && (
        <div style={getBlockContainerStyle('personalAndReports')}>
          {hasPersonalNews && (
            <div
              className={`bulletin-chapter-gap ${interactive ? 'preview-interactive-block' : ''}`}
              title={interactive ? 'クリックして「個人消息」を編集' : undefined}
              onClick={
                onSelectSection
                  ? (e) => {
                      e.stopPropagation()
                      onSelectSection('page2', 'p2-personal-news')
                    }
                  : undefined
              }
            >
              {renderBadge('個人消息')}
              <SectionBadge title="【個 人 消 息】" />
              {normalizedPersonalNewsItems.length > 0 && (
                <div
                  className="bulletin-p-gap flex flex-col"
                  style={{ gap: 'calc(var(--page-p-gap, 2.5pt) * 0.42)' }}
                >
                  {normalizedPersonalNewsItems.map((item) => (
                    <div key={item.id} className="flex items-start gap-1">
                      <span className="w-[1.3em] shrink-0 text-center text-[0.95em]">
                        ○
                      </span>
                      <div className="min-w-0 flex-1 text-justify whitespace-pre-wrap">
                        {formatFigureSpaceText(item.displayText)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {hasReports && (
            <div
              className={`bulletin-chapter-gap ${interactive ? 'preview-interactive-block' : ''}`}
              title={interactive ? 'クリックして「報告」を編集' : undefined}
              onClick={
                onSelectSection
                  ? (e) => {
                      e.stopPropagation()
                      onSelectSection('page2', 'p2-reports')
                    }
                  : undefined
              }
            >
              {renderBadge('報告')}
              <SectionBadge title="【報　告】" />
              <div className="bulletin-p-gap text-justify whitespace-pre-wrap">
                {formatFigureSpaceText(page2.reports)}
              </div>
            </div>
          )}
        </div>
      )}

      {/* お知らせ（前半） */}
      {page2Notices.length > 0 && (
        <div
          className={`bulletin-chapter-gap ${interactive ? 'preview-interactive-block' : ''}`}
          style={getBlockContainerStyle('notices')}
          title={interactive ? 'クリックして「お知らせ（前半）」を編集' : undefined}
          onClick={
            onSelectSection
              ? (e) => {
                  e.stopPropagation()
                  onSelectSection('page2', 'p2-notices')
                }
              : undefined
          }
        >
          {renderBadge('お知らせ')}
          <SectionBadge title="【お 知 ら せ】" />
          <div className="bulletin-p-gap">
            <NoticeList notices={page2Notices} />
          </div>
        </div>
      )}

      {/* 3面から移動された「今週の記念日」 */}
      {showMovedAnniversaries && (
        <AnniversariesSection
          doc={doc}
          targetPage="page2"
          gapClass="bulletin-chapter-gap"
          onSelectSection={onSelectSection}
        />
      )}

      {/* 3面から移動された「献金報告」 */}
      {showMovedOfferings && (
        <OfferingsSection
          doc={doc}
          targetPage="page2"
          gapClass="bulletin-chapter-gap"
          onSelectSection={onSelectSection}
        />
      )}
    </div>
  )
}
