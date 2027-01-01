import { confirmMeetingDelete } from './meetingActions'
import React, { useEffect, useRef, useState } from 'react'
import {
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react'
import type {
  BulletinDocument,
  CustomDefaultsStore,
  CustomLayoutDefault,
  EditorSectionId,
  MeetingItem,
  NoticeBullet,
  NoticeItem,
  PageDensitySettings,
  PageKey,
  PersonalNewsSection,
  SeasonalNoticeSection,
} from '../../types/bulletin'
import {
  DEFAULT_MEETING_LETTER_SPACING_EM,
  getEffectiveMeetingLetterSpacing,
  isMeetingLetterSpacingModified,
  MEETING_LETTER_SPACING_BOUNDS,
  normalizeMeetingLetterSpacing,
} from '../../utils/autoFit'
import { isBlockLayoutModified } from '../../utils/customDefaults'
import { formatMeetingTime } from '../../utils/textSanitize'
import { PlainInput, PlainTextarea } from '../PlainInputs'
import {
  BlockOffsetsEditor,
  CardTuningToggleButton,
  CollapsibleTuningDrawer,
} from './CardTuningPanel'
import { EditorMenu, EditorSection } from './EditorMenu'
import { PageImagesSection } from './PageImagesSection'

interface Page2EditorProps {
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
  onBeforeBulkChange?: (undoLabel: string, toastMessage?: string) => void
  highlightedSection?: EditorSectionId | null
  expandRequest?: { sectionId: EditorSectionId; seq: number } | null
  selectedImageId?: string | null
  onSelectImage?: (imageId: string | null) => void
  onToast?: (message: string, tone?: 'info' | 'error') => void
}

const SEASONAL_TITLE_PRESETS = [
  'クリスマス',
  'イースター',
  '創立記念',
  'ペンテコステ',
  '収穫感謝',
] as const

const TAG_PRESETS = [
  '',
  '【伝道委員会】',
  '【社会委員会】',
  '【教育委員会】',
  '【財務委員会】',
  '【礼拝委員会】',
  '【役員会】',
  '【婦人会】',
  '【壮年会】',
  '【青年会】',
  '【聖歌隊】',
]

export function Page2Editor({
  children,
  doc,
  customDefaults,
  onUpdateDoc,
  onChangeDensity,
  onSaveBlockDefault,
  onBeforeBulkChange,
  highlightedSection,
  expandRequest,
  selectedImageId,
  onSelectImage,
  onToast,
}: Page2EditorProps) {
  const [reflectOpen, setReflectOpen] = useState(false)
  const [clearNextAfterReflect, setClearNextAfterReflect] = useState(true)

  const [seasonalTuningOpen, setSeasonalTuningOpen] = useState(false)
  const [meetingsTuningOpen, setMeetingsTuningOpen] = useState(false)
  const [personalTuningOpen, setPersonalTuningOpen] = useState(false)
  const [noticesTuningOpen, setNoticesTuningOpen] = useState(false)
  const [pendingFocusNoticeId, setPendingFocusNoticeId] = useState<string | null>(
    null,
  )
  const noticeSeqRef = useRef(0)
  const noticeCardRefs = useRef<Map<string, HTMLDivElement>>(new Map())
  const noticeTitleRefs = useRef<Map<string, HTMLInputElement>>(new Map())

  const { page2, notices } = doc
  const page2Images = page2.pageImages ?? []
  const density = doc.density.page2
  const seasonalNotice: SeasonalNoticeSection = page2.seasonalNotice ?? {
    enabled: false,
    title: '',
    keepNextWeek: false,
    items: [],
  }
  const hasSeasonalDraft =
    seasonalNotice.title.trim().length > 0 ||
    seasonalNotice.items.some((item) => item.text.trim().length > 0)

  const updateSeasonalNotice = (next: SeasonalNoticeSection) => {
    onUpdateDoc((prev) => ({
      ...prev,
      page2: { ...prev.page2, seasonalNotice: next },
    }))
  }

  const enableSeasonalNotice = () => {
    updateSeasonalNotice({
      ...seasonalNotice,
      enabled: true,
      items:
        seasonalNotice.items.length > 0
          ? seasonalNotice.items
          : [{ id: `sn-${Date.now()}`, text: '' }],
    })
  }

  const disableSeasonalNotice = () => {
    updateSeasonalNotice({
      ...seasonalNotice,
      enabled: false,
    })
  }

  const addSeasonalNoticeItem = () => {
    updateSeasonalNotice({
      ...seasonalNotice,
      enabled: true,
      items: [
        ...seasonalNotice.items,
        { id: `sn-${Date.now()}-${seasonalNotice.items.length}`, text: '' },
      ],
    })
  }

  const moveSeasonalNoticeItem = (idx: number, delta: -1 | 1) => {
    const target = idx + delta
    if (target < 0 || target >= seasonalNotice.items.length) return
    const copy = [...seasonalNotice.items]
    const [removed] = copy.splice(idx, 1)
    copy.splice(target, 0, removed)
    updateSeasonalNotice({ ...seasonalNotice, items: copy })
  }

  const personalNews: PersonalNewsSection = page2.personalNews ?? {
    enabled: false,
    items: [],
  }

  const updatePersonalNews = (next: PersonalNewsSection) => {
    onUpdateDoc((prev) => ({
      ...prev,
      page2: { ...prev.page2, personalNews: next },
    }))
  }

  const enablePersonalNews = () => {
    updatePersonalNews({
      enabled: true,
      items:
        personalNews.items.length > 0
          ? personalNews.items
          : [{ id: `pn-${Date.now()}`, text: '' }],
    })
  }

  const addPersonalNewsItem = () => {
    updatePersonalNews({
      enabled: true,
      items: [
        ...personalNews.items,
        { id: `pn-${Date.now()}-${personalNews.items.length}`, text: '' },
      ],
    })
  }

  const movePersonalNewsItem = (idx: number, delta: -1 | 1) => {
    const target = idx + delta
    if (target < 0 || target >= personalNews.items.length) return
    const copy = [...personalNews.items]
    const [removed] = copy.splice(idx, 1)
    copy.splice(target, 0, removed)
    updatePersonalNews({ ...personalNews, items: copy })
  }

  const handleReflectNextWeek = (mode: 'replace' | 'append') => {
    if (page2.nextWeekMeetings.length === 0) return
    const ts = Date.now()
    const copied: MeetingItem[] = page2.nextWeekMeetings.map((m, idx) => ({
      ...m,
      id: `tw-ref-${ts}-${idx}`,
    }))
    const count = copied.length
    onBeforeBulkChange?.(
      '予定反映前',
      mode === 'replace'
        ? `次週の予定（${count}件）で今週の予定を置き換えました`
        : `次週の予定（${count}件）を今週の予定へ追記しました`,
    )
    onUpdateDoc((prev) => ({
      ...prev,
      page2: {
        ...prev.page2,
        thisWeekMeetings:
          mode === 'replace'
            ? copied
            : [...prev.page2.thisWeekMeetings, ...copied],
        nextWeekMeetings: clearNextAfterReflect
          ? []
          : prev.page2.nextWeekMeetings,
      },
    }))
    setReflectOpen(false)
  }

  const updateMeetingList = (
    field: 'thisWeekMeetings' | 'nextWeekMeetings',
    next: MeetingItem[],
  ) => {
    onUpdateDoc((prev) => ({
      ...prev,
      page2: { ...prev.page2, [field]: next },
    }))
  }

  const updateNotices = (next: NoticeItem[]) => {
    onUpdateDoc((prev) => ({ ...prev, notices: next }))
  }

  const addNotice = (page: 2 | 3 = 2) => {
    const id = `notice-${Date.now()}-${noticeSeqRef.current++}`
    const item: NoticeItem = {
      id,
      title: '',
      tag: '',
      body: '',
      bullet: '○',
      page,
      continueNextWeek: false,
    }
    onUpdateDoc((prev) => ({
      ...prev,
      notices: [item, ...prev.notices],
    }))
    setPendingFocusNoticeId(id)
  }

  useEffect(() => {
    if (!pendingFocusNoticeId) return
    const titleEl = noticeTitleRefs.current.get(pendingFocusNoticeId)
    if (!titleEl) return
    noticeCardRefs.current
      .get(pendingFocusNoticeId)
      ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    titleEl.focus({ preventScroll: true })
    setPendingFocusNoticeId(null)
  }, [pendingFocusNoticeId, notices])

  const moveNotice = (index: number, delta: -1 | 1) => {
    const target = index + delta
    if (target < 0 || target >= notices.length) return
    const copy = [...notices]
    const [removed] = copy.splice(index, 1)
    copy.splice(target, 0, removed)
    updateNotices(copy)
  }

  const highlightClass = (id: EditorSectionId) =>
    highlightedSection === id ? 'editor-section-highlight' : ''

  return (
    <EditorMenu
      initial="p2-this-week"
      expandRequest={expandRequest}
      pageControls={children}
      items={[
        {
          id: 'p2-this-week',
          title: '今週の集会と予定',
          help: '祈祷会・集会の日程',
          summary: `${page2.thisWeekMeetings.length}件`,
        },
        {
          id: 'p2-next-week',
          title: '次週以降の主な集会',
          help: '来週以降の集会名・日時',
          summary: `${page2.nextWeekMeetings.length}件`,
        },
        {
          id: 'p2-seasonal-notice',
          title: '季節・特別案内',
          help: 'クリスマス・イースターの案内',
          summary: seasonalNotice.enabled ? `${seasonalNotice.items.length}件` : hasSeasonalDraft ? '下書きあり' : '非表示',
        },
        {
          id: 'p2-personal-news',
          title: '個人消息',
          help: '転居・入退院などの近況',
          summary: personalNews.enabled ? `${personalNews.items.length}件` : '非表示',
        },
        {
          id: 'p2-reports',
          title: '報告',
          help: '行事や委員会の報告文',
          summary: page2.reports.trim() ? '入力済み' : '未入力',
        },
        {
          id: 'p2-notices',
          title: 'お知らせ',
          help: '行事案内・教会からの連絡',
          summary: `全${notices.length}件`,
        },
        {
          id: 'p2-images',
          title: '挿入画像（フリー配置）',
          help: '余白のイラスト・写真・QR',
          summary: page2Images.length > 0 ? `${page2Images.length}枚` : 'なし',
        },
      ]}
    >
      {/* 季節・特別案内セクション（今週の集会と予定の直上・任意表示） */}
      {!seasonalNotice.enabled ? (
        <EditorSection sectionId="p2-seasonal-notice" className="text-center">
          <h3 className="mb-2 text-left text-sm font-bold text-slate-800">季節・特別案内</h3>
          <button
            type="button"
            onClick={enableSeasonalNotice}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-indigo-400 hover:bg-indigo-50/50 hover:text-indigo-700"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>季節・特別案内を追加</span>
            {hasSeasonalDraft && (
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                下書きあり
              </span>
            )}
          </button>
        </EditorSection>
      ) : (
        <EditorSection
          sectionId="p2-seasonal-notice"
          className={`rounded-lg border border-slate-200 bg-white p-3.5 shadow-2xs ${highlightClass('p2-seasonal-notice')}`}
        >
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-800">
                季節・特別案内セクション
              </h3>
              <p className="text-[11px] text-slate-500">
                2面「今週の集会と予定」の直上に表示されます（【】・行頭○は自動付与）
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                role="switch"
                aria-checked={seasonalNotice.enabled}
                onClick={disableSeasonalNotice}
                title="チェックを外すと非表示になります（入力内容は保持）"
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-indigo-200 bg-indigo-50 px-2 py-1 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
              >
                <span className="inline-block h-2 w-2 rounded-full bg-indigo-600" />
                表示 ON
              </button>
              <CardTuningToggleButton
                open={seasonalTuningOpen}
                onToggle={() => setSeasonalTuningOpen((v) => !v)}
                isModified={isBlockLayoutModified(
                  'page2',
                  'seasonalNotice',
                  density,
                  customDefaults,
                )}
                label="季節・特別案内の文字サイズ・行間・間隔を微調整"
                compact
              />
            </div>
          </div>

          <CollapsibleTuningDrawer open={seasonalTuningOpen}>
            <div className="mb-3">
              <BlockOffsetsEditor
                title="季節・特別案内の調整（基準値からの差）"
                pageKey="page2"
                density={density}
                blockKey="seasonalNotice"
                customDefaults={customDefaults}
                onChangeDensity={onChangeDensity}
                onSaveDefault={
                  onSaveBlockDefault
                    ? (layout) =>
                        onSaveBlockDefault('page2', 'seasonalNotice', layout)
                    : undefined
                }
              />
            </div>
          </CollapsibleTuningDrawer>

          <div className="space-y-3">
            <div>
              <div className="mb-1 flex flex-wrap items-center justify-between gap-1.5">
                <label className="text-xs font-medium text-slate-600">
                  セクションタイトル（直接入力）
                </label>
                <div className="flex flex-wrap items-center gap-1">
                  {SEASONAL_TITLE_PRESETS.map((preset) => {
                    const active = seasonalNotice.title.trim() === preset
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() =>
                          updateSeasonalNotice({
                            ...seasonalNotice,
                            title: preset,
                          })
                        }
                        className={`cursor-pointer rounded border px-2 py-0.5 text-[11px] font-semibold transition ${
                          active
                            ? 'border-indigo-500 bg-indigo-600 text-white'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700'
                        }`}
                      >
                        {preset}
                      </button>
                    )
                  })}
                </div>
              </div>
              <PlainInput
                value={seasonalNotice.title}
                onChange={(v) =>
                  updateSeasonalNotice({ ...seasonalNotice, title: v })
                }
                placeholder="例: クリスマス、イースター（【】は自動で付きます）"
              />
            </div>

            <label className="flex cursor-pointer items-center gap-1.5 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={seasonalNotice.keepNextWeek}
                onChange={(e) =>
                  updateSeasonalNotice({
                    ...seasonalNotice,
                    keepNextWeek: e.target.checked,
                  })
                }
                className="accent-indigo-600"
              />
              <span className="font-medium">次週も継続</span>
              <span className="text-[11px] text-slate-500">
                （「次週へ繰越」実行時も内容を維持）
              </span>
            </label>

            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-600">
                  案内項目リスト
                </span>
                <button
                  type="button"
                  onClick={addSeasonalNoticeItem}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                >
                  <Plus className="h-3.5 w-3.5" />
                  項目を追加
                </button>
              </div>

              {seasonalNotice.items.length === 0 ? (
                <p className="text-xs text-slate-400">
                  項目がありません。「＋ 項目を追加」から入力行を追加できます。
                </p>
              ) : (
                <div className="space-y-2">
                  {seasonalNotice.items.map((item, idx) => (
                    <div key={item.id} className="flex items-start gap-1.5">
                      <PlainTextarea
                        rows={2}
                        value={item.text}
                        onChange={(v) =>
                          updateSeasonalNotice({
                            ...seasonalNotice,
                            items: seasonalNotice.items.map((x) =>
                              x.id === item.id ? { ...x, text: v } : x,
                            ),
                          })
                        }
                        placeholder="例: 12月24日(木) 19:00よりキャンドルサービスを行います。"
                      />
                      <div className="flex shrink-0 flex-col items-center gap-0.5 pt-0.5">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveSeasonalNoticeItem(idx, -1)}
                          className="cursor-pointer rounded p-1 text-slate-400 hover:bg-slate-100 disabled:opacity-30"
                          title="上へ"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === seasonalNotice.items.length - 1}
                          onClick={() => moveSeasonalNoticeItem(idx, 1)}
                          className="cursor-pointer rounded p-1 text-slate-400 hover:bg-slate-100 disabled:opacity-30"
                          title="下へ"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateSeasonalNotice({
                              ...seasonalNotice,
                              items: seasonalNotice.items.filter(
                                (x) => x.id !== item.id,
                              ),
                            })
                          }
                          className="cursor-pointer rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                          title="行を削除"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </EditorSection>
      )}

      <MeetingListSection
        sectionId="p2-this-week"
        highlighted={highlightedSection === 'p2-this-week'}
        title="【今週の集会と予定】"
        items={page2.thisWeekMeetings}
        onChange={(next) => updateMeetingList('thisWeekMeetings', next)}
        headerActions={
          <>
            <button
              type="button"
              disabled={page2.nextWeekMeetings.length === 0}
              onClick={() => setReflectOpen((v) => !v)}
              title="「次週以降の主な集会」の内容を今週の予定へ一括反映します"
              className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ArrowDownToLine className="h-3.5 w-3.5" />
              次週の予定を今週へ反映
            </button>
            <CardTuningToggleButton
              open={meetingsTuningOpen}
              onToggle={() => setMeetingsTuningOpen((v) => !v)}
              isModified={isBlockLayoutModified(
                'page2',
                'meetings',
                density,
                customDefaults,
              )}
              label="集会予定（今週・次週）の文字サイズ・行間・間隔を微調整"
            />
          </>
        }
        tuningDrawer={
          <CollapsibleTuningDrawer open={meetingsTuningOpen}>
            <div className="mb-3">
              <BlockOffsetsEditor
                title="集会予定（今週・次週）の調整（基準値からの差）"
                pageKey="page2"
                density={density}
                blockKey="meetings"
                customDefaults={customDefaults}
                onChangeDensity={onChangeDensity}
                onSaveDefault={
                  onSaveBlockDefault
                    ? (layout) =>
                        onSaveBlockDefault('page2', 'meetings', layout)
                    : undefined
                }
              />
            </div>
          </CollapsibleTuningDrawer>
        }
        topBanner={
          reflectOpen &&
          page2.nextWeekMeetings.length > 0 && (
            <div className="mb-3 rounded-md border border-emerald-200 bg-emerald-50/70 p-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-emerald-900">
                  次週以降の主な集会（{page2.nextWeekMeetings.length}
                  件）を今週へ反映
                </span>
                <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-emerald-900">
                  <input
                    type="checkbox"
                    checked={clearNextAfterReflect}
                    onChange={(e) =>
                      setClearNextAfterReflect(e.target.checked)
                    }
                    className="accent-emerald-600"
                  />
                  反映後に「次週以降の主な集会」をクリアする
                </label>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleReflectNextWeek('replace')}
                  className="cursor-pointer rounded-md bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                >
                  置き換えて反映
                </button>
                <button
                  type="button"
                  onClick={() => handleReflectNextWeek('append')}
                  className="cursor-pointer rounded-md border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
                >
                  末尾に追記
                </button>
                <button
                  type="button"
                  onClick={() => setReflectOpen(false)}
                  className="ml-auto cursor-pointer rounded px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-200"
                >
                  キャンセル
                </button>
              </div>
            </div>
          )
        }
      />

      <MeetingListSection
        sectionId="p2-next-week"
        highlighted={highlightedSection === 'p2-next-week'}
        title="【次週以降の主な集会】"
        items={page2.nextWeekMeetings}
        onChange={(next) => updateMeetingList('nextWeekMeetings', next)}
      />

      {/* 個人消息（追加・削除可能） */}
      {!personalNews.enabled ? (
        <EditorSection sectionId="p2-personal-news" className="text-center">
          <h3 className="mb-2 text-left text-sm font-bold text-slate-800">個人消息</h3>
          <button
            type="button"
            onClick={enablePersonalNews}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-indigo-400 hover:bg-indigo-50/50 hover:text-indigo-700"
          >
            <Plus className="h-3.5 w-3.5" />
            【個人消息】セクションを追加
          </button>
        </EditorSection>
      ) : (
        <EditorSection
          sectionId="p2-personal-news"
          className={`rounded-lg border border-slate-200 bg-white p-3.5 shadow-2xs ${highlightClass('p2-personal-news')}`}
        >
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-800">【個人消息】</h3>
              <p className="text-[11px] text-slate-500">
                2面「次週以降の主な集会」の下に表示されます（各項目の先頭に白丸が自動付与されます）
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={addPersonalNewsItem}
                className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
              >
                <Plus className="h-3.5 w-3.5" />
                行追加
              </button>
              <button
                type="button"
                onClick={() => updatePersonalNews({ enabled: false, items: [] })}
                className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2 py-1 text-xs font-semibold text-red-700 hover:bg-red-100"
              >
                <Trash2 className="h-3.5 w-3.5" />
                セクション削除
              </button>
              <CardTuningToggleButton
                open={personalTuningOpen}
                onToggle={() => setPersonalTuningOpen((v) => !v)}
                isModified={isBlockLayoutModified(
                  'page2',
                  'personalAndReports',
                  density,
                  customDefaults,
                )}
                label="個人消息・報告の文字サイズ・行間・間隔を微調整"
                compact
              />
            </div>
          </div>

          <CollapsibleTuningDrawer open={personalTuningOpen}>
            <div className="mb-3">
              <BlockOffsetsEditor
                title="個人消息・報告の調整（基準値からの差）"
                pageKey="page2"
                density={density}
                blockKey="personalAndReports"
                customDefaults={customDefaults}
                onChangeDensity={onChangeDensity}
                onSaveDefault={
                  onSaveBlockDefault
                    ? (layout) =>
                        onSaveBlockDefault(
                          'page2',
                          'personalAndReports',
                          layout,
                        )
                    : undefined
                }
              />
            </div>
          </CollapsibleTuningDrawer>

          {personalNews.items.length === 0 ? (
            <p className="text-xs text-slate-400">
              項目がありません。「＋ 行追加」から入力行を追加できます。
            </p>
          ) : (
            <div className="space-y-2">
              {personalNews.items.map((item, idx) => (
                <div key={item.id} className="flex items-start gap-1.5">
                  <PlainTextarea
                    rows={2}
                    value={item.text}
                    onChange={(v) =>
                      updatePersonalNews({
                        ...personalNews,
                        items: personalNews.items.map((x) =>
                          x.id === item.id ? { ...x, text: v } : x,
                        ),
                      })
                    }
                    placeholder="例: 〇〇さんが退院されました。お祈りください。"
                  />
                  <div className="flex shrink-0 flex-col items-center gap-0.5 pt-0.5">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => movePersonalNewsItem(idx, -1)}
                      className="cursor-pointer rounded p-1 text-slate-400 hover:bg-slate-100 disabled:opacity-30"
                      title="上へ"
                    >
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === personalNews.items.length - 1}
                      onClick={() => movePersonalNewsItem(idx, 1)}
                      className="cursor-pointer rounded p-1 text-slate-400 hover:bg-slate-100 disabled:opacity-30"
                      title="下へ"
                    >
                      <ArrowDown className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updatePersonalNews({
                          ...personalNews,
                          items: personalNews.items.filter(
                            (x) => x.id !== item.id,
                          ),
                        })
                      }
                      className="cursor-pointer rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      title="行を削除"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </EditorSection>
      )}

      {/* 報告（任意・空欄時非表示） */}
      <EditorSection
        sectionId="p2-reports"
        className={`rounded-lg border border-slate-200 bg-white shadow-2xs ${highlightClass('p2-reports')}`}
      >
        <div className="flex items-center justify-between gap-2 px-3.5 py-2">
          <h3 className="text-sm font-bold text-slate-800">【報告】（空欄時は自動非表示）</h3>
          {!personalNews.enabled && (
            <CardTuningToggleButton
              open={personalTuningOpen}
              onToggle={() => setPersonalTuningOpen((v) => !v)}
              isModified={isBlockLayoutModified(
                'page2',
                'personalAndReports',
                density,
                customDefaults,
              )}
              label="個人消息・報告の文字サイズ・行間・間隔を微調整"
              compact
            />
          )}
        </div>
        {!personalNews.enabled && personalTuningOpen && (
          <div className="border-t border-slate-200 px-3.5 pb-3">
            <CollapsibleTuningDrawer open={personalTuningOpen}>
              <BlockOffsetsEditor
                title="個人消息・報告の調整（基準値からの差）"
                pageKey="page2"
                density={density}
                blockKey="personalAndReports"
                customDefaults={customDefaults}
                onChangeDensity={onChangeDensity}
                onSaveDefault={
                  onSaveBlockDefault
                    ? (layout) =>
                        onSaveBlockDefault(
                          'page2',
                          'personalAndReports',
                          layout,
                        )
                    : undefined
                }
              />
            </CollapsibleTuningDrawer>
          </div>
        )}
        <div className="space-y-3 border-t border-slate-200 p-3.5">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              【報告】
            </label>
            <PlainTextarea
              rows={2}
              value={page2.reports}
              onChange={(v) =>
                onUpdateDoc((prev) => ({
                  ...prev,
                  page2: { ...prev.page2, reports: v },
                }))
              }
              placeholder="空欄の場合はプレビュー・印刷に表示されません"
            />
          </div>
        </div>
      </EditorSection>

      {/* お知らせカード管理（2面・3面共通管理） */}
      <EditorSection
        sectionId="p2-notices"
        className={`rounded-lg border border-slate-200 bg-white p-3.5 shadow-2xs ${highlightClass('p2-notices')}`}
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-800">
              【お知らせ】（2面・3面配置切替）
            </h3>
            <p className="text-[11px] text-slate-500">
              2面から溢れる項目は「3面」ボタンで後半ページへ移動できます
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => addNotice(2)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-indigo-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <Plus className="h-3.5 w-3.5" />
              追加
            </button>
            <CardTuningToggleButton
              open={noticesTuningOpen}
              onToggle={() => setNoticesTuningOpen((v) => !v)}
              isModified={isBlockLayoutModified(
                'page2',
                'notices',
                density,
                customDefaults,
              )}
              label="2面お知らせの文字サイズ・行間・間隔を微調整"
            />
          </div>
        </div>

        <CollapsibleTuningDrawer open={noticesTuningOpen}>
          <div className="mb-3">
            <BlockOffsetsEditor
              title="2面お知らせの調整（基準値からの差）"
              pageKey="page2"
              density={density}
              blockKey="notices"
              customDefaults={customDefaults}
              onChangeDensity={onChangeDensity}
              onSaveDefault={
                onSaveBlockDefault
                  ? (layout) => onSaveBlockDefault('page2', 'notices', layout)
                  : undefined
              }
            />
          </div>
        </CollapsibleTuningDrawer>

        <div className="space-y-3">
          {notices.map((notice, idx) => (
            <div
              key={notice.id}
              ref={(el) => {
                if (el) noticeCardRefs.current.set(notice.id, el)
                else noticeCardRefs.current.delete(notice.id)
              }}
              className={`rounded-lg border p-3 transition ${
                notice.page === 2
                  ? 'border-slate-200 bg-slate-50/70'
                  : 'border-amber-200 bg-amber-50/40'
              }`}
            >
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[11px] font-bold text-slate-700">
                    #{idx + 1}
                  </span>
                  <div className="inline-flex rounded-md border border-slate-300 bg-white p-0.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() =>
                        updateNotices(
                          notices.map((n) =>
                            n.id === notice.id ? { ...n, page: 2 } : n,
                          ),
                        )
                      }
                      className={`cursor-pointer rounded px-2 py-0.5 font-semibold ${
                        notice.page === 2
                          ? 'bg-indigo-600 text-white'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      2面
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateNotices(
                          notices.map((n) =>
                            n.id === notice.id ? { ...n, page: 3 } : n,
                          ),
                        )
                      }
                      className={`cursor-pointer rounded px-2 py-0.5 font-semibold ${
                        notice.page === 3
                          ? 'bg-amber-600 text-white'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      3面
                    </button>
                  </div>

                  <div className="inline-flex rounded-md border border-slate-300 bg-white p-0.5 text-[11px]">
                    {(
                      [
                        { key: '○', label: '○' },
                        { key: '●', label: '●' },
                        { key: 'none', label: 'なし' },
                      ] as Array<{ key: NoticeBullet; label: string }>
                    ).map((bOpt) => (
                      <button
                        key={bOpt.key}
                        type="button"
                        onClick={() =>
                          updateNotices(
                            notices.map((n) =>
                              n.id === notice.id
                                ? { ...n, bullet: bOpt.key }
                                : n,
                            ),
                          )
                        }
                        className={`cursor-pointer rounded px-1.5 py-0.5 font-semibold ${
                          (notice.bullet ?? '●') === bOpt.key
                            ? 'bg-slate-700 text-white'
                            : 'text-slate-600 hover:bg-slate-100'
                        }`}
                        title="行頭記号"
                      >
                        {bOpt.label}
                      </button>
                    ))}
                  </div>

                  <label className="ml-1 flex cursor-pointer items-center gap-1 text-[11px] text-slate-700">
                    <input
                      type="checkbox"
                      checked={notice.continueNextWeek}
                      onChange={(e) =>
                        updateNotices(
                          notices.map((n) =>
                            n.id === notice.id
                              ? { ...n, continueNextWeek: e.target.checked }
                              : n,
                          ),
                        )
                      }
                      className="accent-indigo-600"
                    />
                    次週も継続
                  </label>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveNotice(idx, -1)}
                    className="cursor-pointer rounded p-1 text-slate-500 hover:bg-slate-200 disabled:opacity-30"
                    title="上へ移動"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === notices.length - 1}
                    onClick={() => moveNotice(idx, 1)}
                    className="cursor-pointer rounded p-1 text-slate-500 hover:bg-slate-200 disabled:opacity-30"
                    title="下へ移動"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateNotices(notices.filter((n) => n.id !== notice.id))
                    }
                    className="cursor-pointer rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    title="削除"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-[1fr_9rem] gap-2">
                <PlainInput
                  ref={(el) => {
                    if (el) noticeTitleRefs.current.set(notice.id, el)
                    else noticeTitleRefs.current.delete(notice.id)
                  }}
                  value={notice.title}
                  onChange={(v) =>
                    updateNotices(
                      notices.map((n) =>
                        n.id === notice.id ? { ...n, title: v } : n,
                      ),
                    )
                  }
                  placeholder="見出し（空欄も可）"
                />
                <div className="flex gap-1">
                  <PlainInput
                    value={notice.tag}
                    onChange={(v) =>
                      updateNotices(
                        notices.map((n) =>
                          n.id === notice.id ? { ...n, tag: v } : n,
                        ),
                      )
                    }
                    placeholder="【委員会】"
                  />
                  <select
                    aria-label="担当委員会タグ選択"
                    value={TAG_PRESETS.includes(notice.tag) ? notice.tag : ''}
                    onChange={(e) =>
                      updateNotices(
                        notices.map((n) =>
                          n.id === notice.id
                            ? { ...n, tag: e.target.value }
                            : n,
                        ),
                      )
                    }
                    className="w-6 shrink-0 cursor-pointer rounded border border-slate-300 bg-white text-xs text-slate-600"
                    title="定型タグから選択"
                  >
                    {TAG_PRESETS.map((t) => (
                      <option key={t || 'none'} value={t}>
                        {t || '（なし）'}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="mt-2">
                <PlainTextarea
                  rows={3}
                  value={notice.body}
                  onChange={(v) =>
                    updateNotices(
                      notices.map((n) =>
                        n.id === notice.id ? { ...n, body: v } : n,
                      ),
                    )
                  }
                  placeholder="本文（ペースト時は自動で書式が除去されます）"
                />
              </div>
            </div>
          ))}
        </div>
      </EditorSection>

      {/* 挿入画像（フリー配置） */}
      <PageImagesSection
        pageKey="page2"
        sectionId="p2-images"
        images={page2Images}
        selectedImageId={selectedImageId}
        onSelectImage={onSelectImage}
        onChangeImages={(next) =>
          onUpdateDoc((prev) => ({
            ...prev,
            page2: { ...prev.page2, pageImages: next },
          }))
        }
        highlighted={highlightedSection === 'p2-images'}
        onToast={onToast}
      />
    </EditorMenu>
  )
}

function formatMeetingLetterSpacing(value: number): string {
  if (Math.abs(value) < 1e-6) return '0.00em'
  const sign = value > 0 ? '+' : ''
  return `${sign}${value.toFixed(2)}em`
}

function MeetingListSection({
  sectionId,
  highlighted,
  title,
  items,
  onChange,
  headerActions,
  tuningDrawer,
  topBanner,
}: {
  sectionId: EditorSectionId
  highlighted: boolean
  title: string
  items: MeetingItem[]
  onChange: (next: MeetingItem[]) => void
  headerActions?: React.ReactNode
  tuningDrawer?: React.ReactNode
  topBanner?: React.ReactNode
}) {
  const [openSpacingIds, setOpenSpacingIds] = useState<Set<string>>(
    () => new Set(),
  )

  const toggleSpacing = (id: string) => {
    setOpenSpacingIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const updateLetterSpacing = (id: string, value: number) => {
    const normalized = normalizeMeetingLetterSpacing(value)
    onChange(
      items.map((m) => {
        if (m.id !== id) return m
        if (normalized === undefined) {
          const rest = { ...m }
          delete rest.letterSpacing
          return rest
        }
        return { ...m, letterSpacing: normalized }
      }),
    )
  }

  const addItem = () => {
    onChange([
      ...items,
      {
        id: `m-${Date.now()}`,
        dateText: '',
        sameAsAbove: items.length > 0,
        title: '',
        time: '',
      },
    ])
  }

  const move = (idx: number, delta: -1 | 1) => {
    const target = idx + delta
    if (target < 0 || target >= items.length) return
    const copy = [...items]
    const [removed] = copy.splice(idx, 1)
    copy.splice(target, 0, removed)
    onChange(copy)
  }

  return (
    <EditorSection
      sectionId={sectionId}
      className={`rounded-lg border border-slate-200 bg-white p-3.5 shadow-2xs ${
        highlighted ? 'editor-section-highlight' : ''
      }`}
    >
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-slate-800">{title}</h3>
        <div className="flex flex-wrap items-center gap-1.5">
          {headerActions}
          <button
            type="button"
            onClick={addItem}
            className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
          >
            <Plus className="h-3.5 w-3.5" />
            行追加
          </button>
        </div>
      </div>

      {tuningDrawer}
      {topBanner}

      <div className="space-y-1.5">
        {items.map((item, idx) => {
          const isOpen = openSpacingIds.has(item.id)
          const effectiveLs = getEffectiveMeetingLetterSpacing(
            item.letterSpacing,
          )
          const isModified = isMeetingLetterSpacingModified(item.letterSpacing)
          return (
            <div key={item.id}>
              <div className="meeting-row grid grid-cols-[6.4rem_2.4rem_1fr_8.2rem_auto] items-center gap-1.5">
                <PlainInput
                  value={item.sameAsAbove ? '' : item.dateText}
                  disabled={item.sameAsAbove}
                  onChange={(v) =>
                    onChange(
                      items.map((m) =>
                        m.id === item.id ? { ...m, dateText: v } : m,
                      ),
                    )
                  }
                  placeholder={item.sameAsAbove ? '〃' : '12月06日(日)'}
                  className={item.sameAsAbove ? 'bg-slate-100 text-center' : ''}
                />
                <label className="flex cursor-pointer items-center justify-center gap-0.5 text-[11px] text-slate-600">
                  <input
                    type="checkbox"
                    checked={item.sameAsAbove}
                    onChange={(e) =>
                      onChange(
                        items.map((m) =>
                          m.id === item.id
                            ? { ...m, sameAsAbove: e.target.checked }
                            : m,
                        ),
                      )
                    }
                    className="accent-indigo-600"
                  />
                  〃
                </label>
                <PlainInput
                  value={item.title}
                  onChange={(v) =>
                    onChange(
                      items.map((m) =>
                        m.id === item.id ? { ...m, title: v } : m,
                      ),
                    )
                  }
                  placeholder="集会名・内容"
                />
                <PlainInput
                  value={item.time}
                  onChange={(v) =>
                    onChange(
                      items.map((m) =>
                        m.id === item.id ? { ...m, time: v } : m,
                      ),
                    )
                  }
                  onBlur={() => {
                    const normalized = formatMeetingTime(item.time)
                    if (normalized !== item.time) {
                      onChange(
                        items.map((m) =>
                          m.id === item.id ? { ...m, time: normalized } : m,
                        ),
                      )
                    }
                  }}
                  placeholder="時刻"
                />
                <div className="meeting-actions flex items-center">
                  <button
                    type="button"
                    aria-label={
                      item.title ? `${item.title}の字間を調整` : '字間を調整'
                    }
                    aria-expanded={isOpen}
                    data-modified={isModified ? 'true' : 'false'}
                    title={`字間を調整（現在: ${formatMeetingLetterSpacing(effectiveLs)}）`}
                    onClick={() => toggleSpacing(item.id)}
                    className={`relative cursor-pointer rounded px-1.5 py-1 text-[11px] font-bold leading-none transition ${
                      isOpen || isModified
                        ? 'border border-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]'
                        : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700'
                    }`}
                  >
                    字
                    {isModified && (
                      <span
                        className="absolute -top-0.5 -right-0.5 h-1.5 w-1.5 rounded-full bg-[var(--theme-primary)]"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                  <button
                    type="button"
                    aria-label="上へ移動"
                    disabled={idx === 0}
                    onClick={() => move(idx, -1)}
                    className="cursor-pointer rounded p-1 text-slate-400 hover:bg-slate-100 disabled:opacity-30"
                  >
                    <ArrowUp className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    aria-label="下へ移動"
                    disabled={idx === items.length - 1}
                    onClick={() => move(idx, 1)}
                    className="cursor-pointer rounded p-1 text-slate-400 hover:bg-slate-100 disabled:opacity-30"
                  >
                    <ArrowDown className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    aria-label="行を削除"
                    onClick={() => {
                      if (!confirmMeetingDelete()) return
                      setOpenSpacingIds((prev) => {
                        if (!prev.has(item.id)) return prev
                        const next = new Set(prev)
                        next.delete(item.id)
                        return next
                      })
                      onChange(items.filter((m) => m.id !== item.id))
                    }}
                    className="cursor-pointer rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>

              {isOpen && (
                <div className="mt-1 flex flex-wrap items-center gap-2 rounded-md border border-[var(--md-sys-outline-hairline)] bg-[var(--md-sys-color-surface-container-low)] px-2.5 py-1.5">
                  <span className="shrink-0 text-[11px] font-medium text-slate-600">
                    字間
                  </span>
                  <input
                    type="range"
                    aria-label={item.title ? `${item.title}の字間` : '字間'}
                    min={MEETING_LETTER_SPACING_BOUNDS.min}
                    max={MEETING_LETTER_SPACING_BOUNDS.max}
                    step={MEETING_LETTER_SPACING_BOUNDS.step}
                    value={effectiveLs}
                    onChange={(e) =>
                      updateLetterSpacing(item.id, parseFloat(e.target.value))
                    }
                    className="h-1.5 min-w-[7rem] flex-1 cursor-pointer accent-[var(--theme-primary)]"
                  />
                  <span className="w-[4.4em] shrink-0 text-right font-mono text-[11px] font-semibold tabular-nums text-slate-800">
                    {formatMeetingLetterSpacing(effectiveLs)}
                  </span>
                  <button
                    type="button"
                    disabled={!isModified}
                    onClick={() =>
                      updateLetterSpacing(
                        item.id,
                        DEFAULT_MEETING_LETTER_SPACING_EM,
                      )
                    }
                    className="inline-flex shrink-0 cursor-pointer items-center gap-0.5 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-600 hover:bg-slate-100 disabled:cursor-default disabled:opacity-35"
                  >
                    <RotateCcw className="h-2.5 w-2.5" />
                    リセット
                  </button>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </EditorSection>
  )
}
