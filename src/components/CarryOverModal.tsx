import { ArrowRight, CalendarPlus, X } from 'lucide-react'
import type { BulletinDocument } from '../types/bulletin'
import { getCarryOverSummary } from '../utils/carryOver'

interface CarryOverModalProps {
  doc: BulletinDocument
  onCancel: () => void
  onConfirm: () => void
}

export function CarryOverModal({
  doc,
  onCancel,
  onConfirm,
}: CarryOverModalProps) {
  const summary = getCarryOverSummary(doc)

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--md-sys-color-scrim)]/45 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="carry-over-title"
    >
      <div className="w-full max-w-lg rounded-[var(--md-sys-shape-corner-large)] border border-[var(--md-sys-outline-hairline)] bg-[var(--md-sys-color-surface-container-lowest)] shadow-[var(--md-sys-elevation-level4)]">
        <div className="flex items-center justify-between border-b border-[var(--md-sys-outline-hairline)] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <CalendarPlus className="h-5 w-5 text-indigo-600" />
            <h2
              id="carry-over-title"
              className="text-base font-bold text-slate-900"
            >
              次週へ繰越の確認
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="cursor-pointer rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="閉じる"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 px-5 py-4 text-xs text-slate-700">
          <div className="flex items-center justify-center gap-3 rounded-lg border border-indigo-200 bg-indigo-50/70 px-3 py-2.5 font-semibold text-indigo-900">
            <span>
              No.{summary.currentIssue}（{summary.currentDateLabel}）
            </span>
            <ArrowRight className="h-4 w-4 text-indigo-600" />
            <span>
              No.{summary.nextIssue}（{summary.nextDateLabel}）
            </span>
          </div>

          <div className="space-y-2 rounded-[var(--md-sys-shape-corner-small)] border border-[var(--md-sys-outline-hairline)] bg-[var(--md-sys-color-surface-container-low)] p-3">
            <p className="font-bold text-slate-800">更新・昇格される項目</p>
            <ul className="list-disc space-y-1 pl-4">
              <li>
                <strong>1面 礼拝式順・奉仕者：</strong>
                4面「次週礼拝予告」の内容（{summary.promotedServiceTitle}／
                {summary.promotedSermonTitle || '説教題未入力'}／
                {summary.promotedPreacher || '説教者未入力'}）を昇格し、特別式順トグルはリセットします。
              </li>
              <li>
                <strong>2面 今週の集会と予定：</strong>
                {summary.movedMeetingsCount > 0
                  ? `「次週以降の主な集会」（${summary.movedMeetingsCount}件）を今週欄へそのまま引き継ぎます（月予定表Excelでは自動上書きしません）。`
                  : '「次週以降の主な集会」が空のため、現在の「今週の集会と予定」を維持します。'}
              </li>
              <li>
                <strong>3面 集会報告ひな形：</strong>
                移動前の「今週の集会と予定」から人数空欄の報告行を自動生成します。
              </li>
              <li>
                <strong>お知らせ：</strong>
                「次週も継続」チェック付きの{' '}
                <strong>{summary.continuedNoticesCount}件</strong>{' '}
                のみ引き継ぎます（{summary.removedNoticesCount}件は除外）。
              </li>
              {summary.seasonalNoticeStatus === 'keep' && (
                <li>
                  <strong>2面 季節・特別案内：</strong>「
                  {summary.seasonalNoticeTitle || '無題'}
                  」を次週へそのまま引き継ぎます。
                </li>
              )}
            </ul>
          </div>

          <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-amber-900">
            <p className="font-bold">クリアされる項目</p>
            <p className="mt-1">
              「個人消息」「報告」「今週の記念日」「献金報告」「次週礼拝予告」「説教メモ」「次週以降の主な集会」
              {summary.seasonalNoticeStatus === 'disable' &&
                `、「季節・特別案内（${summary.seasonalNoticeTitle || '無題'}）」`}
              、および「挿入画像（フリー配置）
              {summary.clearedPageImagesCount > 0
                ? `：${summary.clearedPageImagesCount}枚`
                : ''}
              」をクリアします。
              <span className="block pt-1 text-[11px] text-amber-800">
                ※ 実行後でも上部ツールバーの「元に戻す (Undo)」ボタンで直前の状態に復元できます。
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[var(--md-sys-outline-hairline)] px-5 py-3">
          <button
            type="button"
            onClick={onCancel}
            className="cursor-pointer rounded-md border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            キャンセル
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white shadow-2xs hover:bg-indigo-700"
          >
            <CalendarPlus className="h-3.5 w-3.5" />
            次週へ繰越を実行
          </button>
        </div>
      </div>
    </div>
  )
}
