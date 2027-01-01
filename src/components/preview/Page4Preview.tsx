import type {
  BulletinDocument,
  EditorSectionId,
  PageKey,
} from '../../types/bulletin'
import {
  DEFAULT_NEXT_WEEK_HYMNS_PSALM_STYLE,
  DEFAULT_REGULAR_MEETING_NAME_SCALE_X,
  DEFAULT_SERVICE_TITLE_STYLE,
  getBlockContainerStyle,
  getNextWeekHymnsPsalmInlineStyle,
  getRegularMeetingDayInlineStyle,
  getRegularMeetingNameInlineStyle,
  getRegularMeetingsListInlineStyle,
  getRegularMeetingTimeInlineStyle,
  getServiceTitleInlineStyle,
  isNonNumericRegularMeetingTime,
  normalizeRegularMeetingNameScaleX,
  normalizeRegularMeetingsColumns,
  normalizeRegularMeetingsStyle,
  REGULAR_MEETINGS_ITEM_GRID_TEMPLATE,
} from '../../utils/autoFit'
import {
  appendPageLabel,
  formatPsalmPageLabel,
  formatScripturePageLabel,
} from '../../utils/scripturePage'
import {
  formatHalfwidthTime,
  formatNextWeekHeading,
  formatWorshipNumerals,
} from '../../utils/textSanitize'
import { JustifiedLabel } from './Page1Preview'
import { hasMeetingReportsContent, MeetingReportsSection } from './Page3Preview'

interface Page4PreviewProps {
  doc: BulletinDocument
  onSelectSection?: (page: PageKey, sectionId: EditorSectionId) => void
}

