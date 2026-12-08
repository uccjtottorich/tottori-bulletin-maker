import {
  AlertTriangle,
  Check,
  Download,
  FileUp,
  Trash2,
} from 'lucide-react'
import type { LegacyCacheSnapshot } from '../utils/legacyMigration'

interface LegacyMigrationBannerProps {
  snapshot: LegacyCacheSnapshot
  backupSaved: boolean
  onDownloadBackup: () => void
  onRestoreLegacyDoc: () => void
  onPurgeLegacy: () => void
}

export function LegacyMigrationBanner({
  snapshot,
  backupSaved,
  onDownloadBackup,
  onRestoreLegacyDoc,
  onPurgeLegacy,
}: LegacyMigrationBannerProps) {
  const details: string[] = []
  if (snapshot.docSummary) {
    if (snapshot.docSummary.parsedDoc) {
      const noPart =
        snapshot.docSummary.issueNumber != null
          ? `No.${snapshot.docSummary.issueNumber}`
          : ''
      const datePart = snapshot.docSummary.date ?? ''
      const churchPart = snapshot.docSummary.churchName
        ? ` (${snapshot.docSummary.churchName})`
        : ''
      details.push(
        `週報データ: ${[noPart, datePart].filter(Boolean).join(' / ')}${churchPart}`,
      )
    } else {
      details.push(`週報データキー (${snapshot.docSummary.key})`)
    }
  }
  if (snapshot.masterSummary) {
    const mParts: string[] = []
    if (snapshot.masterSummary.hasAnniversaries) {
      mParts.push(`記念日 ${snapshot.masterSummary.anniversaryCount}日分`)
    }
    if (snapshot.masterSummary.hasSchedule) {
      mParts.push(`月予定表 ${snapshot.masterSummary.scheduleWeekCount}週分`)
    }
    if (mParts.length > 0) {
      details.push(`マスターデータ: ${mParts.join('・')}`)
    } else {
      details.push(`マスターキャッシュ (${snapshot.masterSummary.key})`)
    }
  }

  const handlePurgeClick = () => {
    if (
      !backupSaved &&
      !window.confirm(
        'まだJSONバックアップを保存していません。旧キャッシュを消去してもよろしいですか？',
      )
    ) {
      return
    }
    onPurgeLegacy()
  }

  return (
    <div
      role="region"
      aria-label="旧バージョンデータの移行と削除"
      className="no-print border-b border-amber-300 bg-amber-50 px-4 py-2.5 text-amber-950"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <div className="min-w-0 text-xs">
            <p className="font-bold text-amber-950">
              旧バージョンのブラウザ保存データ（localStorage）が検出されました
            </p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-amber-900">
              プライバシー保護のため、週報本文や教会員データは今後ブラウザに永続保存されません。必要に応じて下のボタンからJSONバックアップを保存し、旧キャッシュを消去してください。
            </p>
            {details.length > 0 && (
              <p className="mt-0.5 text-[11px] font-medium text-amber-800">
                検出内容: {details.join(' ／ ')}（計 {snapshot.allKeys.length} 件のキー）
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onDownloadBackup}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold shadow-2xs transition ${
              backupSaved
                ? 'border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                : 'bg-amber-600 text-white hover:bg-amber-700'
            }`}
          >
            {backupSaved ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            {backupSaved
              ? 'バックアップ保存済み（再保存）'
              : '旧データをJSONバックアップ保存'}
          </button>

          {snapshot.docSummary?.parsedDoc && (
            <button
              type="button"
              onClick={onRestoreLegacyDoc}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-amber-400 bg-white px-2.5 py-1.5 text-xs font-semibold text-amber-900 transition hover:bg-amber-100"
              title="旧バージョンの週報データを現在の編集画面（メモリ）へ読み込みます"
            >
              <FileUp className="h-3.5 w-3.5" />
              旧週報を編集画面へ読込
            </button>
          )}

          <button
            type="button"
            onClick={handlePurgeClick}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition ${
              backupSaved
                ? 'border border-red-300 bg-red-600 text-white hover:bg-red-700'
                : 'border border-red-300 bg-white text-red-700 hover:bg-red-50'
            }`}
          >
            <Trash2 className="h-3.5 w-3.5" />
            旧キャッシュを消去
          </button>
        </div>
      </div>
    </div>
  )
}
