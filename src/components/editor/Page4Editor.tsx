import { useState } from 'react'
import { ChevronDown, ChevronRight, Plus, Trash2 } from 'lucide-react'
import type {
  BulletinDocument,
  NextWeekPreviewData,
  RegularMeeting,
} from '../../types/bulletin'
import { PlainInput, PlainTextarea } from '../PlainInputs'
import { formatWorshipNumerals } from '../../utils/textSanitize'

interface Page4EditorProps {
  doc: BulletinDocument
  onUpdateDoc: (updater: (prev: BulletinDocument) => BulletinDocument) => void
}

export function Page4Editor({ doc, onUpdateDoc }: Page4EditorProps) {
  const [guidanceOpen, setGuidanceOpen] = useState(false)
  const [regularOpen, setRegularOpen] = useState(false)
  const { page4 } = doc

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

  return (
    <div className="space-y-4">
      {/* 次週礼拝予告 */}
      <section className="rounded-lg border border-slate-200 bg-white p-3.5 shadow-2xs">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-800">
            &lt; 次週礼拝予告 &gt;
          </h3>
          <button
            type="button"
            onClick={() =>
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
            }
            title="数字を全角（p.XX のみ半角）に整形"
            className="cursor-pointer rounded-md border border-slate-300 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            数字表記を整える
          </button>
        </div>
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
            <PlainInput
              value={page4.nextWeek.scripture}
              onChange={(v) => updateNextWeek('scripture', v)}
            />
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
                value={page4.nextWeek.hymns}
                onChange={(v) => updateNextWeek('hymns', v)}
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">
                交読詩編
              </label>
              <PlainInput
                value={page4.nextWeek.responsivePsalm}
                onChange={(v) => updateNextWeek('responsivePsalm', v)}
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
      </section>

      {/* 説教メモ / 説教者プロフィール */}
      <section className="rounded-lg border border-slate-200 bg-white p-3.5 shadow-2xs">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-800">
            説教メモ・プロフィール
          </h3>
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
        </div>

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
        <div>
          <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2">
            <label className="text-[11px] font-medium text-slate-600">
              本文（改行で段落分け）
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
      </section>

      {/* 礼拝のために・信仰生活のために（折りたたみ） */}
      <section className="rounded-lg border border-slate-200 bg-white shadow-2xs">
        <button
          type="button"
          onClick={() => setGuidanceOpen((v) => !v)}
          className="flex w-full cursor-pointer items-center justify-between px-3.5 py-2.5 text-left text-xs font-bold text-slate-700 hover:bg-slate-50"
        >
          <span>【礼拝のために】・【信仰生活のために】（固定案内文）</span>
          {guidanceOpen ? (
            <ChevronDown className="h-4 w-4" />
          ) : (
            <ChevronRight className="h-4 w-4" />
          )}
        </button>
        {guidanceOpen && (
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
        )}
      </section>

      {/* 定例集会（折りたたみ） */}
      <section className="rounded-lg border border-slate-200 bg-white shadow-2xs">
        <button
          type="button"
          onClick={() => setRegularOpen((v) => !v)}
          className="flex w-full cursor-pointer items-center justify-between px-3.5 py-2.5 text-left text-xs font-bold text-slate-700 hover:bg-slate-50"
        >
          <span>定例集会ボックス（下部固定枠）</span>
          {regularOpen ? (
            <ChevronDown className="h-4 w-4" />
          ) : (
            <ChevronRight className="h-4 w-4" />
          )}
        </button>
        {regularOpen && (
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
            </div>

            <div className="space-y-2">
              {page4.regularMeetings.map((rm) => (
                <div
                  key={rm.id}
                  className="grid grid-cols-[1fr_6rem_5rem] gap-2"
                >
                  <PlainInput
                    value={rm.name}
                    onChange={(v) => updateRegularMeeting(rm.id, { name: v })}
                  />
                  <PlainInput
                    value={rm.day}
                    onChange={(v) => updateRegularMeeting(rm.id, { day: v })}
                  />
                  <PlainInput
                    value={rm.time}
                    onChange={(v) => updateRegularMeeting(rm.id, { time: v })}
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
