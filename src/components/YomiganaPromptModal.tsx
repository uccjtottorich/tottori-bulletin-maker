import { useEffect, useState } from 'react'
import { ArrowDownAZ, BookOpen, X } from 'lucide-react'
import {
  normalizeYomiganaReading,
  type UnregisteredOfferingName,
} from '../utils/yomiganaDict'
import { PlainInput } from './PlainInputs'

interface YomiganaPromptModalProps {
  missingNames: UnregisteredOfferingName[]
  onCancel: () => void
  onSkip: (partialEntries: Record<string, string>) => void
  onConfirm: (entries: Record<string, string>) => void
}

export function YomiganaPromptModal({
  missingNames,
  onCancel,
  onSkip,
  onConfirm,
}: YomiganaPromptModalProps) {
  const [values, setValues] = useState<Record<string, string>>({})

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onCancel()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onCancel])

  const collectEntries = (): Record<string, string> => {
    const entries: Record<string, string> = {}
    for (const item of missingNames) {
      const reading = normalizeYomiganaReading(values[item.key] ?? '')
      if (reading) {
        entries[item.displayName] = reading
      }
    }
    return entries
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--md-sys-color-scrim)]/45 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="yomigana-prompt-title"
    >
      <div className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-[var(--md-sys-shape-corner-large)] border border-[var(--md-sys-outline-hairline)] bg-[var(--md-sys-color-surface-container-lowest)] shadow-[var(--md-sys-elevation-level4)]">
        <div className="flex items-center justify-between border-b border-[var(--md-sys-outline-hairline)] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-indigo-600" />
            <h2
              id="yomigana-prompt-title"
              className="text-base font-bold text-slate-900"
            >
              ふりがなが未登録の名前があります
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

        <form
          className="flex min-h-0 flex-1 flex-col"
          onSubmit={(e) => {
            e.preventDefault()
            onConfirm(collectEntries())
          }}
        >
          <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4 text-xs text-slate-700">
            <p className="leading-relaxed text-slate-600">
              以下の名前をひらがなで登録すると、このブラウザのローカル辞書（localStorage）に保存され、50音順に並べ替えられます。
              空欄のままにした名前は後ろ側に配置されます。
            </p>
            <div className="space-y-2">
              {missingNames.map((item) => (
                <div
                  key={item.key}
                  className="grid grid-cols-[minmax(6rem,42%)_1fr] items-center gap-2.5 rounded-[var(--md-sys-shape-corner-small)] border border-[var(--md-sys-outline-hairline)] bg-[var(--md-sys-color-surface-container-low)] px-3 py-2"
                >
                  <span className="truncate font-bold text-slate-800">
                    {item.displayName}
                  </span>
                  <PlainInput
                    aria-label={`${item.displayName}のふりがな`}
                    value={values[item.key] ?? ''}
                    onChange={(v) =>
                      setValues((prev) => ({ ...prev, [item.key]: v }))
                    }
                    placeholder="ひらがなで入力（カタカナ可）"
                  />
                </div>
              ))}
            </div>
            <p className="text-[11px] text-slate-500">
              ※ 括弧内の補足テキストは登録・並べ替え対象から自動的に除外されます。
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[var(--md-sys-outline-hairline)] px-5 py-3">
            <button
              type="button"
              onClick={onCancel}
              className="cursor-pointer rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              キャンセル
            </button>
            <button
              type="button"
              onClick={() => onSkip(collectEntries())}
              className="cursor-pointer rounded-md border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
            >
              スキップして並べる
            </button>
            <button
              type="submit"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white shadow-2xs hover:bg-indigo-700"
            >
              <ArrowDownAZ className="h-3.5 w-3.5" />
              登録して50音順に並べる
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
