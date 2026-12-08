import {
  FileJson,
  FolderCheck,
  FolderOpen,
  FolderSync,
  RefreshCw,
  Save,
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

export function WorkspaceFolderControl({
  workspace,
  onFileLoaded,
}: WorkspaceFolderControlProps) {
  const {
    supported,
    dirHandle,
    needsReconnect,
    fiscalYears,
    files,
    legacyFiles,
    effectiveTab,
    visibleFiles,
    setSelectedTab,
    loadingFiles,
    saving,
    targetRelativePath,
    refreshFiles,
    handleConnect,
    handleReconnect,
    handleDisconnect,
    handleSaveToFolder,
    handleOpenFile,
  } = workspace

  if (!supported) {
    return (
      <section className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
          <FolderOpen className="h-4 w-4 text-slate-500" />
          <span>作業フォルダ連携（非対応ブラウザ）</span>
        </div>
        <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600">
          お使いのブラウザは File System Access API に非対応です。編集内容はブラウザ内に自動保存されます。バックアップや共有には下の「JSON保存 / JSON読込」をご利用ください。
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
        </div>
        <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600">
          Google Drive等の同期フォルダを選択すると、<code className="rounded bg-white px-1 py-0.5 text-[10px]">json/YYYY年度/主日週報_YYYY-MM-DD.json</code> への1.5秒自動保存とフォルダ直下Excelの自動検知が行われます。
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
    return (
      <section className="rounded-lg border border-amber-300 bg-amber-50/70 p-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FolderSync className="h-4 w-4 text-amber-700" />
            <h3 className="text-xs font-bold text-amber-950">
              作業フォルダへの再接続が必要です
            </h3>
          </div>
        </div>
        <p className="mt-1 text-[11px] text-amber-900">
          前回のフォルダ「<strong>{dirHandle.name}</strong>」への読み書き権限を再許可すると、自動保存と一覧表示が再開されます。
        </p>
        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={handleReconnect}
            className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-amber-700"
          >
            <FolderSync className="h-3.5 w-3.5" />
            再接続: {dirHandle.name}
          </button>
          <button
            type="button"
            onClick={handleDisconnect}
            className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
            title="接続を解除"
          >
            <Unlink className="h-3.5 w-3.5" />
            解除
          </button>
        </div>
      </section>
    )
  }

  return (
    <section className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-2xs">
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
      <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-3 py-2">
        <button
          type="button"
          onClick={handleConnect}
          className="cursor-pointer rounded px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-200"
        >
          フォルダ変更...
        </button>
        <button
          type="button"
          onClick={handleDisconnect}
          className="inline-flex cursor-pointer items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-red-600 hover:bg-red-50"
        >
          <Unlink className="h-3 w-3" />
          接続解除
        </button>
      </div>
    </section>
  )
}
