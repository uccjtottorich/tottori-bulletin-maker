import { useEffect, useRef, useState } from 'react'
import {
  BookOpen,
  Check,
  Download,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import {
  deleteYomiganaEntry,
  exportYomiganaDictJson,
  mergeYomiganaDict,
  normalizeNameLookupKey,
  normalizeYomiganaReading,
  parseYomiganaDictJson,
  sortYomiganaDictEntries,
  upsertYomiganaEntry,
  type YomiganaDict,
} from '../utils/yomiganaDict'
import { PlainInput } from './PlainInputs'

interface YomiganaDictModalProps {
  dict: YomiganaDict
  onChangeDict: (next: YomiganaDict) => void
  onClose: () => void
  onToast: (message: string, tone?: 'info' | 'error') => void
}

export function YomiganaDictModal({
  dict,
  onChangeDict,
  onClose,
  onToast,
}: YomiganaDictModalProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const [newName, setNewName] = useState('')
  const [newReading, setNewReading] = useState('')
  const [editingKey, setEditingKey] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [editReading, setEditReading] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        if (editingKey !== null) {
          setEditingKey(null)
        } else {
          onClose()
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [editingKey, onClose])

  const allEntries = sortYomiganaDictEntries(dict)
  const trimmedQuery = searchQuery.trim()
  const normQuery = normalizeNameLookupKey(trimmedQuery).toLowerCase()
  const readingQuery = normalizeYomiganaReading(trimmedQuery)
  const filteredEntries = trimmedQuery
    ? allEntries.filter(([name, reading]) => {
        const nameKey = normalizeNameLookupKey(name).toLowerCase()
        return (
          nameKey.includes(normQuery) ||
          (readingQuery.length > 0 && reading.includes(readingQuery))
        )
      })
    : allEntries

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault()
    const name = newName.trim()
    const reading = normalizeYomiganaReading(newReading)
    if (!name || !reading) return
    onChangeDict(upsertYomiganaEntry(dict, name, reading))
    setNewName('')
    setNewReading('')
    onToast(`「${name}」のふりがなを登録しました`)
  }

  const startEdit = (name: string, reading: string) => {
    setEditingKey(name)
    setEditName(name)
    setEditReading(reading)
  }

  const commitEdit = () => {
    if (editingKey === null) return
    const name = editName.trim()
    const reading = normalizeYomiganaReading(editReading)
    if (!name || !reading) return
    onChangeDict(upsertYomiganaEntry(dict, name, reading, editingKey))
    setEditingKey(null)
    onToast(`「${name}」のふりがなを更新しました`)
  }

  const handleDelete = (name: string) => {
    onChangeDict(deleteYomiganaEntry(dict, name))
    if (editingKey === name) setEditingKey(null)
    onToast(`「${name}」を辞書から削除しました`)
  }

  const handleExport = () => {
    const filename = exportYomiganaDictJson(dict)
    onToast(`${filename} を保存しました`)
  }

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const text = await file.text()
      const parsed = parseYomiganaDictJson(text)
      const count = Object.keys(parsed).length
      if (count === 0) {
        onToast('有効なふりがなデータが見つかりませんでした', 'error')
        return
      }
      onChangeDict(mergeYomiganaDict(dict, parsed))
      onToast(`${file.name} から ${count}件のふりがなを読み込みました`)
    } catch (err) {
      onToast(
        err instanceof Error
          ? err.message
          : 'ふりがな辞書JSONの読み込みに失敗しました',
        'error',
      )
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--md-sys-color-scrim)]/45 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="yomigana-dict-title"
    >
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col rounded-[var(--md-sys-shape-corner-large)] border border-[var(--md-sys-outline-hairline)] bg-[var(--md-sys-color-surface-container-lowest)] shadow-[var(--md-sys-elevation-level4)]">
        <div className="flex items-center justify-between border-b border-[var(--md-sys-outline-hairline)] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-indigo-600" />
            <div>
              <h2
                id="yomigana-dict-title"
                className="text-base font-bold text-slate-900"
              >
                ふりがな辞書管理（{allEntries.length}件）
              </h2>
              <p className="text-[11px] text-slate-500">
                このブラウザの localStorage にのみ保存されます（外部送信なし）
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="閉じる"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-1 flex-col gap-3 overflow-y-auto px-5 py-4 text-xs">
          {/* Backup controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--md-sys-shape-corner-small)] border border-[var(--md-sys-outline-hairline)] bg-[var(--md-sys-color-surface-container-low)] px-3 py-2">
            <span className="text-[11px] font-medium text-slate-600">
              辞書単体バックアップ（.json）
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExport}
                disabled={allEntries.length === 0}
                className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" />
                辞書をJSON保存
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
              >
                <Upload className="h-3.5 w-3.5" />
                辞書をJSON読込
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImport}
                className="hidden"
              />
            </div>
          </div>

          {/* Manual Add Form */}
          <form
            onSubmit={handleAdd}
            className="grid grid-cols-[1fr_1fr_auto] items-end gap-2 rounded-lg border border-indigo-200 bg-indigo-50/40 p-3"
          >
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-700">
                表記名
              </label>
              <PlainInput
                aria-label="新規登録の表記名"
                value={newName}
                onChange={setNewName}
                placeholder="氏名を入力"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-700">
                ふりがな（ひらがな）
              </label>
              <PlainInput
                aria-label="新規登録のふりがな"
                value={newReading}
                onChange={setNewReading}
                placeholder="よみがなを入力"
              />
            </div>
            <button
              type="submit"
              disabled={!newName.trim() || !normalizeYomiganaReading(newReading)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" />
              追加
            </button>
          </form>

          {/* Search */}
          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
            />
            <PlainInput
              aria-label="ふりがな辞書を検索"
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="名前またはふりがなで検索..."
              className="pl-8"
            />
          </div>

          {/* Entry List */}
          {allEntries.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 px-4 py-8 text-center text-slate-500">
              <p className="font-semibold text-slate-600">
                登録されているふりがなはまだありません
              </p>
              <p className="mt-1 text-[11px]">
                上のフォームから追加するか、献金報告で「50音順に並べる」を押すと未登録の名前を自動で登録できます。
              </p>
            </div>
          ) : filteredEntries.length === 0 ? (
            <p className="py-6 text-center text-slate-500">
              「{searchQuery}」に一致する項目はありません。
            </p>
          ) : (
            <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
              {filteredEntries.map(([name, reading]) => {
                const isEditing = editingKey === name
                return (
                  <div
                    key={name}
                    className="grid grid-cols-[1fr_1fr_auto] items-center gap-2 px-3 py-2"
                  >
                    {isEditing ? (
                      <>
                        <PlainInput
                          aria-label="編集中の表記名"
                          value={editName}
                          onChange={setEditName}
                        />
                        <PlainInput
                          aria-label="編集中のふりがな"
                          value={editReading}
                          onChange={setEditReading}
                        />
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={commitEdit}
                            disabled={
                              !editName.trim() ||
                              !normalizeYomiganaReading(editReading)
                            }
                            className="inline-flex cursor-pointer items-center gap-0.5 rounded border border-emerald-300 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-40"
                            aria-label="保存"
                          >
                            <Check className="h-3 w-3" />
                            保存
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingKey(null)}
                            className="cursor-pointer rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
                          >
                            取消
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <span className="truncate font-semibold text-slate-800">
                          {name}
                        </span>
                        <span className="truncate text-slate-600">{reading}</span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => startEdit(name, reading)}
                            className="cursor-pointer rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-indigo-700"
                            aria-label={`${name}を編集`}
                            title="編集"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(name)}
                            className="cursor-pointer rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                            aria-label={`${name}を削除`}
                            title="削除"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end border-t border-[var(--md-sys-outline-hairline)] px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-md border border-slate-300 bg-white px-4 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            閉じる
          </button>
        </div>
      </div>
    </div>
  )
}