export function Page4Preview({ doc, onSelectSection }: Page4PreviewProps) {
  const { page4 } = doc
  const interactive = Boolean(onSelectSection)
  const renderBadge = (label: string) =>
    interactive ? (
      <span className="preview-block-badge" aria-hidden="true">
        {label}
      </span>
    ) : null
  const {
    nextWeek,
    showSermonMemo = true,
    sermonMemoHeading,
    sermonMemoBody,
    forWorship,
    forFaithLife,
    regularMeetings,
    regularMeetingsPosition = 'bottom',
    regularMeetingsLabelStyle = 'stacked',
  } = page4
  const regularMeetingsColumns = normalizeRegularMeetingsColumns(
    page4.regularMeetingsColumns,
  )
  const regularMeetingsStyle = normalizeRegularMeetingsStyle(
    page4.regularMeetingsStyle,
  )
  const regularListStyle = getRegularMeetingsListInlineStyle(
    regularMeetingsStyle,
    regularMeetingsColumns,
  )
  const showMovedMeetingReports =
    doc.page3.meetingReportsPage === 4 && hasMeetingReportsContent(doc.page3)

  const memoParagraphs = sermonMemoBody
    .split('\n')
    .map((p) => p.trimEnd())
    .filter((p) => p.length > 0)

  const regularBoxSpacingClass =
    regularMeetingsPosition === 'top'
      ? 'mb-[var(--page-sec-gap,6pt)]'
      : 'bulletin-sec-gap'

  const regularBox = (
    <div
      className={`${regularBoxSpacingClass} rounded-none border border-neutral-800 px-2.5 py-1 ${interactive ? 'preview-interactive-block' : ''}`}
      style={getBlockContainerStyle('regularMeetings')}
      title={interactive ? 'クリックして「定例集会」を編集' : undefined}
      onClick={
        onSelectSection
          ? (e) => {
              e.stopPropagation()
              onSelectSection('page4', 'p4-regular-meetings')
            }
          : undefined
      }
    >
      {renderBadge('定例集会')}
      <div className="flex items-center gap-2.5">
        <div className="bulletin-bold font-bold flex shrink-0 flex-col items-center justify-center rounded-none border border-dashed border-neutral-700 px-1.5 py-1 text-[0.95em] leading-[1.18]">
          {regularMeetingsLabelStyle === 'vertical' ? (
            <span
              style={{ writingMode: 'vertical-rl', textOrientation: 'upright' }}
              className="tracking-[0.12em]"
            >
              定例集会
            </span>
          ) : (
            <>
              <span>定例</span>
              <span>集会</span>
            </>
          )}
        </div>
        <div
          data-testid="regular-meetings-list"
          data-columns={String(regularMeetingsColumns)}
          className={`regular-meetings-list flex-1 min-w-0 ${
            regularMeetingsColumns === 2 ? 'regular-meetings-list--2col' : ''
          }`}
          style={regularListStyle}
        >
          {regularMeetings.map((rm) => {
            const itemScaleX = normalizeRegularMeetingNameScaleX(rm.nameScaleX)
            const isNameScaled =
              itemScaleX !== DEFAULT_REGULAR_MEETING_NAME_SCALE_X
            const nameInnerStyle = getRegularMeetingNameInlineStyle(
              regularMeetingsStyle.letterSpacingEm,
              rm.nameLetterSpacing,
              itemScaleX,
            )
            const dayInnerStyle = getRegularMeetingDayInlineStyle(
              regularMeetingsStyle.letterSpacingEm,
              regularMeetingsStyle.dayOffsetX,
              rm.dayLetterSpacing,
              rm.dayScaleX,
              rm.dayOffsetX,
            )
            const displayTime = formatHalfwidthTime(rm.time)
            const isNonNumericTime = isNonNumericRegularMeetingTime(displayTime)
            const timeInnerStyle = getRegularMeetingTimeInlineStyle(
              regularMeetingsStyle.letterSpacingEm,
              isNonNumericTime,
              rm.timeLetterSpacing,
              rm.timeScaleX,
            )
            return (
              <div
                key={rm.id}
                data-testid="regular-meetings-item"
                className="regular-meetings-item"
                style={{ gridTemplateColumns: REGULAR_MEETINGS_ITEM_GRID_TEMPLATE }}
              >
                <span
                  className="regular-meetings-bullet select-none"
                  aria-hidden="true"
                >
                  ・
                </span>
                <span
                  className={`regular-meetings-name${isNameScaled ? ' regular-meetings-name--scaled' : ''}`}
                >
                  <span
                    className="regular-meetings-name-inner"
                    style={nameInnerStyle}
                  >
                    {rm.name}
                  </span>
                </span>
                <span className="regular-meetings-day">
                  <span
                    className="regular-meetings-day-inner"
                    style={dayInnerStyle}
                  >
                    {rm.day}
                  </span>
                </span>
                <span className="regular-meetings-time">
                  <span
                    className="regular-meetings-time-inner"
                    style={timeInnerStyle}
                  >
                    {displayTime}
                  </span>
                </span>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )

  return (
    <div className="flex flex-col text-neutral-900">
      {/* 3面から移動された「集会報告」（4面最上部に配置） */}
      {showMovedMeetingReports && (
        <MeetingReportsSection
          doc={doc}
          targetPage="page4"
          gapClass="mb-[var(--page-sec-gap,6pt)]"
          onSelectSection={onSelectSection}
        />
      )}

      {/* 定例集会ボックス（上部配置オプション時） */}
      {regularMeetingsPosition === 'top' && regularBox}

      {/* 1. 次週礼拝予告ボックス（角丸の実線枠） */}
      <div
        className={`rounded-[10px] border border-neutral-800 bg-white px-2.5 py-1.5 ${interactive ? 'preview-interactive-block' : ''}`}
        style={getBlockContainerStyle('nextWeek')}
        title={interactive ? 'クリックして「次週礼拝予告」を編集' : undefined}
        onClick={
          onSelectSection
            ? (e) => {
                e.stopPropagation()
                onSelectSection('page4', 'p4-next-week')
              }
            : undefined
        }
      >
        {renderBadge('次週礼拝予告')}
        <div className="bulletin-bold font-bold flex items-baseline justify-between gap-2">
          <span className="min-w-0 flex-1">
            <span
              style={getServiceTitleInlineStyle(
                page4.serviceTitleStyle ?? DEFAULT_SERVICE_TITLE_STYLE,
                0,
                { compensateWidth: true },
              )}
            >
              &lt; 次週{' '}
              {formatNextWeekHeading(
                nextWeek.dateLabel,
                nextWeek.serviceTitle,
              )}{' '}
              &gt;
            </span>
          </span>
          <span className="shrink-0">
            {formatWorshipNumerals(nextWeek.startTime)}開始
          </span>
        </div>

        <div
          className="mt-0.5 flex flex-col"
          style={{ gap: 'calc(var(--page-p-gap, 2.5pt) * 0.28)' }}
        >
          <div className="flex items-baseline gap-[1em]">
            <JustifiedLabel text="説教題" className="w-[3.4em] shrink-0" />
            <span className="min-w-0 flex-1">
              {formatWorshipNumerals(nextWeek.sermonTitle)}
            </span>
          </div>
          <div className="flex items-baseline gap-[1em]">
            <JustifiedLabel text="聖書" className="w-[3.4em] shrink-0" />
            <span className="min-w-0 flex-1">
              {appendPageLabel(
                formatWorshipNumerals(nextWeek.scripture),
                formatScripturePageLabel(
                  nextWeek.scriptureTestament,
                  nextWeek.scripturePage,
                ),
              )}
            </span>
          </div>
          <div className="flex items-baseline gap-[1em]">
            <JustifiedLabel text="招詞" className="w-[3.4em] shrink-0" />
            <span className="min-w-0 flex-1">
              {formatWorshipNumerals(nextWeek.callToWorship)}
            </span>
          </div>
          <div className="flex items-baseline gap-[1em]">
            <JustifiedLabel text="讃美歌" className="w-[3.4em] shrink-0" />
            <div className="min-w-0 flex-1">
              <div
                data-testid="next-week-hymns-psalm-line"
                className="inline-flex flex-nowrap items-baseline whitespace-nowrap"
                style={getNextWeekHymnsPsalmInlineStyle(
                  page4.nextWeekHymnsPsalmStyle ??
                    DEFAULT_NEXT_WEEK_HYMNS_PSALM_STYLE,
                )}
              >
                <span className="shrink-0 whitespace-nowrap">
                  {formatWorshipNumerals(nextWeek.hymns)}
                </span>
                <span className="inline-flex shrink-0 flex-nowrap items-baseline gap-[1em] whitespace-nowrap">
                  <span className="shrink-0 whitespace-nowrap">交読詩編</span>
                  <span className="shrink-0 whitespace-nowrap">
                    {appendPageLabel(
                      formatWorshipNumerals(nextWeek.responsivePsalm),
                      formatPsalmPageLabel(nextWeek.responsivePsalmPage),
                    )}
                  </span>
                </span>
              </div>
            </div>
          </div>
          <div className="flex items-baseline gap-[1em]">
            <JustifiedLabel text="説教" className="w-[3.4em] shrink-0" />
            <span className="min-w-0 flex-1">{nextWeek.preacher}</span>
          </div>
          <div className="flex items-baseline gap-[1em]">
            <JustifiedLabel text="司式者" className="w-[3.4em] shrink-0" />
            <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-[2em] gap-y-0.5">
              <span>{nextWeek.presider}</span>
              <span className="inline-flex items-baseline gap-[1em]">
                <span>奏楽者</span>
                <span>{nextWeek.organist}</span>
              </span>
            </div>
          </div>
          <div className="flex items-baseline gap-[1em]">
            <JustifiedLabel text="当番" className="w-[3.4em] shrink-0" />
            <span className="min-w-0 flex-1">{nextWeek.duties}</span>
          </div>
        </div>
      </div>

      {/* 2. 説教メモボックス（角丸の破線枠） */}
      {showSermonMemo && (
        <div
          className={`bulletin-sec-gap rounded-[10px] border border-dashed border-neutral-700 px-2.5 py-1.5 ${interactive ? 'preview-interactive-block' : ''}`}
          style={getBlockContainerStyle('sermonMemo')}
          title={interactive ? 'クリックして「説教メモ」を編集' : undefined}
          onClick={
            onSelectSection
              ? (e) => {
                  e.stopPropagation()
                  onSelectSection('page4', 'p4-sermon-memo')
                }
              : undefined
          }
        >
          {renderBadge('説教メモ')}
          <div className="bulletin-bold font-bold">{sermonMemoHeading}</div>
          <div
            className="mt-0.5 flex flex-col"
            style={{ gap: 'calc(var(--page-p-gap, 2.5pt) * 0.32)' }}
          >
            {memoParagraphs.map((para, i) => (
              <p key={i} className="m-0 text-justify">
                {para}
              </p>
            ))}
          </div>
        </div>
      )}

      {/* 3. 礼拝のために・信仰生活のためにボックス（角丸の実線枠） */}
      <div
        className={`bulletin-sec-gap rounded-[10px] border border-neutral-800 px-2.5 py-1.5 ${interactive ? 'preview-interactive-block' : ''}`}
        style={getBlockContainerStyle('worshipGuide')}
        title={interactive ? 'クリックして「礼拝・信仰案内」を編集' : undefined}
        onClick={
          onSelectSection
            ? (e) => {
                e.stopPropagation()
                onSelectSection('page4', 'p4-worship-guide')
              }
            : undefined
        }
      >
        {renderBadge('礼拝・信仰案内')}
        <div className="text-[0.94em]">
          <div className="bulletin-bold font-bold">【礼拝のために】</div>
          <div
            className="mt-0.5 flex flex-col"
            style={{ gap: 'calc(var(--page-p-gap, 2.5pt) * 0.24)' }}
          >
            {forWorship
              .filter((line) => line.trim())
              .map((line, i) => (
                <div key={i} className="flex items-start">
                  <span className="w-[1em] shrink-0">・</span>
                  <p className="m-0 min-w-0 flex-1 text-justify">{line}</p>
                </div>
              ))}
          </div>

          <div className="bulletin-bold font-bold mt-1">
            【信仰生活のために】
          </div>
          {forFaithLife.trim() && (
            <div className="mt-0.5 flex items-start">
              <span className="w-[1em] shrink-0">・</span>
              <p className="m-0 min-w-0 flex-1 text-justify">{forFaithLife}</p>
            </div>
          )}
        </div>
      </div>

      {/* 4. 下部 定例集会ボックス（角丸なしの細実線枠） */}
      {regularMeetingsPosition === 'bottom' && regularBox}
    </div>
  )
}
