import type {
  BulletinDocument,
  MeetingItem,
  NoticeItem,
} from '../../types/bulletin'
import { getBlockContainerStyle } from '../../utils/autoFit'

interface Page2PreviewProps {
  doc: BulletinDocument
}

function SectionBadge({ title }: { title: string }) {
  return (
    <div className="text-center">
      <h2 className="bulletin-section-badge bulletin-bold m-0">{title}</h2>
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
        const isTimeSame = item.time.trim() === '〃'
        return (
          <div
            key={item.id}
            className="grid grid-cols-[6.6em_1fr_6.8em] items-baseline gap-x-1.5"
          >
            <div className="tabular-nums whitespace-nowrap">
              {item.sameAsAbove ? (
                <span className="inline-block w-full text-center">〃</span>
              ) : (
                item.dateText
              )}
            </div>
            <div className="min-w-0">{item.title}</div>
            <div className="text-right tabular-nums whitespace-nowrap">
              {isTimeSame ? (
                <span className="inline-block w-[3em] text-center">〃</span>
              ) : (
                item.time
              )}
            </div>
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
        const hasTitleRow =
          notice.title.trim().length > 0 || notice.tag.trim().length > 0

        return (
          <div key={notice.id} className="flex items-start gap-1">
            {bullet !== 'none' && (
              <span className="w-[1.3em] shrink-0 text-center text-[0.95em]">
                {bullet}
              </span>
            )}
            <div className="min-w-0 flex-1">
              {hasTitleRow && (
                <div className="bulletin-bold flex items-baseline justify-between gap-2">
                  <span>{notice.title}</span>
                  {notice.tag.trim() && (
                    <span className="shrink-0 text-right">{notice.tag}</span>
                  )}
                </div>
              )}
              {notice.body.trim() && (
                <div className="text-justify whitespace-pre-wrap">
                  {notice.body}
                </div>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

export function Page2Preview({ doc }: Page2PreviewProps) {
  const { page2, notices } = doc
  const page2Notices = notices.filter((n) => n.page === 2)

  return (
    <div className="flex flex-col text-neutral-900">
      {/* 集会予定（今週・次週） */}
      <div style={getBlockContainerStyle('meetings')}>
        <SectionBadge title="【今週の集会と予定】" />
        <MeetingTable items={page2.thisWeekMeetings} />

        <div className="bulletin-sec-gap">
          <SectionBadge title="【次週以降の主な集会】" />
          <MeetingTable items={page2.nextWeekMeetings} />
        </div>
      </div>

      {/* 個人消息・報告（空欄時非表示） */}
      {(page2.personalNews.trim() || page2.reports.trim()) && (
        <div style={getBlockContainerStyle('personalAndReports')}>
          {page2.personalNews.trim() && (
            <div className="bulletin-sec-gap">
              <SectionBadge title="【個人消息】" />
              <div className="bulletin-p-gap text-justify whitespace-pre-wrap">
                {page2.personalNews}
              </div>
            </div>
          )}

          {page2.reports.trim() && (
            <div className="bulletin-sec-gap">
              <SectionBadge title="【報　告】" />
              <div className="bulletin-p-gap text-justify whitespace-pre-wrap">
                {page2.reports}
              </div>
            </div>
          )}
        </div>
      )}

      {/* お知らせ（前半） */}
      {page2Notices.length > 0 && (
        <div
          className="bulletin-sec-gap"
          style={getBlockContainerStyle('notices')}
        >
          <SectionBadge title="【お 知 ら せ】" />
          <div className="bulletin-p-gap">
            <NoticeList notices={page2Notices} />
          </div>
        </div>
      )}
    </div>
  )
}
