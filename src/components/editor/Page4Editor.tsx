import { useState } from 'react'
import { ArrowDown, ArrowUp, Plus, Settings, Trash2 } from 'lucide-react'
import type {
  BulletinDocument,
  CustomDefaultsStore,
  CustomLayoutDefault,
  EditorSectionId,
  NextWeekHymnsPsalmStyle,
  NextWeekPreviewData,
  PageDensitySettings,
  PageKey,
  RegularMeeting,
  RegularMeetingsDefaultPreset,
  ServiceTitleStyle,
  ServiceTitleStyleKey,
} from '../../types/bulletin'
import {
  DEFAULT_NEXT_WEEK_HYMNS_PSALM_STYLE,
  DEFAULT_REGULAR_MEETING_NAME_SCALE_X,
  DEFAULT_SERVICE_TITLE_STYLE,
  getEffectiveBlockLayout,
  isRegularMeetingItemModifiedAgainstDefault,
  moveRegularMeetingItem,
  normalizeRegularMeetingDayOffsetX,
  normalizeRegularMeetingNameLetterSpacing,
  normalizeRegularMeetingNameScaleX,
  normalizeRegularMeetings,
  normalizeRegularMeetingsColumns,
  normalizeRegularMeetingsStyle,
  REGULAR_MEETING_DAY_OFFSET_X_BOUNDS,
  REGULAR_MEETING_NAME_LETTER_SPACING_BOUNDS,
  REGULAR_MEETING_NAME_SCALE_X_BOUNDS,
} from '../../utils/autoFit'
import {
  findSavedRegularMeetingDefaultItem,
  getEffectiveNextWeekHymnsPsalmDefault,
  getEffectiveRegularMeetingItemTuningDefault,
  getEffectiveRegularMeetingsLayoutDefault,
  getEffectiveRegularMeetingsStyleDefault,
  getEffectiveServiceTitleDefault,
  hasCustomRegularMeetingsDefault,
  isBlockLayoutModified,
  isNextWeekHymnsPsalmStyleModifiedAgainstDefault,
  isRegularMeetingsStyleModifiedAgainstDefault,
  isServiceTitleModifiedAgainstDefault,
} from '../../utils/customDefaults'
import { formatWorshipNumerals } from '../../utils/textSanitize'
import { PsalmPageField, ScripturePageField } from '../PageNumberInputs'
import { PlainInput, PlainTextarea } from '../PlainInputs'
import {
  BlockOffsetsEditor,
  CardTuningToggleButton,
  CollapsibleTuningDrawer,
  NextWeekHymnsPsalmStyleEditor,
  RegularMeetingsStyleEditor,
  ServiceTitleStyleEditor,
} from './CardTuningPanel'
import { EditorMenu, EditorSection } from './EditorMenu'

interface Page4EditorProps {
  children?: React.ReactNode
  doc: BulletinDocument
  customDefaults?: CustomDefaultsStore
  onUpdateDoc: (updater: (prev: BulletinDocument) => BulletinDocument) => void
  onChangeDensity: (next: PageDensitySettings) => void
  onSaveBlockDefault?: (
    pageKey: PageKey,
    blockKey: string,
    layout: CustomLayoutDefault,
  ) => void
  onSaveServiceTitleStyleDefault?: (
    key: ServiceTitleStyleKey,
    style: ServiceTitleStyle,
  ) => void
  onSaveNextWeekHymnsPsalmStyleDefault?: (
    style: NextWeekHymnsPsalmStyle,
  ) => void
  onSaveRegularMeetingsDefault?: (
    preset: RegularMeetingsDefaultPreset,
  ) => void
  onBeforeBulkChange?: (undoLabel: string, toastMessage?: string) => void
  highlightedSection?: EditorSectionId | null
  expandRequest?: { sectionId: EditorSectionId; seq: number } | null
}

