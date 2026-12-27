import React, { useRef } from 'react'
import {
  Calendar,
  CheckCircle2,
  FileSpreadsheet,
  Sparkles,
  Trash2,
  Upload,
  Users,
} from 'lucide-react'
import type { BulletinDocument } from '../types/bulletin'
import { addDaysIso } from '../utils/carryOver'
import {
  detectAndParseExcelFile,
  extractWeeklyAnniversaries,
  type MasterApplyScope,
  type MasterDataCache,
  type ScheduleMasterData,
} from '../utils/excelMasterData'

interface MasterDataControlProps {
  doc: BulletinDocument
  master: MasterDataCache
  onUpdateMaster: (updater: (prev: MasterDataCache) => MasterDataCache) => void
  onApplyMaster: (scope: MasterApplyScope) => void
  onScheduleLoaded?: (schedule: ScheduleMasterData) => boolean
  onToast: (message: string, tone?: 'info' | 'error') => void
  onApplied?: () => void
}

export function MasterDataControl({
  doc,
  master,
  onUpdateMaster,
  onApplyMaster,
  onScheduleLoaded,
  onToast,
  onApplied,
}: MasterDataControlProps) {
  const scheduleInputRef = useRef<HTMLInputElement>(null)
  const anniversaryInputRef = useRef<HTMLInputElement>(null)

  const loadedCount =
    (master.schedule ? 1 : 0) + (master.anniversaries ? 1 : 0)

  const handleManualExcel = async (
    e: React.ChangeEvent<HTMLInputElement>,
    expectedKind?: 'schedule' | 'anniversaries',
  ) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const buf = await file.arrayBuffer()
      const parsed = detectAndParseExcelFile(buf, file.name)
      if (parsed.kind === 'schedule') {
        onUpdateMaster((prev) => ({ ...prev, schedule: parsed.data }))
        const filledNextWeek = onScheduleLoaded?.(parsed.data) ?? false
        const weekCount = Object.keys(parsed.data.weeks).length
        onToast(
          `月予定表「${file.name}」を読み込みました（${weekCount}週分・メモリ保持／タブ終了で自動消去${
            filledNextWeek ? '／次週礼拝予告の空欄奉仕者を補完' : ''
          }）`,
        )
      } else {
        onUpdateMaster((prev) => ({ ...prev, anniversaries: parsed.data }))
        onToast(
          `記念日データ「${file.name}」を読み込みました（${parsed.data.records.length}日分・メモリ保持／タブ終了で自動消去）`,
        )
      }
      if (expectedKind && parsed.kind !== expectedKind) {
        onToast(
          `シート構造から「${parsed.kind === 'schedule' ? '月予定表' : '記念日データ'}」として自動認識・登録しました`,
        )
      }
    } catch (err) {
      onToast(
        err instanceof Error
          ? err.message
          : 'Excelファイルの解析に失敗しました',
        'error',
      )
    }
  }

  const nextIso = addDaysIso(doc.date, 7)
  const thisWeekMatch = master.schedule?.weeks[doc.date]
  const nextWeekMatch = master.schedule?.weeks[nextIso]
  const annMatch = master.anniversaries
    ? extractWeeklyAnniversaries(master.anniversaries, doc.date)
    : null

  const applyAndNotify = (scope: MasterApplyScope) => {
    onApplyMaster(scope)
    onApplied?.()
  }

  return (
    <section className="rounded-[var(--md-sys-shape-corner-medium)] border border-[var(--md-sys-outline-hairline)] bg-[var(--md-sys-color-surface-container-lowest)] p-3.5 shadow-[var(--md-sys-elevation-level1)]">
      <div className="mb-2.5 flex items-start justify-between gap-2 border-b border-[var(--md-sys-outline-hairline)] pb-2">
        <div>
          <h3 className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
            <FileSpreadsheet className="h-4 w-4 text-violet-600" />
            マスターデータ連携（Excelローカル解析）
          </h3>
          <p className="mt-0.5 text-[10px] text-slate-500">
            Excelはブラウザの実行メモリ上でのみ解析・保持し、タブ終了で自動消去されます（外部送信・永続保存なし）
          </p>
        </div>
        <span
          className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${
            loadedCount === 2
              ? 'bg-emerald-100 text-emerald-800'
              : loadedCount === 1
                ? 'bg-amber-100 text-amber-800'
                : 'bg-slate-200 text-slate-600'
          }`}
        >
          {loadedCount}/2
        </span>
      </div>

      <div className="space-y-2.5">
        {/* 1. 年度月予定表 Excel */}
        <div className="rounded-[var(--md-sys-shape-corner-small)] border border-[var(--md-sys-outline-hairline)] bg-[var(--md-sys-color-surface-container-low)] p-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1 text-[11px] font-bold text-slate-700">
              <Calendar className="h-3.5 w-3.5 text-indigo-600" />
              月予定表 Excel
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => scheduleInputRef.current?.click()}
                className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-700 hover:bg-slate-100"
              >
                <Upload className="h-3 w-3" />
                読込 (.xlsx)
              </button>
              {master.schedule && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateMaster((prev) => ({ ...prev, schedule: null }))
                  }
                  className="cursor-pointer rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  title="メモリから消去"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              )}
            </div>
            <input
              ref={scheduleInputRef}
              type="file"
              accept=".xlsx,.xls"
              onChange={(e) => handleManualExcel(e, 'schedule')}
              className="hidden"
            />
          </div>

          {master.schedule ? (
            <div className="mt-1.5 space-y-0.5 text-[11px]">
              <p className="flex items-center gap-1 font-medium text-emerald-700">
                <CheckCircle2 className="h-3 w-3 shrink-0" />
                <span className="truncate">
                  {master.schedule.sourceFileName}（
                  {Object.keys(master.schedule.weeks).length}週）
                </span>
              </p>
              <p className="text-[10px] text-slate-600">
                対象 ({doc.date}): {thisWeekMatch ? '当週あり' : '当週なし'} ／
                次週: {nextWeekMatch ? 'あり' : 'なし'}
              </p>
            </div>
          ) : (
            <p className="mt-1 text-[10px] text-slate-500">
              未読込（作業フォルダの <code className="rounded bg-white px-1">master/</code> または直下に配置するか「読込」で選択）
            </p>
          )}
        </div>

        {/* 2. 教会員記念日 Excel */}
        <div className="rounded-[var(--md-sys-shape-corner-small)] border border-[var(--md-sys-outline-hairline)] bg-[var(--md-sys-color-surface-container-low)] p-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1 text-[11px] font-bold text-slate-700">
              <Users className="h-3.5 w-3.5 text-emerald-600" />
              教会員記念日 Excel
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => anniversaryInputRef.current?.click()}
                className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-700 hover:bg-slate-100"
              >
                <Upload className="h-3 w-3" />
                読込 (.xlsx)
              </button>
              {master.anniversaries && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateMaster((prev) => ({
                      ...prev,
                      anniversaries: null,
                    }))
                  }
                  className="cursor-pointer rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  title="メモリから消去"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              )}
            </div>
            <input
              ref={anniversaryInputRef}
              type="file"
              accept=".xlsx,.xls"
              onChange={(e) => handleManualExcel(e, 'anniversaries')}
              className="hidden"
            />
          </div>

          {master.anniversaries ? (
            <div className="mt-1.5 space-y-0.5 text-[11px]">
              <p className="flex items-center gap-1 font-medium text-emerald-700">
                <CheckCircle2 className="h-3 w-3 shrink-0" />
                <span className="truncate">
                  {master.anniversaries.sourceFileName}（
                  {master.anniversaries.records.length}件）
                </span>
              </p>
              {annMatch && (
                <p className="text-[10px] text-slate-600">
                  対象週 ({doc.date}〜): 誕生{annMatch.birth.length}・受洗
                  {annMatch.baptism.length}・就眠{annMatch.memorial.length}
                </p>
              )}
            </div>
          ) : (
            <p className="mt-1 text-[10px] text-slate-500">
              未読込（<code className="rounded bg-white px-1">master/</code> または「読込」で誕生・受洗・就眠シートを含むExcelを選択）
            </p>
          )}
        </div>

        {/* 3. 自動補完アクション */}
        <div className="space-y-1.5 pt-1">
          <button
            type="button"
            disabled={loadedCount === 0}
            onClick={() => applyAndNotify('all')}
            className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-md bg-violet-600 px-3 py-2 text-xs font-bold text-white shadow-2xs transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Sparkles className="h-3.5 w-3.5" />
            当週・次週を一括自動補完
          </button>

          <div className="space-y-1.5 rounded-[var(--md-sys-shape-corner-small)] border border-[var(--md-sys-outline-hairline)] bg-[var(--md-sys-color-surface-container-low)] p-2">
            <p className="text-[10px] font-bold text-slate-600">
              月予定表の反映
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                disabled={!master.schedule}
                onClick={() => applyAndNotify('schedule-next-only')}
                title="現在編集中の「【今週の集会と予定】」は変更せず、「【次週以降の主な集会】」および4面「次週礼拝予告」の奉仕者を月予定表Excelから反映します"
                className="cursor-pointer rounded border border-indigo-300 bg-indigo-50 px-2 py-1 text-[11px] font-semibold text-indigo-800 hover:bg-indigo-100 disabled:cursor-not-allowed disabled:opacity-45"
              >
                次週予定のみ反映
              </button>
              <button
                type="button"
                disabled={!master.schedule}
                onClick={() => applyAndNotify('schedule-both')}
                title="「【今週の集会と予定】」および「【次週以降の主な集会】」の両方を月予定表Excelの内容で上書き反映します（奉仕者・特別式順も反映）"
                className="cursor-pointer rounded border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-45"
              >
                今週・次週どちらも上書き
              </button>
            </div>
          </div>

          <button
            type="button"
            disabled={!master.anniversaries}
            onClick={() => applyAndNotify('anniversaries')}
            className="w-full cursor-pointer rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
          >
            記念日のみ反映
          </button>
        </div>
      </div>
    </section>
  )
}
