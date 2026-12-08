import churchIllustration from '../../assets/church-illustration.jpg'
import type {
  BulletinDocument,
  CustomItemPosition,
  EditorSectionId,
  LeaderLineStyle,
  PageKey,
} from '../../types/bulletin'
import {
  DEFAULT_SERVICE_TITLE_STYLE,
  getBlockContainerStyle,
  getServiceTitleInlineStyle,
} from '../../utils/autoFit'
import {
  formatFigureSpaceDate,
  formatIssueNumber,
  formatJapaneseDate,
  formatWorshipNumerals,
} from '../../utils/textSanitize'

interface Page1PreviewProps {
  doc: BulletinDocument
  onSelectSection?: (page: PageKey, sectionId: EditorSectionId) => void
}

interface RenderOrderRow {
  key: string
  stand: boolean
  label: string
  content: string
  leader: string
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

function RoleCell({ role }: { role: string }) {
  const trimmed = role.trim()
  if (!trimmed) return <span className="w-[3.5em]" />
  if (trimmed === '〃') {
    return <span className="inline-block w-[3.5em] text-center">〃</span>
  }
  return <JustifiedLabel text={trimmed} className="w-[3.5em]" />
}

export function Page1Preview({ doc, onSelectSection }: Page1PreviewProps) {
  const { churchHeader, page1, issueNumber, date } = doc
  const { specialToggles, customItems } = page1
  const leaderStyle = page1.leaderLineStyle ?? 'none'
  const interactive = Boolean(onSelectSection)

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

  const customAt = (pos: CustomItemPosition): RenderOrderRow[] =>
    customItems
      .filter((c) => c.position === pos)
      .map((c) => ({
        key: `custom-${c.id}`,
        stand: c.stand,
        label: c.label,
        content: c.content,
        leader: c.leader,
      }))

  const rows: RenderOrderRow[] = [
    {
      key: 'prelude',
      stand: false,
      label: '前奏',
      content: '',
      leader: page1.preludeLeader,
    },
    {
      key: 'call',
      stand: false,
      label: '招詞',
      content: page1.callToWorship,
      leader: page1.callToWorshipLeader,
    },
    {
      key: 'open-hymn',
      stand: page1.openingHymnStand,
      label: '讃美歌',
      content: page1.openingHymn,
      leader: page1.openingHymnLeader,
    },
    {
      key: 'lords-prayer',
      stand: page1.lordsPrayerStand,
      label: '主の祈り',
      content: page1.lordsPrayer,
      leader: page1.lordsPrayerLeader,
    },
    {
      key: 'psalm',
      stand: false,
      label: '交読詩編',
      content: page1.responsivePsalm,
      leader: page1.responsivePsalmLeader,
    },
    {
      key: 'creed',
      stand: false,
      label: '使徒信条',
      content: page1.apostlesCreed,
      leader: page1.apostlesCreedLeader,
    },
    {
      key: 'scripture',
      stand: false,
      label: '聖書',
      content: page1.scripture,
      leader: page1.scriptureLeader,
    },
    {
      key: 'pastoral-prayer',
      stand: false,
      label: '牧会祈祷',
      content: '',
      leader: page1.pastoralPrayerLeader,
    },
    {
      key: 'sermon-hymn',
      stand: page1.sermonHymnStand,
      label: '讃美歌',
      content: page1.sermonHymn,
      leader: page1.sermonHymnLeader,
    },
    ...(specialToggles.anthem.enabled
      ? [
          {
            key: 'special-anthem',
            stand: specialToggles.anthem.stand,
            label: '讃美奉唱',
            content: specialToggles.anthem.content,
            leader: specialToggles.anthem.leader,
          },
        ]
      : []),
    ...customAt('beforeSermon'),
    {
      key: 'sermon',
      stand: false,
      label: '説教',
      content: page1.sermonTitle,
      leader: page1.sermonLeader,
    },
    {
      key: 'prayer',
      stand: false,
      label: '祈祷',
      content: '',
      leader: page1.prayerLeader,
    },
    ...customAt('afterSermon'),
    {
      key: 'response-hymn',
      stand: page1.responseHymnStand,
      label: '讃美歌',
      content: page1.responseHymn,
      leader: page1.responseHymnLeader,
    },
    ...(specialToggles.communion.enabled
      ? [
          {
            key: 'special-communion',
            stand: specialToggles.communion.stand,
            label: '聖餐式',
            content: specialToggles.communion.content,
            leader: specialToggles.communion.leader,
          },
        ]
      : []),
    ...(specialToggles.birthdayBlessing.enabled
      ? [
          {
            key: 'special-birthday',
            stand: specialToggles.birthdayBlessing.stand,
            label: '誕生者祝福',
            content: specialToggles.birthdayBlessing.content,
            leader: specialToggles.birthdayBlessing.leader,
          },
        ]
      : []),
    ...(specialToggles.elderBlessing.enabled
      ? [
          {
            key: 'special-elder',
            stand: specialToggles.elderBlessing.stand,
            label: '敬老祝福祈祷',
            content: specialToggles.elderBlessing.content,
            leader: specialToggles.elderBlessing.leader,
          },
        ]
      : []),
    ...(specialToggles.childBlessing.enabled
      ? [
          {
            key: 'special-child',
            stand: specialToggles.childBlessing.stand,
            label: '子ども祝福',
            content: specialToggles.childBlessing.content,
            leader: specialToggles.childBlessing.leader,
          },
        ]
      : []),
    ...(specialToggles.bereavedIntro.enabled
      ? [
          {
            key: 'special-bereaved',
            stand: specialToggles.bereavedIntro.stand,
            label: '遺族紹介',
            content: specialToggles.bereavedIntro.content,
            leader: specialToggles.bereavedIntro.leader,
          },
        ]
      : []),
    ...customAt('beforeOffering'),
    {
      key: 'offering',
      stand: false,
      label: '献金',
      content: page1.offeringContent,
      leader: page1.offeringLeader,
    },
    {
      key: 'thanksgiving-prayer',
      stand: false,
      label: '感謝祈祷',
      content: '',
      leader: page1.thanksgivingPrayerLeader,
    },
    ...customAt('afterOffering'),
    {
      key: 'sending',
      stand: page1.sendingHymnStand,
      label: '派遣',
      content: page1.sendingHymn,
      leader: page1.sendingHymnLeader,
    },
    {
      key: 'benediction',
      stand: page1.benedictionStand,
      label: '祝祷',
      content: '',
      leader: page1.benedictionLeader,
    },
    {
      key: 'postlude',
      stand: false,
      label: '後奏',
      content: '',
      leader: page1.postludeLeader,
    },
  ]

  return (
    <div className="flex flex-col text-neutral-900">
      {/* Top Church Header + Issue Banner (matches sample_outer.png) */}
      <div className="flex items-end justify-between gap-2.5">
        {churchHeader.showIllustration ? (
          interactive ? (
            <div
              className="preview-interactive-block shrink-0"
              title="クリックして「教会ヘッダー」を編集"
              onClick={(e) => {
                e.stopPropagation()
                onSelectSection?.('page1', 'p1-church-header')
              }}
            >
              <img
                src={churchIllustration}
                alt="教会イラスト"
                className="block h-[43mm] w-auto object-contain mix-blend-multiply contrast-[1.22] brightness-[1.03]"
              />
              {renderBadge('教会ヘッダー')}
            </div>
          ) : (
            <img
              src={churchIllustration}
              alt="教会イラスト"
              className="h-[43mm] w-auto shrink-0 object-contain mix-blend-multiply contrast-[1.22] brightness-[1.03]"
            />
          )
        ) : (
          <div className="h-[34mm]" />
        )}

        <div
          className="flex min-w-0 flex-1 flex-col justify-between self-stretch"
          style={getBlockContainerStyle('header')}
        >
          <div
            {...selectProps('p1-issue', '号数・日付・礼拝名')}
          >
            <div className="w-full border-b-[0.75px] border-neutral-500 pb-0.5 text-right text-[0.94em] tracking-[0.06em]">
              {formatFigureSpaceDate(formatJapaneseDate(date))}
            </div>

            <div className="mt-1.5 flex w-full items-baseline justify-start gap-3 pl-[0.5em]">
              <span className="bulletin-title-gyosho text-[2.25em] leading-none tracking-[0.42em]">
                週報
              </span>
              <span className="text-[0.95em] tracking-[0.06em]">
                No.{formatIssueNumber(issueNumber)}
              </span>
            </div>
            {renderBadge('号数・日付')}
          </div>

          <div
            className={`mt-1.5 text-right leading-[1.32] ${interactive ? 'preview-interactive-block' : ''}`}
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
              <span className="text-[0.92em] tracking-[0.08em]">
                {churchHeader.denomination}
              </span>
              <span className="bulletin-bold ml-1 text-[1.45em] tracking-[0.16em]">
                {churchHeader.churchName}
              </span>
              <span className="ml-0.5 text-[0.72em]">
                ({churchHeader.founded})
              </span>
            </div>
            <div className="mt-0.5 text-[0.88em]">{churchHeader.pastors}</div>
            <div className="text-[0.80em]">{churchHeader.address}</div>
            <div className="text-[0.80em]">{churchHeader.contact}</div>
            <div className="text-[0.80em]">
              Homepage {churchHeader.homepage}
            </div>
            {renderBadge('教会ヘッダー')}
          </div>
        </div>
      </div>

      {/* Rounded Box: Order of Worship & Duty List */}
      <div className="bulletin-sec-gap rounded-[10px] border border-neutral-800 px-3 py-2">
        <div
          style={getBlockContainerStyle('orderOfWorship')}
          {...selectProps('p1-order', '礼拝式順')}
        >
          {renderBadge('礼拝式順')}
          <div className="flex items-baseline justify-between pl-[4.8em] text-left">
            <span
              className="bulletin-bold tracking-[0.26em]"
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
            className="mt-1.5 flex flex-col"
            style={{ gap: 'calc(var(--page-p-gap, 2.5pt) * 0.42)' }}
          >
            {rows.map((row) => {
              const cleanLabel = row.label.replace(/[\s\u3000]+/g, '')
              const charCount = Array.from(cleanLabel).length
              const hasContent = row.content.trim().length > 0
              const hasLeader = row.leader.trim().length > 0
              const longScaleX = (page1.longLabelScaleX ?? 92) / 100
              const longLsEm = page1.longLabelLetterSpacingEm ?? -0.02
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
                <div key={row.key} className="flex items-center">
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

                      {/* Content left-aligned + trailing leader line */}
                      <div className="flex min-w-0 flex-1 items-center">
                        {row.key === 'scripture' ? (
                          (() => {
                            const scriptureStyle =
                              page1.scriptureStyle ??
                              DEFAULT_SERVICE_TITLE_STYLE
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
                                  {formatWorshipNumerals(row.content)}
                                </span>
                              </span>
                            )
                          })()
                        ) : (
                          <span className="min-w-0 text-left leading-snug">
                            {formatWorshipNumerals(row.content)}
                          </span>
                        )}
                        {hasLeader && <TrailingLeaderLine style={leaderStyle} />}
                      </div>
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
                      <div className="flex min-w-0 flex-1 items-center">
                        {hasLeader && leaderStyle !== 'none' && (
                          <TrailingLeaderLine style={leaderStyle} />
                        )}
                      </div>
                    </>
                  )}

                  {/* Right Role */}
                  <div className="flex w-[3.5em] shrink-0 justify-end whitespace-nowrap">
                    <RoleCell role={row.leader} />
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Dashed divider before ministers block */}
        <div className="my-2 border-t border-dashed border-neutral-600" />

        <div
          className={`flex flex-col ${interactive ? 'preview-interactive-block' : ''}`}
          style={{
            ...getBlockContainerStyle('ministersAndNote'),
            gap: 'calc(var(--page-p-gap, 2.5pt) * 0.42)',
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
          <div className="flex flex-wrap items-baseline gap-x-4">
            <span className="flex items-baseline">
              <JustifiedLabel text="司式者" className="w-[3.4em] shrink-0" />
              <span>：{page1.presider}</span>
            </span>
            <span>奏楽者：{page1.organist}</span>
          </div>
          {specialToggles.communion.enabled && (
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
          className={`bulletin-p-gap px-0.5 whitespace-pre-wrap ${interactive ? 'preview-interactive-block' : ''}`}
          style={getBlockContainerStyle('ministersAndNote')}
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