export function Page4Editor({
  children,
  doc,
  customDefaults,
  onUpdateDoc,
  onChangeDensity,
  onSaveBlockDefault,
  onSaveServiceTitleStyleDefault,
  onSaveNextWeekHymnsPsalmStyleDefault,
  onSaveRegularMeetingsDefault,
  onBeforeBulkChange,
  highlightedSection,
  expandRequest,
}: Page4EditorProps) {
  const [nextWeekTuningOpen, setNextWeekTuningOpen] = useState(false)
  const [memoTuningOpen, setMemoTuningOpen] = useState(false)
  const [guidanceTuningOpen, setGuidanceTuningOpen] = useState(false)
  const [regularTuningOpen, setRegularTuningOpen] = useState(false)
  const [openRegularTuningIds, setOpenRegularTuningIds] = useState<Set<string>>(
    () => new Set(),
  )

  const { page4 } = doc
  const density = doc.density.page4

  const updateNextWeek = <K extends keyof NextWeekPreviewData>(
    key: K,
    value: NextWeekPreviewData[K],
  ) => {
    onUpdateDoc((prev) => ({
      ...prev,
      page4: {
        ...prev.page4,
        nextWeek: { ...prev.page4.nextWeek, [key]: value },
      },
    }))
  }

  const updateRegularMeeting = (
    id: string,
    patch: Partial<RegularMeeting>,
  ) => {
    onUpdateDoc((prev) => ({
      ...prev,
      page4: {
        ...prev.page4,
        regularMeetings: prev.page4.regularMeetings.map((rm) =>
          rm.id === id ? { ...rm, ...patch } : rm,
        ),
      },
    }))
  }

  const addRegularMeeting = () => {
    const newId = `rm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
    onUpdateDoc((prev) => ({
      ...prev,
      page4: {
        ...prev.page4,
        regularMeetings: [
          ...prev.page4.regularMeetings,
          {
            id: newId,
            name: '',
            day: '',
            time: '',
            nameLetterSpacing: 0,
            nameScaleX: DEFAULT_REGULAR_MEETING_NAME_SCALE_X,
            dayLetterSpacing: 0,
            dayScaleX: DEFAULT_REGULAR_MEETING_NAME_SCALE_X,
            dayOffsetX: 0,
            timeLetterSpacing: 0,
            timeScaleX: DEFAULT_REGULAR_MEETING_NAME_SCALE_X,
          },
        ],
      },
    }))
  }

  const removeRegularMeeting = (id: string) => {
    setOpenRegularTuningIds((prev) => {
      if (!prev.has(id)) return prev
      const next = new Set(prev)
      next.delete(id)
      return next
    })
    onUpdateDoc((prev) => ({
      ...prev,
      page4: {
        ...prev.page4,
        regularMeetings: prev.page4.regularMeetings.filter(
          (rm) => rm.id !== id,
        ),
      },
    }))
  }

  const toggleRegularTuning = (id: string) => {
    setOpenRegularTuningIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const moveRegularMeeting = (index: number, delta: -1 | 1) => {
    onUpdateDoc((prev) => ({
      ...prev,
      page4: {
        ...prev.page4,
        regularMeetings: moveRegularMeetingItem(
          prev.page4.regularMeetings,
          index,
          delta,
        ),
      },
    }))
  }

  const regularMeetingsColumns = normalizeRegularMeetingsColumns(
    page4.regularMeetingsColumns,
  )
  const regularMeetingsPosition = page4.regularMeetingsPosition ?? 'bottom'
  const regularMeetingsLabelStyle =
    page4.regularMeetingsLabelStyle ?? 'stacked'
  const regularMeetingsStyle = normalizeRegularMeetingsStyle(
    page4.regularMeetingsStyle,
  )
  const regularMeetingsStyleDefault =
    getEffectiveRegularMeetingsStyleDefault(customDefaults)
  const regularMeetingsLayoutDefault =
    getEffectiveRegularMeetingsLayoutDefault(customDefaults)
  const hasAnyRegularItemModified = page4.regularMeetings.some((rm) =>
    isRegularMeetingItemModifiedAgainstDefault(
      rm,
      getEffectiveRegularMeetingItemTuningDefault(rm, customDefaults),
    ),
  )
  const isRegularLayoutModified =
    regularMeetingsColumns !== regularMeetingsLayoutDefault.columns ||
    regularMeetingsPosition !== regularMeetingsLayoutDefault.position ||
    regularMeetingsLabelStyle !== regularMeetingsLayoutDefault.labelStyle
  const isRegularMeetingsStylePanelModified =
    isRegularMeetingsStyleModifiedAgainstDefault(
      regularMeetingsStyle,
      regularMeetingsStyleDefault,
    ) ||
    isRegularLayoutModified ||
    hasAnyRegularItemModified
  const regularMeetingsBlockLayout = getEffectiveBlockLayout(
    density,
    'regularMeetings',
  )
  const isRegularMeetingsModified =
    isBlockLayoutModified(
      'page4',
      'regularMeetings',
      density,
      customDefaults,
    ) || isRegularMeetingsStylePanelModified

  const nextWeekTitleStyle =
    page4.serviceTitleStyle ?? DEFAULT_SERVICE_TITLE_STYLE
  const nextWeekTitleDefault = getEffectiveServiceTitleDefault(
    'page4.serviceTitleStyle',
    customDefaults,
  )
  const nextWeekHymnsPsalmStyle =
    page4.nextWeekHymnsPsalmStyle ?? DEFAULT_NEXT_WEEK_HYMNS_PSALM_STYLE
  const nextWeekHymnsPsalmDefault =
    getEffectiveNextWeekHymnsPsalmDefault(customDefaults)
  const isNextWeekModified =
    isBlockLayoutModified('page4', 'nextWeek', density, customDefaults) ||
    isServiceTitleModifiedAgainstDefault(
      nextWeekTitleStyle,
      nextWeekTitleDefault,
    ) ||
    isNextWeekHymnsPsalmStyleModifiedAgainstDefault(
      nextWeekHymnsPsalmStyle,
      nextWeekHymnsPsalmDefault,
    )

  const highlightClass = (id: EditorSectionId) =>
    highlightedSection === id ? 'editor-section-highlight' : ''

  return (
    <EditorMenu
      initial="p4-next-week"
      expandRequest={expandRequest}
      pageControls={children}
      items={[
        {
          id: 'p4-next-week',
          title: '次週礼拝予告',
          help: '次週の聖書・説教題・讃美歌',
          summary: page4.nextWeek.dateLabel,
        },
        {
          id: 'p4-sermon-memo',
          title: '説教メモ・プロフィール',
          help: '説教の要旨・説教者の紹介文',
          summary: page4.showSermonMemo === false ? '非表示' : '表示',
        },
        {
          id: 'p4-worship-guide',
          title: '礼拝・信仰案内',
          help: '礼拝の心得・信仰生活の案内',
          summary: '固定案内文',
        },
        {
          id: 'p4-regular-meetings',
          title: '定例集会',
          help: '集会名・曜日・開始時刻',
          summary: `${page4.regularMeetings.length}件`,
        },
      ]}
    >
      {/* 次週礼拝予告 */}
      <EditorSection
        sectionId="p4-next-week"
        className={`rounded-lg border border-slate-200 bg-white p-3.5 shadow-2xs ${highlightClass('p4-next-week')}`}
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-800">
            &lt; 次週礼拝予告 &gt;
          </h3>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                onBeforeBulkChange?.(
                  '次週予告の数字・ページ表記整形前',
                  '数字とページ表記（p.）を整えました',
                )
                onUpdateDoc((prev) => ({
                  ...prev,
                  page4: {
                    ...prev.page4,
                    nextWeek: {
                      ...prev.page4.nextWeek,
                      dateLabel: formatWorshipNumerals(
                        prev.page4.nextWeek.dateLabel,
                      ),
                      serviceTitle: formatWorshipNumerals(
                        prev.page4.nextWeek.serviceTitle,
                      ),
                      startTime: formatWorshipNumerals(
                        prev.page4.nextWeek.startTime,
                      ),
                      sermonTitle: formatWorshipNumerals(
                        prev.page4.nextWeek.sermonTitle,
                      ),
                      scripture: formatWorshipNumerals(
                        prev.page4.nextWeek.scripture,
                      ),
                      callToWorship: formatWorshipNumerals(
                        prev.page4.nextWeek.callToWorship,
                      ),
                      hymns: formatWorshipNumerals(prev.page4.nextWeek.hymns),
                      responsivePsalm: formatWorshipNumerals(
                        prev.page4.nextWeek.responsivePsalm,
                      ),
                    },
                  },
                }))
              }}
              title="数字・英字を全角に整形し、ページ表記を半角小文字（p.XX / pp.XX）に統一"
              className="cursor-pointer rounded-[var(--md-sys-shape-corner-full)] border border-[var(--md-sys-color-outline-variant)] bg-transparent px-2.5 py-1 text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)] transition hover:border-[var(--md-sys-color-outline)] hover:bg-[var(--md-sys-state-hover-primary)] hover:text-[var(--md-sys-color-on-surface)]"
            >
              数字表記を整える
            </button>
            <CardTuningToggleButton
              open={nextWeekTuningOpen}
              onToggle={() => setNextWeekTuningOpen((v) => !v)}
              isModified={isNextWeekModified}
              label="次週礼拝予告の間隔・節気名の横幅を微調整"
            />
          </div>
        </div>

        <CollapsibleTuningDrawer open={nextWeekTuningOpen}>
          <div className="mb-3 space-y-2">
            <BlockOffsetsEditor
              title="次週礼拝予告の調整（基準値からの差）"
              pageKey="page4"
              density={density}
              blockKey="nextWeek"
              customDefaults={customDefaults}
              onChangeDensity={onChangeDensity}
              onSaveDefault={
                onSaveBlockDefault
                  ? (layout) => onSaveBlockDefault('page4', 'nextWeek', layout)
                  : undefined
              }
            />
            <ServiceTitleStyleEditor
              title="次週主日・節気名の調整（日付・礼拝名）"
              style={nextWeekTitleStyle}
              defaultStyle={nextWeekTitleDefault}
              hasCustomDefault={Boolean(
                customDefaults?.serviceTitleStyles?.['page4.serviceTitleStyle'],
              )}
              onChange={(next) =>
                onUpdateDoc((prev) => ({
                  ...prev,
                  page4: { ...prev.page4, serviceTitleStyle: next },
                }))
              }
              onSaveDefault={
                onSaveServiceTitleStyleDefault
                  ? (next) =>
                      onSaveServiceTitleStyleDefault(
                        'page4.serviceTitleStyle',
                        next,
                      )
                  : undefined
              }
            />
            <NextWeekHymnsPsalmStyleEditor
              title="讃美歌・交読詩編の調整"
              style={nextWeekHymnsPsalmStyle}
              defaultStyle={nextWeekHymnsPsalmDefault}
              hasCustomDefault={Boolean(
                customDefaults?.nextWeekHymnsPsalmStyle,
              )}
              onChange={(next) =>
                onUpdateDoc((prev) => ({
                  ...prev,
                  page4: { ...prev.page4, nextWeekHymnsPsalmStyle: next },
                }))
              }
              onSaveDefault={onSaveNextWeekHymnsPsalmStyleDefault}
            />
          </div>
        </CollapsibleTuningDrawer>

        <div className="space-y-2.5">
          <div className="grid grid-cols-[6.5rem_1fr_5.5rem] gap-2">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">
                日付表記
              </label>
              <PlainInput
                value={page4.nextWeek.dateLabel}
                onChange={(v) => updateNextWeek('dateLabel', v)}
                placeholder="12月13日"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">
                礼拝名
              </label>
              <PlainInput
                value={page4.nextWeek.serviceTitle}
                onChange={(v) => updateNextWeek('serviceTitle', v)}
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">
                開始時刻
              </label>
              <PlainInput
                value={page4.nextWeek.startTime}
                onChange={(v) => updateNextWeek('startTime', v)}
              />
            </div>
          </div>

          <div className="grid grid-cols-[5rem_1fr] items-center gap-2">
            <span className="text-xs font-medium text-slate-600">説教題</span>
            <PlainInput
              value={page4.nextWeek.sermonTitle}
              onChange={(v) => updateNextWeek('sermonTitle', v)}
            />
          </div>
          <div className="grid grid-cols-[5rem_1fr] items-center gap-2">
            <span className="text-xs font-medium text-slate-600">聖書</span>
            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
              <PlainInput
                aria-label="次週 聖書の箇所"
                value={page4.nextWeek.scripture}
                onChange={(v) => updateNextWeek('scripture', v)}
                placeholder="例：ゼファニヤ3：14〜18"
                className="min-w-[8rem] flex-1"
              />
              <ScripturePageField
                ariaLabelBase="次週 聖書"
                testament={page4.nextWeek.scriptureTestament}
                page={page4.nextWeek.scripturePage}
                onChangeTestament={(v) => updateNextWeek('scriptureTestament', v)}
                onChangePage={(v) => updateNextWeek('scripturePage', v)}
              />
            </div>
          </div>
          <div className="grid grid-cols-[5rem_1fr] items-center gap-2">
            <span className="text-xs font-medium text-slate-600">招詞</span>
            <PlainInput
              value={page4.nextWeek.callToWorship}
              onChange={(v) => updateNextWeek('callToWorship', v)}
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">
                讃美歌
              </label>
              <PlainInput
                aria-label="次週 讃美歌"
                value={page4.nextWeek.hymns}
                onChange={(v) => updateNextWeek('hymns', v)}
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">
                交読詩編
              </label>
              <PlainInput
                aria-label="次週 交読詩編の箇所"
                value={page4.nextWeek.responsivePsalm}
                onChange={(v) => updateNextWeek('responsivePsalm', v)}
                placeholder="例：85：1〜14"
              />
              <PsalmPageField
                ariaLabelBase="次週 交読詩編"
                page={page4.nextWeek.responsivePsalmPage}
                onChangePage={(v) => updateNextWeek('responsivePsalmPage', v)}
                className="mt-1"
              />
            </div>
          </div>
          <div className="grid grid-cols-[5rem_1fr] items-center gap-2">
            <span className="text-xs font-medium text-slate-600">説教</span>
            <PlainInput
              value={page4.nextWeek.preacher}
              onChange={(v) => updateNextWeek('preacher', v)}
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">
                司式者
              </label>
              <PlainInput
                value={page4.nextWeek.presider}
                onChange={(v) => updateNextWeek('presider', v)}
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">
                奏楽者
              </label>
              <PlainInput
                value={page4.nextWeek.organist}
                onChange={(v) => updateNextWeek('organist', v)}
              />
            </div>
          </div>
          <div className="grid grid-cols-[5rem_1fr] items-center gap-2">
            <span className="text-xs font-medium text-slate-600">当番</span>
            <PlainInput
              value={page4.nextWeek.duties}
              onChange={(v) => updateNextWeek('duties', v)}
            />
          </div>
        </div>
      </EditorSection>

      {/* 説教メモ / 説教者プロフィール */}
      <EditorSection
        sectionId="p4-sermon-memo"
        className={`rounded-lg border border-slate-200 bg-white p-3.5 shadow-2xs ${highlightClass('p4-sermon-memo')}`}
      >
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-800">
            説教メモ・プロフィール
          </h3>
          <div className="flex flex-wrap items-center gap-1.5">
            <div
              role="group"
              aria-label="説教メモの表示設定"
              className="inline-flex rounded-md border border-slate-300 bg-white p-0.5 text-[11px]"
            >
              <button
                type="button"
                aria-pressed={page4.showSermonMemo ?? true}
                onClick={() =>
                  onUpdateDoc((prev) => ({
                    ...prev,
                    page4: { ...prev.page4, showSermonMemo: true },
                  }))
                }
                className={`cursor-pointer rounded px-2 py-0.5 font-semibold transition ${
                  (page4.showSermonMemo ?? true)
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                表示
              </button>
              <button
                type="button"
                aria-pressed={page4.showSermonMemo === false}
                onClick={() =>
                  onUpdateDoc((prev) => ({
                    ...prev,
                    page4: { ...prev.page4, showSermonMemo: false },
                  }))
                }
                className={`cursor-pointer rounded px-2 py-0.5 font-semibold transition ${
                  page4.showSermonMemo === false
                    ? 'bg-slate-700 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                非表示
              </button>
            </div>
            <div className="flex gap-1">
              {['≪説教メモ≫', '≪説教者プロフィール≫'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() =>
                    onUpdateDoc((prev) => ({
                      ...prev,
                      page4: { ...prev.page4, sermonMemoHeading: preset },
                    }))
                  }
                  className={`cursor-pointer rounded px-2 py-0.5 text-[11px] font-semibold transition ${
                    page4.sermonMemoHeading === preset
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
            <CardTuningToggleButton
              open={memoTuningOpen}
              onToggle={() => setMemoTuningOpen((v) => !v)}
              isModified={isBlockLayoutModified(
                'page4',
                'sermonMemo',
                density,
                customDefaults,
              )}
              label="説教メモの文字サイズ・行間・間隔を微調整"
            />
          </div>
        </div>

        <CollapsibleTuningDrawer open={memoTuningOpen}>
          <div className="mb-2.5">
            <BlockOffsetsEditor
              title="説教メモの調整（基準値からの差）"
              pageKey="page4"
              density={density}
              blockKey="sermonMemo"
              customDefaults={customDefaults}
              onChangeDensity={onChangeDensity}
              onSaveDefault={
                onSaveBlockDefault
                  ? (layout) =>
                      onSaveBlockDefault('page4', 'sermonMemo', layout)
                  : undefined
              }
            />
          </div>
        </CollapsibleTuningDrawer>

        {page4.showSermonMemo === false && (
          <p className="mb-2 rounded border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-600">
            4面プレビュー・印刷では非表示（入力内容は保持されます）
          </p>
        )}

        <div className={page4.showSermonMemo === false ? 'opacity-70' : undefined}>
          <div className="mb-2">
            <label className="mb-1 block text-[11px] font-medium text-slate-600">
              枠見出し
            </label>
            <PlainInput
              value={page4.sermonMemoHeading}
              onChange={(v) =>
                onUpdateDoc((prev) => ({
                  ...prev,
                  page4: { ...prev.page4, sermonMemoHeading: v },
                }))
              }
            />
          </div>
          <div className="memo-body">
            <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2">
              <label htmlFor="sermon-memo-body" className="text-[11px] font-medium text-slate-600">
                本文<span className="memo-hint">（改行で段落分け）</span>
              </label>
              <span className="font-mono text-[11px] tabular-nums text-slate-500">
                <strong className="font-semibold text-slate-700">
                  {Array.from(page4.sermonMemoBody).length}文字
                </strong>
                （空白・改行除く{' '}
                {
                  Array.from(page4.sermonMemoBody.replace(/[\s\u3000]+/g, ''))
                    .length
                }
                文字）
              </span>
            </div>
            <PlainTextarea
              id="sermon-memo-body"
              rows={8}
              value={page4.sermonMemoBody}
              onChange={(v) =>
                onUpdateDoc((prev) => ({
                  ...prev,
                  page4: { ...prev.page4, sermonMemoBody: v },
                }))
              }
            />
          </div>
        </div>
      </EditorSection>

      {/* 礼拝のために・信仰生活のために */}
      <EditorSection
        sectionId="p4-worship-guide"
        className={`rounded-lg border border-slate-200 bg-white shadow-2xs ${highlightClass('p4-worship-guide')}`}
      >
        <div className="flex items-center justify-between gap-2 px-3.5 py-2">
          <div>
            <h3 className="text-sm font-bold text-slate-800">礼拝・信仰案内</h3>
            <p className="text-[11px] text-slate-500">
              【礼拝のために】・【信仰生活のために】（固定案内文）
            </p>
          </div>
          <CardTuningToggleButton
            open={guidanceTuningOpen}
            onToggle={() => setGuidanceTuningOpen((v) => !v)}
            isModified={isBlockLayoutModified(
              'page4',
              'worshipGuide',
              density,
              customDefaults,
            )}
            label="礼拝・信仰案内の文字サイズ・行間・間隔を微調整"
            compact
          />
        </div>
        {guidanceTuningOpen && (
          <div className="border-t border-slate-200 px-3.5 pb-3">
            <CollapsibleTuningDrawer open={guidanceTuningOpen}>
              <BlockOffsetsEditor
                title="礼拝・信仰案内の調整（基準値からの差）"
                pageKey="page4"
                density={density}
                blockKey="worshipGuide"
                customDefaults={customDefaults}
                onChangeDensity={onChangeDensity}
                onSaveDefault={
                  onSaveBlockDefault
                    ? (layout) =>
                        onSaveBlockDefault('page4', 'worshipGuide', layout)
                    : undefined
                }
              />
            </CollapsibleTuningDrawer>
          </div>
        )}
        <div className="space-y-3 border-t border-slate-200 p-3.5">
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700">
                【礼拝のために】
              </span>
              <button
                type="button"
                onClick={() =>
                  onUpdateDoc((prev) => ({
                    ...prev,
                    page4: {
                      ...prev.page4,
                      forWorship: [...prev.page4.forWorship, ''],
                    },
                  }))
                }
                className="inline-flex cursor-pointer items-center gap-1 rounded border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700"
              >
                <Plus className="h-3 w-3" />
                段落追加
              </button>
            </div>
            <div className="space-y-2">
              {page4.forWorship.map((line, i) => (
                <div key={i} className="flex items-start gap-1.5">
                  <PlainTextarea
                    rows={2}
                    value={line}
                    onChange={(v) =>
                      onUpdateDoc((prev) => ({
                        ...prev,
                        page4: {
                          ...prev.page4,
                          forWorship: prev.page4.forWorship.map((item, idx) =>
                            idx === i ? v : item,
                          ),
                        },
                      }))
                    }
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateDoc((prev) => ({
                        ...prev,
                        page4: {
                          ...prev.page4,
                          forWorship: prev.page4.forWorship.filter(
                            (_, idx) => idx !== i,
                          ),
                        },
                      }))
                    }
                    className="mt-1 cursor-pointer rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              【信仰生活のために】
            </label>
            <PlainTextarea
              rows={3}
              value={page4.forFaithLife}
              onChange={(v) =>
                onUpdateDoc((prev) => ({
                  ...prev,
                  page4: { ...prev.page4, forFaithLife: v },
                }))
              }
            />
          </div>
        </div>
      </EditorSection>

      {/* 定例集会 */}
      <EditorSection
        sectionId="p4-regular-meetings"
        className={`rounded-lg border border-slate-200 bg-white shadow-2xs ${highlightClass('p4-regular-meetings')}`}
      >
        <div className="flex items-center justify-between gap-2 px-3.5 py-2">
          <h3 className="text-sm font-bold text-slate-800">定例集会ボックス（下部固定枠）</h3>
          <CardTuningToggleButton
            open={regularTuningOpen}
            onToggle={() => setRegularTuningOpen((v) => !v)}
            isModified={isRegularMeetingsModified}
            label="定例集会ボックスの文字サイズ・字間・行間・列間隔を微調整"
            compact
          />
        </div>
        {regularTuningOpen && (
          <div className="border-t border-slate-200 px-3.5 pb-3">
            <CollapsibleTuningDrawer open={regularTuningOpen}>
              <div className="space-y-2">
                <RegularMeetingsStyleEditor
                  title="定例集会リストの調整（文字・字間・行間・列間隔）"
                  style={regularMeetingsStyle}
                  defaultStyle={regularMeetingsStyleDefault}
                  hasCustomDefault={hasCustomRegularMeetingsDefault(
                    customDefaults,
                  )}
                  columns={regularMeetingsColumns}
                  baseFontSizePt={regularMeetingsBlockLayout.fontSizePt}
                  baseLineHeight={regularMeetingsBlockLayout.lineHeight}
                  isModified={isRegularMeetingsStylePanelModified}
                  onChange={(next) =>
                    onUpdateDoc((prev) => ({
                      ...prev,
                      page4: { ...prev.page4, regularMeetingsStyle: next },
                    }))
                  }
                  onReset={() =>
                    onUpdateDoc((prev) => ({
                      ...prev,
                      page4: {
                        ...prev.page4,
                        regularMeetingsStyle: {
                          ...regularMeetingsStyleDefault,
                        },
                        regularMeetingsColumns:
                          regularMeetingsLayoutDefault.columns,
                        regularMeetingsPosition:
                          regularMeetingsLayoutDefault.position,
                        regularMeetingsLabelStyle:
                          regularMeetingsLayoutDefault.labelStyle,
                        regularMeetings: prev.page4.regularMeetings.map(
                          (rm) => ({
                            ...rm,
                            ...getEffectiveRegularMeetingItemTuningDefault(
                              rm,
                              customDefaults,
                            ),
                          }),
                        ),
                      },
                    }))
                  }
                  onSavePreset={
                    onSaveRegularMeetingsDefault
                      ? () =>
                          onSaveRegularMeetingsDefault({
                            style: { ...regularMeetingsStyle },
                            columns: regularMeetingsColumns,
                            position: regularMeetingsPosition,
                            labelStyle: regularMeetingsLabelStyle,
                            items: normalizeRegularMeetings(
                              page4.regularMeetings,
                              [],
                            ),
                          })
                      : undefined
                  }
                />
                <BlockOffsetsEditor
                  title="定例集会ボックスの調整（基準値からの差）"
                  pageKey="page4"
                  density={density}
                  blockKey="regularMeetings"
                  customDefaults={customDefaults}
                  onChangeDensity={onChangeDensity}
                  onSaveDefault={
                    onSaveBlockDefault
                      ? (layout) =>
                          onSaveBlockDefault('page4', 'regularMeetings', layout)
                      : undefined
                  }
                />
              </div>
            </CollapsibleTuningDrawer>
          </div>
        )}
        <div className="space-y-3 border-t border-slate-200 p-3.5">
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <span className="mb-1 block text-[11px] font-medium text-slate-600">
                配置位置
              </span>
              <div className="inline-flex w-full rounded-md border border-slate-200 bg-slate-50 p-0.5 text-[11px]">
                {(
                  [
                    { key: 'bottom', label: '下部（現行準拠）' },
                    { key: 'top', label: '上部' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() =>
                      onUpdateDoc((prev) => ({
                        ...prev,
                        page4: {
                          ...prev.page4,
                          regularMeetingsPosition: opt.key,
                        },
                      }))
                    }
                    className={`flex-1 cursor-pointer rounded px-2 py-1 font-semibold transition ${
                      (page4.regularMeetingsPosition ?? 'bottom') === opt.key
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <span className="mb-1 block text-[11px] font-medium text-slate-600">
                ラベル表記
              </span>
              <div className="inline-flex w-full rounded-md border border-slate-200 bg-slate-50 p-0.5 text-[11px]">
                {(
                  [
                    { key: 'stacked', label: '2段（現行準拠）' },
                    { key: 'vertical', label: '縦書き' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() =>
                      onUpdateDoc((prev) => ({
                        ...prev,
                        page4: {
                          ...prev.page4,
                          regularMeetingsLabelStyle: opt.key,
                        },
                      }))
                    }
                    className={`flex-1 cursor-pointer rounded px-2 py-1 font-semibold transition ${
                      (page4.regularMeetingsLabelStyle ?? 'stacked') === opt.key
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="col-span-2">
              <span className="mb-1 block text-[11px] font-medium text-slate-600">
                レイアウト
              </span>
              <div
                className="inline-flex w-full rounded-md border border-slate-200 bg-slate-50 p-0.5 text-[11px]"
                role="group"
                aria-label="定例集会レイアウト"
              >
                {(
                  [
                    { key: 1, label: '1列（現行準拠）' },
                    { key: 2, label: '2列' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    aria-pressed={regularMeetingsColumns === opt.key}
                    onClick={() =>
                      onUpdateDoc((prev) => ({
                        ...prev,
                        page4: {
                          ...prev.page4,
                          regularMeetingsColumns: opt.key,
                        },
                      }))
                    }
                    className={`flex-1 cursor-pointer rounded px-2 py-1 font-semibold transition ${
                      regularMeetingsColumns === opt.key
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="space-y-2">
            {page4.regularMeetings.length > 0 && (
              <div className="grid grid-cols-[minmax(0,1fr)_4.75rem_4rem_auto] items-center gap-1.5 px-0.5 text-[10px] font-medium text-slate-500">
                <span>集会名</span>
                <span>曜日・頻度</span>
                <span>時刻</span>
                <span className="w-[102px]" aria-hidden="true" />
              </div>
            )}
            {page4.regularMeetings.map((rm, idx) => {
              const nameLs = normalizeRegularMeetingNameLetterSpacing(
                rm.nameLetterSpacing,
              )
              const nameScaleX = normalizeRegularMeetingNameScaleX(
                rm.nameScaleX,
              )
              const dayLs = normalizeRegularMeetingNameLetterSpacing(
                rm.dayLetterSpacing,
              )
              const dayScaleX = normalizeRegularMeetingNameScaleX(rm.dayScaleX)
              const dayOffsetX = normalizeRegularMeetingDayOffsetX(
                rm.dayOffsetX,
              )
              const timeLs = normalizeRegularMeetingNameLetterSpacing(
                rm.timeLetterSpacing,
              )
              const timeScaleX = normalizeRegularMeetingNameScaleX(
                rm.timeScaleX,
              )
              const formatLs = (val: number) =>
                `${val > 0 ? '+' : ''}${val.toFixed(2)}em`
              const formatMm = (val: number) =>
                `${val > 0 ? '+' : ''}${val.toFixed(1)}mm`
              const savedItemDefault = findSavedRegularMeetingDefaultItem(
                rm,
                customDefaults,
              )
              const itemDefaultTuning =
                getEffectiveRegularMeetingItemTuningDefault(rm, customDefaults)
              const isItemModified = isRegularMeetingItemModifiedAgainstDefault(
                rm,
                itemDefaultTuning,
              )
              const isItemTuningOpen = openRegularTuningIds.has(rm.id)
              const itemLabel = rm.name || '定例集会'
              return (
                <div key={rm.id} className="space-y-1.5">
                  <div className="grid grid-cols-[minmax(0,1fr)_4.75rem_4rem_auto] items-center gap-1.5">
                    <PlainInput
                      value={rm.name}
                      placeholder="集会名"
                      onChange={(v) => updateRegularMeeting(rm.id, { name: v })}
                    />
                    <PlainInput
                      value={rm.day}
                      placeholder="曜日・頻度"
                      onChange={(v) => updateRegularMeeting(rm.id, { day: v })}
                    />
                    <PlainInput
                      value={rm.time}
                      placeholder="時刻"
                      onChange={(v) => updateRegularMeeting(rm.id, { time: v })}
                    />
                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        aria-expanded={isItemTuningOpen}
                        aria-label={`${itemLabel}の個別調整を開く`}
                        data-modified={isItemModified ? 'true' : 'false'}
                        title="集会名・曜日・時刻を個別調整"
                        onClick={() => toggleRegularTuning(rm.id)}
                        className={`relative inline-flex h-7 w-6 shrink-0 cursor-pointer items-center justify-center rounded border transition ${
                          isItemTuningOpen
                            ? 'border-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]'
                            : isItemModified
                              ? 'border-indigo-300 bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                              : 'border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100 hover:text-slate-700'
                        }`}
                      >
                        <Settings className="h-3.5 w-3.5" />
                        {isItemModified && (
                          <span
                            className="absolute -top-0.5 -right-0.5 h-1.5 w-1.5 rounded-full bg-[var(--theme-primary)] ring-1 ring-white"
                            aria-hidden="true"
                          />
                        )}
                      </button>
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveRegularMeeting(idx, -1)}
                        aria-label={`${itemLabel}を上に移動`}
                        title="上へ移動"
                        className="inline-flex h-7 w-6 shrink-0 cursor-pointer items-center justify-center rounded border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-35"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === page4.regularMeetings.length - 1}
                        onClick={() => moveRegularMeeting(idx, 1)}
                        aria-label={`${itemLabel}を下に移動`}
                        title="下へ移動"
                        className="inline-flex h-7 w-6 shrink-0 cursor-pointer items-center justify-center rounded border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-35"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeRegularMeeting(rm.id)}
                        aria-label={`${itemLabel}を削除`}
                        title="削除"
                        className="inline-flex h-7 w-6 shrink-0 cursor-pointer items-center justify-center rounded border border-slate-200 bg-slate-50 text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  {isItemTuningOpen && (
                    <div className="space-y-2 rounded-md border border-[var(--md-sys-outline-hairline)] bg-[var(--md-sys-color-surface-container-low)] p-2.5 text-[10px]">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-1.5">
                          <span className="font-semibold text-slate-700">
                            個別調整（{itemLabel}）
                          </span>
                          {savedItemDefault && (
                            <span className="shrink-0 rounded bg-indigo-100 px-1.5 py-0.5 text-[9.5px] font-semibold text-indigo-700">
                              基準設定済
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          disabled={!isItemModified}
                          onClick={() =>
                            updateRegularMeeting(rm.id, {
                              ...itemDefaultTuning,
                            })
                          }
                          aria-label={`${itemLabel}の個別調整をリセット`}
                          className="shrink-0 cursor-pointer rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-600 hover:bg-slate-100 disabled:cursor-default disabled:opacity-35"
                        >
                          戻す
                        </button>
                      </div>

                      {/* 1) 集会名 */}
                      <div className="space-y-1">
                        <span className="block text-[10px] font-semibold text-slate-600">
                          集会名
                        </span>
                        <div className="grid grid-cols-2 gap-x-3 gap-y-1">
                          <label className="flex min-w-0 items-center gap-1.5 text-slate-500">
                            <span className="shrink-0">字間</span>
                            <input
                              type="range"
                              aria-label={`${itemLabel}の集会名字間`}
                              min={REGULAR_MEETING_NAME_LETTER_SPACING_BOUNDS.min}
                              max={REGULAR_MEETING_NAME_LETTER_SPACING_BOUNDS.max}
                              step={REGULAR_MEETING_NAME_LETTER_SPACING_BOUNDS.step}
                              value={nameLs}
                              onChange={(e) =>
                                updateRegularMeeting(rm.id, {
                                  nameLetterSpacing:
                                    normalizeRegularMeetingNameLetterSpacing(
                                      parseFloat(e.target.value),
                                    ),
                                })
                              }
                              className="h-1.5 min-w-[2.5rem] flex-1 cursor-pointer accent-[var(--theme-primary)]"
                            />
                            <span
                              data-testid={`regular-meeting-name-ls-${rm.id}`}
                              className={`w-[3.9em] shrink-0 text-right font-mono font-semibold tabular-nums ${
                                Math.abs(nameLs) > 1e-6
                                  ? 'text-indigo-700'
                                  : 'text-slate-700'
                              }`}
                            >
                              {formatLs(nameLs)}
                            </span>
                          </label>
                          <label className="flex min-w-0 items-center gap-1.5 text-slate-500">
                            <span className="shrink-0">横幅</span>
                            <input
                              type="range"
                              aria-label={`${itemLabel}の集会名横幅`}
                              min={REGULAR_MEETING_NAME_SCALE_X_BOUNDS.min}
                              max={REGULAR_MEETING_NAME_SCALE_X_BOUNDS.max}
                              step={REGULAR_MEETING_NAME_SCALE_X_BOUNDS.step}
                              value={nameScaleX}
                              onChange={(e) =>
                                updateRegularMeeting(rm.id, {
                                  nameScaleX: normalizeRegularMeetingNameScaleX(
                                    parseFloat(e.target.value),
                                  ),
                                })
                              }
                              className="h-1.5 min-w-[2.5rem] flex-1 cursor-pointer accent-[var(--theme-primary)]"
                            />
                            <span
                              data-testid={`regular-meeting-name-scale-${rm.id}`}
                              className={`w-[3em] shrink-0 text-right font-mono font-semibold tabular-nums ${
                                nameScaleX !==
                                DEFAULT_REGULAR_MEETING_NAME_SCALE_X
                                  ? 'text-indigo-700'
                                  : 'text-slate-700'
                              }`}
                            >
                              {nameScaleX}%
                            </span>
                          </label>
                        </div>
                      </div>

                      {/* 2) 曜日・頻度 */}
                      <div className="space-y-1 border-t border-slate-200/70 pt-1.5">
                        <span className="block text-[10px] font-semibold text-slate-600">
                          曜日・頻度
                        </span>
                        <div className="grid grid-cols-2 gap-x-3 gap-y-1">
                          <label className="flex min-w-0 items-center gap-1.5 text-slate-500">
                            <span className="shrink-0">字間</span>
                            <input
                              type="range"
                              aria-label={`${itemLabel}の曜日字間`}
                              min={REGULAR_MEETING_NAME_LETTER_SPACING_BOUNDS.min}
                              max={REGULAR_MEETING_NAME_LETTER_SPACING_BOUNDS.max}
                              step={REGULAR_MEETING_NAME_LETTER_SPACING_BOUNDS.step}
                              value={dayLs}
                              onChange={(e) =>
                                updateRegularMeeting(rm.id, {
                                  dayLetterSpacing:
                                    normalizeRegularMeetingNameLetterSpacing(
                                      parseFloat(e.target.value),
                                    ),
                                })
                              }
                              className="h-1.5 min-w-[2.5rem] flex-1 cursor-pointer accent-[var(--theme-primary)]"
                            />
                            <span
                              data-testid={`regular-meeting-day-ls-${rm.id}`}
                              className={`w-[3.9em] shrink-0 text-right font-mono font-semibold tabular-nums ${
                                Math.abs(dayLs) > 1e-6
                                  ? 'text-indigo-700'
                                  : 'text-slate-700'
                              }`}
                            >
                              {formatLs(dayLs)}
                            </span>
                          </label>
                          <label className="flex min-w-0 items-center gap-1.5 text-slate-500">
                            <span className="shrink-0">横幅</span>
                            <input
                              type="range"
                              aria-label={`${itemLabel}の曜日横幅`}
                              min={REGULAR_MEETING_NAME_SCALE_X_BOUNDS.min}
                              max={REGULAR_MEETING_NAME_SCALE_X_BOUNDS.max}
                              step={REGULAR_MEETING_NAME_SCALE_X_BOUNDS.step}
                              value={dayScaleX}
                              onChange={(e) =>
                                updateRegularMeeting(rm.id, {
                                  dayScaleX: normalizeRegularMeetingNameScaleX(
                                    parseFloat(e.target.value),
                                  ),
                                })
                              }
                              className="h-1.5 min-w-[2.5rem] flex-1 cursor-pointer accent-[var(--theme-primary)]"
                            />
                            <span
                              data-testid={`regular-meeting-day-scale-${rm.id}`}
                              className={`w-[3em] shrink-0 text-right font-mono font-semibold tabular-nums ${
                                dayScaleX !==
                                DEFAULT_REGULAR_MEETING_NAME_SCALE_X
                                  ? 'text-indigo-700'
                                  : 'text-slate-700'
                              }`}
                            >
                              {dayScaleX}%
                            </span>
                          </label>
                          <label className="col-span-2 flex min-w-0 items-center gap-1.5 text-slate-500">
                            <span className="shrink-0">X位置</span>
                            <input
                              type="range"
                              aria-label={`${itemLabel}の曜日X位置`}
                              min={REGULAR_MEETING_DAY_OFFSET_X_BOUNDS.min}
                              max={REGULAR_MEETING_DAY_OFFSET_X_BOUNDS.max}
                              step={REGULAR_MEETING_DAY_OFFSET_X_BOUNDS.step}
                              value={dayOffsetX}
                              onChange={(e) =>
                                updateRegularMeeting(rm.id, {
                                  dayOffsetX: normalizeRegularMeetingDayOffsetX(
                                    parseFloat(e.target.value),
                                  ),
                                })
                              }
                              className="h-1.5 min-w-[2.5rem] flex-1 cursor-pointer accent-[var(--theme-primary)]"
                            />
                            <span
                              data-testid={`regular-meeting-day-offset-${rm.id}`}
                              className={`w-[4em] shrink-0 text-right font-mono font-semibold tabular-nums ${
                                Math.abs(dayOffsetX) > 1e-6
                                  ? 'text-indigo-700'
                                  : 'text-slate-700'
                              }`}
                            >
                              {formatMm(dayOffsetX)}
                            </span>
                          </label>
                        </div>
                      </div>

                      {/* 3) 時刻 */}
                      <div className="space-y-1 border-t border-slate-200/70 pt-1.5">
                        <span className="block text-[10px] font-semibold text-slate-600">
                          時刻
                        </span>
                        <div className="grid grid-cols-2 gap-x-3 gap-y-1">
                          <label className="flex min-w-0 items-center gap-1.5 text-slate-500">
                            <span className="shrink-0">字間</span>
                            <input
                              type="range"
                              aria-label={`${itemLabel}の時刻字間`}
                              min={REGULAR_MEETING_NAME_LETTER_SPACING_BOUNDS.min}
                              max={REGULAR_MEETING_NAME_LETTER_SPACING_BOUNDS.max}
                              step={REGULAR_MEETING_NAME_LETTER_SPACING_BOUNDS.step}
                              value={timeLs}
                              onChange={(e) =>
                                updateRegularMeeting(rm.id, {
                                  timeLetterSpacing:
                                    normalizeRegularMeetingNameLetterSpacing(
                                      parseFloat(e.target.value),
                                    ),
                                })
                              }
                              className="h-1.5 min-w-[2.5rem] flex-1 cursor-pointer accent-[var(--theme-primary)]"
                            />
                            <span
                              data-testid={`regular-meeting-time-ls-${rm.id}`}
                              className={`w-[3.9em] shrink-0 text-right font-mono font-semibold tabular-nums ${
                                Math.abs(timeLs) > 1e-6
                                  ? 'text-indigo-700'
                                  : 'text-slate-700'
                              }`}
                            >
                              {formatLs(timeLs)}
                            </span>
                          </label>
                          <label className="flex min-w-0 items-center gap-1.5 text-slate-500">
                            <span className="shrink-0">横幅</span>
                            <input
                              type="range"
                              aria-label={`${itemLabel}の時刻横幅`}
                              min={REGULAR_MEETING_NAME_SCALE_X_BOUNDS.min}
                              max={REGULAR_MEETING_NAME_SCALE_X_BOUNDS.max}
                              step={REGULAR_MEETING_NAME_SCALE_X_BOUNDS.step}
                              value={timeScaleX}
                              onChange={(e) =>
                                updateRegularMeeting(rm.id, {
                                  timeScaleX: normalizeRegularMeetingNameScaleX(
                                    parseFloat(e.target.value),
                                  ),
                                })
                              }
                              className="h-1.5 min-w-[2.5rem] flex-1 cursor-pointer accent-[var(--theme-primary)]"
                            />
                            <span
                              data-testid={`regular-meeting-time-scale-${rm.id}`}
                              className={`w-[3em] shrink-0 text-right font-mono font-semibold tabular-nums ${
                                timeScaleX !==
                                DEFAULT_REGULAR_MEETING_NAME_SCALE_X
                                  ? 'text-indigo-700'
                                  : 'text-slate-700'
                              }`}
                            >
                              {timeScaleX}%
                            </span>
                          </label>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
            {page4.regularMeetings.length === 0 && (
              <p className="rounded-md border border-dashed border-slate-200 bg-slate-50 px-3 py-2 text-center text-[11px] text-slate-500">
                定例集会がありません。「＋ 集会を追加」から追加できます。
              </p>
            )}
            <button
              type="button"
              onClick={addRegularMeeting}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-1 rounded-md border border-dashed border-indigo-300 bg-indigo-50/60 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 transition hover:border-indigo-400 hover:bg-indigo-100/70"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>集会を追加</span>
            </button>
          </div>
        </div>
      </EditorSection>
    </EditorMenu>
  )
}
