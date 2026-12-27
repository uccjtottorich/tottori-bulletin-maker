import {
  AlertCircle,
  FileJson,
  FolderCheck,
  FolderOpen,
  FolderSync,
  RefreshCw,
  Save,
  ShieldCheck,
  Unlink,
} from 'lucide-react'
import {
  LEGACY_TAB_KEY,
  type UseWorkspaceFolderReturn,
} from '../hooks/useWorkspaceFolder'

interface WorkspaceFolderControlProps {
  workspace: UseWorkspaceFolderReturn
  onFileLoaded?: () => void
}

function getPermissionBadge(
  permissionState: UseWorkspaceFolderReturn['permissionState'],
) {
  switch (permissionState) {
    case 'granted':
      return {
        label: '読み書き許可済み (granted)',
        cls: 'bg-emerald-100 text-emerald-800',
      }
    case 'prompt':
      return {
        label: '再許可待ち (prompt)',
        cls: 'bg-amber-100 text-amber-900',
      }
    case 'denied':
      return {
        label: '権限拒否・失効 (denied)',
        cls: 'bg-red-100 text-red-800',
      }
    default:
      return {
        label: '未取得 (none)',
        cls: 'bg-slate-200 text-slate-700',
      }
  }
}

export function WorkspaceFolderControl({
  workspace,
  onFileLoaded,
}: WorkspaceFolderControlProps) {
  const {
    supported,
    dirHandle,
    permissionState,
    needsReconnect,
    fiscalYears,
    files,
    legacyFiles,
    effectiveTab,
    visibleFiles,
    setSelectedTab,
    loadingFiles,
    saving,
    autoSaveStatus,
    targetRelativePath,
    refreshFiles,
    handleConnect,
    handleReconnect,
    handleDisconnect,
    handleSaveToFolder,
    handleOpenFile,
  } = workspace

  const permBadge = getPermissionBadge(permissionState)

  if (!supported) {
    return (
      <section className="rounded-[var(--md-sys-shape-corner-medium)] border border-[var(--md-sys-outline-hairline)] bg-[var(--md-sys-color-surface-container-low)] p-3.5">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
          <FolderOpen className="h-4 w-4 text-slate-500" />
          <span>作業フォルダ連携（非対応ブラウザ）</span>
        </div>
        <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600">
          お使いのブラウザは File System Access API に非対応です。編集内容は現在のタブのみの一時メモリ（sessionStorage）に保持され、タブを閉じると自動消去されます。バックアップには下の「JSON保存 / JSON読込」をご利用ください。
        </p>
      </section>
    )
  }

  if (!dirHandle) {
    return (
      <section className="rounded-lg border border-teal-200 bg-teal-50/40 p-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FolderOpen className="h-4 w-4 text-teal-700" />
            <h3 className="text-xs font-bold text-slate-800">
              作業フォルダ連携・年度別JSON保管庫
            </h3>
          </div>
          <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
            未接続
          </span>
        </div>
        <div className="mt-2 rounded border border-teal-200/70 bg-white/80 px-2.5 py-1.5 text-[10px] text-slate-600">
          <div className="flex items-center justify-between gap-2">
            <span>IndexedDBハンドル</span>
            <span className="font-semibold text-slate-700">保存なし</span>
          </div>
          <div className="mt-1 flex items-center justify-between gap-2">
            <span>権限状態</span>
            <span className={`rounded px-1.5 py-0.5 font-semibold ${permBadge.cls}`}>
              {permBadge.label}
            </span>
          </div>
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-slate-600">
          同期フォルダを選択すると、<code className="rounded bg-white px-1 py-0.5 text-[10px]">json/YYYY年度/主日週報_YYYY-MM-DD.json</code> への1.5秒自動保存と、<code className="rounded bg-white px-1 py-0.5 text-[10px]">master/</code>（または直下）のExcel自動読込が行われます。
        </p>
        <button
          type="button"
          onClick={handleConnect}
          className="mt-3 inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border border-teal-400 bg-teal-600 px-3 py-2 text-xs font-semibold text-white shadow-2xs transition hover:bg-teal-700"
        >
          <FolderOpen className="h-4 w-4" />
          作業フォルダに接続する
        </button>
      </section>
    )
  }

  if (needsReconnect) {
    const isDenied = permissionState === 'denied'
    return (
      <section
        className={`rounded-lg border p-3.5 ${
          isDenied
            ? 'border-red-300 bg-red-50/70'
            : 'border-amber-300 bg-amber-50/70'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FolderSync
              className={`h-4 w-4 ${isDenied ? 'text-red-700' : 'text-amber-700'}`}
            />
            <h3
              className={`text-xs font-bold ${isDenied ? 'text-red-950' : 'text-amber-950'}`}
            >
              {isDenied
                ? '作業フォルダのアクセス権限が拒否・失効しています'
                : '作業フォルダへの再接続が必要です'}
            </h3>
          </div>
        </div>

        <div className="mt-2 rounded border border-slate-200/80 bg-white/85 px-2.5 py-1.5 text-[10px] text-slate-700">
          <div className="flex items-center justify-between gap-2">
            <span>保存済みハンドル</span>
            <span className="truncate font-semibold text-slate-900">
              {dirHandle.name} (IndexedDB)
            </span>
          </div>
          <div className="mt-1 flex items-center justify-between gap-2">
            <span>権限状態</span>
            <span className={`rounded px-1.5 py-0.5 font-semibold ${permBadge.cls}`}>
              {permBadge.label}
            </span>
          </div>
        </div>

        <p
          className={`mt-2 text-[11px] ${isDenied ? 'text-red-900' : 'text-amber-900'}`}
        >
          {isDenied
            ? '権限が拒否されているため自動保存できません。再許可するか、フォルダ接続を解除してハンドルとメモリを消去してください。'
            : `前回のフォルダ「${dirHandle.name}」への読み書き権限を再許可すると、自動保存と一覧表示が再開されます。`}
        </p>

        <div className="mt-3 flex flex-col gap-2">
          <button
            type="button"
            onClick={handleReconnect}
            className={`inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold text-white shadow-2xs transition ${
              isDenied
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-amber-600 hover:bg-amber-700'
            }`}
          >
            <FolderSync className="h-3.5 w-3.5" />
            再接続・権限を再許可: {dirHandle.name}
          </button>
          <button
            type="button"
            onClick={handleDisconnect}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border border-red-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-50"
            title="IndexedDBに保存されたディレクトリハンドルを削除し、メモリ上の個人情報・一時データを消去します"
          >
            <Unlink className="h-3.5 w-3.5" />
            フォルダ接続解除（メモリ消去）
          </button>
        </div>
      </section>
    )
  }

  return (
    <section className="overflow-hidden rounded-[var(--md-sys-shape-corner-medium)] border border-[var(--md-sys-outline-hairline)] bg-[var(--md-sys-color-surface-container-lowest)] shadow-[var(--md-sys-elevation-level1)]">
      {/* Connected folder header */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-teal-50/60 px-3.5 py-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <FolderCheck className="h-4 w-4 shrink-0 text-teal-700" />
            <span className="truncate text-xs font-bold text-slate-900">
              {dirHandle.name}
            </span>
            <span className="rounded bg-teal-200/70 px-1.5 py-0.5 text-[10px] font-bold text-teal-900">
              {files.length}件
            </span>
          </div>
          <p className="mt-0.5 truncate text-[10px] text-slate-600">
            保存先: {targetRelativePath}（1.5秒自動保存）
          </p>
        </div>

        <button
          type="button"
          onClick={() => refreshFiles(dirHandle)}
          disabled={loadingFiles}
          className="shrink-0 cursor-pointer rounded-md border border-slate-200 bg-white p-1.5 text-slate-600 transition hover:bg-slate-100 disabled:opacity-50"
          title="一覧と直下Excelを再スキャン"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${loadingFiles ? 'animate-spin' : ''}`}
          />
        </button>
      </div>

      {/* Permission & IndexedDB status bar */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/80 px-3.5 py-1.5 text-[10px] text-slate-600">
        <span className="flex items-center gap-1">
          <ShieldCheck className="h-3 w-3 text-teal-600" />
          <span>IndexedDBハンドル保存中</span>
        </span>
        <span className={`rounded px-1.5 py-0.5 font-semibold ${permBadge.cls}`}>
          {permBadge.label}
        </span>
      </div>

      {/* Auto-save failure alert */}
      {autoSaveStatus.state === 'error' && (
        <div
          role="alert"
          className="border-b border-red-200 bg-red-50 px-3.5 py-2 text-[11px] text-red-800"
        >
          <div className="flex items-start gap-1.5 font-bold">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600" />
            <span>自動保存に失敗しました: {autoSaveStatus.message}</span>
          </div>
          <p className="mt-1 text-[10px] text-red-700">
            「今すぐフォルダ上書き保存」で再試行するか、下の「JSON保存」でバックアップしてください。
          </p>
        </div>
      )}

      {/* Save now button */}
      <div className="border-b border-slate-200 px-3.5 py-2.5">
        <button
          type="button"
          onClick={handleSaveToFolder}
          disabled={saving}
          className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-md bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-teal-700 disabled:cursor-wait disabled:opacity-60"
        >
          <Save className="h-3.5 w-3.5" />
          {saving ? '保存中...' : '今すぐフォルダ上書き保存'}
        </button>
      </div>

      {/* Fiscal-year & legacy switcher tabs */}
      {(fiscalYears.length > 0 || legacyFiles.length > 0) && (
        <div className="flex flex-wrap gap-1 border-b border-slate-200 bg-slate-50 px-3 py-2">
          {fiscalYears.map((fy) => {
            const count = files.filter((f) => f.fiscalYear === fy).length
            const isSelected = effectiveTab === fy
            return (
              <button
                key={fy}
                type="button"
                onClick={() => setSelectedTab(fy)}
                className={`inline-flex cursor-pointer items-center gap-1 rounded px-2 py-1 text-[11px] font-semibold transition ${
                  isSelected
                    ? 'bg-teal-600 text-white shadow-2xs'
                    : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100'
                }`}
              >
                <span>{fy}</span>
                <span className="opacity-80">({count})</span>
              </button>
            )
          })}
          {legacyFiles.length > 0 && (
            <button
              type="button"
              onClick={() => setSelectedTab(LEGACY_TAB_KEY)}
              className={`inline-flex cursor-pointer items-center gap-1 rounded px-2 py-1 text-[11px] font-semibold transition ${
                effectiveTab === LEGACY_TAB_KEY
                  ? 'bg-slate-700 text-white shadow-2xs'
                  : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100'
              }`}
            >
              <span>旧配置</span>
              <span className="opacity-80">({legacyFiles.length})</span>
            </button>
          )}
        </div>
      )}

      {/* JSON Archive file list */}
      <div className="max-h-56 overflow-y-auto p-2">
        {visibleFiles.length === 0 ? (
          <p className="px-2 py-4 text-center text-[11px] leading-relaxed text-slate-500">
            {loadingFiles
              ? '読み込み中...'
              : 'この年度にJSONファイルはありません。「今すぐフォルダ上書き保存」または編集時の自動保存でフォルダごと作成されます。'}
          </p>
        ) : (
          <ul className="space-y-0.5">
            {visibleFiles.map((item) => {
              const isCurrent = item.relativePath === targetRelativePath
              return (
                <li key={item.relativePath}>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await handleOpenFile(item)
                      if (ok) onFileLoaded?.()
                    }}
                    className={`flex w-full cursor-pointer items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs transition ${
                      isCurrent
                        ? 'bg-teal-50 font-bold text-teal-900'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-1.5">
                      <FileJson className="h-3.5 w-3.5 shrink-0 text-teal-600" />
                      <span className="truncate">{item.name}</span>
                      {item.location === 'json-root' && (
                        <span className="shrink-0 rounded bg-slate-200 px-1 py-0.5 text-[9px] font-medium text-slate-600">
                          json直下
                        </span>
                      )}
                      {item.location === 'root' && (
                        <span className="shrink-0 rounded bg-slate-200 px-1 py-0.5 text-[9px] font-medium text-slate-600">
                          直下
                        </span>
                      )}
                    </span>
                    {isCurrent && (
                      <span className="ml-2 shrink-0 rounded bg-teal-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                        編集中
                      </span>
                    )}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      {/* Footer actions */}
      <div className="space-y-1.5 border-t border-slate-200 bg-slate-50 px-3 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleConnect}
            className="cursor-pointer rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
          >
            フォルダ変更...
          </button>
          <button
            type="button"
            onClick={handleDisconnect}
            className="inline-flex cursor-pointer items-center gap-1 rounded border border-red-300 bg-red-50 px-2.5 py-1 text-[11px] font-bold text-red-700 transition hover:bg-red-100"
            title="IndexedDBに保存されたディレクトリハンドルを削除し、メモリ上の個人情報・一時データを消去します"
          >
            <Unlink className="h-3 w-3" />
            フォルダ接続解除（メモリ消去）
          </button>
        </div>
        <p className="text-[10px] leading-snug text-slate-500">
          共有PCでの作業終了時は「フォルダ接続解除（メモリ消去）」を押すと、フォルダ権限ハンドルとメモリ上の個人情報が即座に消去されます。
        </p>
      </div>
    </section>
  )
}
