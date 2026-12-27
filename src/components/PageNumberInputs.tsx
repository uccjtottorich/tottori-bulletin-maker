import React, { useRef, useState } from 'react'
import type { BibleTestament } from '../types/bulletin'
import {
  BIBLE_TESTAMENTS,
  normalizePageNumberInput,
  normalizeTestament,
  PSALM_PAGE_PREFIX,
} from '../utils/scripturePage'

type PageNumberInputProps = Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  'value' | 'onChange' | 'type'
> & {
  value: string
  onChange: (value: string) => void
}

/**
 * 数字（0-9）とページ範囲用ハイフン（-）のみを受け付けるページ番号入力欄。
 * 全角数字・全角ハイフン等は半角へ自動正規化し、それ以外の文字は入力させない。
 * 日本語IME変換中は確定まで正規化を保留し、二重入力や変換崩れを防ぐ。
 */
export function PageNumberInput({
  value,
  onChange,
  onBlur,
  className = '',
  ...rest
}: PageNumberInputProps) {
  const composingRef = useRef(false)
  const [draft, setDraft] = useState<string | null>(null)

  const commit = (raw: string) => {
    setDraft(null)
    const next = normalizePageNumberInput(raw)
    if (next !== value) onChange(next)
  }

  return (
    <input
      type="text"
      inputMode="numeric"
      autoComplete="off"
      spellCheck={false}
      value={draft ?? value}
      onChange={(e) => {
        const native = e.nativeEvent as InputEvent
        if (composingRef.current || native?.isComposing) {
          setDraft(e.target.value)
          return
        }
        commit(e.target.value)
      }}
      onCompositionStart={() => {
        composingRef.current = true
      }}
      onCompositionEnd={(e) => {
        composingRef.current = false
        commit(e.currentTarget.value)
      }}
      onBlur={(e) => {
        if (draft !== null) commit(draft)
        onBlur?.(e)
      }}
      className={`rounded-[var(--md-sys-shape-corner-small)] border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] px-1.5 py-1 text-sm text-[var(--md-sys-color-on-surface)] tabular-nums transition-[border-color,box-shadow,background-color] duration-150 hover:border-[var(--md-sys-color-outline)] focus:border-[var(--md-sys-color-primary)] focus:ring-2 focus:ring-[var(--md-sys-focus-ring)] focus:outline-none ${className}`}
      {...rest}
    />
  )
}

interface ScripturePageFieldProps {
  testament: BibleTestament | undefined
  page: string | undefined
  onChangeTestament: (next: BibleTestament) => void
  onChangePage: (next: string) => void
  /** スクリーンリーダー向けの項目名（例: 聖書 / 次週 聖書） */
  ariaLabelBase?: string
  className?: string
}

/** 聖書本文ページ: [旧約|新約] p.[数字] */
export function ScripturePageField({
  testament,
  page,
  onChangeTestament,
  onChangePage,
  ariaLabelBase = '聖書',
  className = '',
}: ScripturePageFieldProps) {
  return (
    <div
      className={`flex shrink-0 items-center gap-1 text-xs text-slate-600 ${className}`}
    >
      <select
        aria-label={`${ariaLabelBase}の旧約/新約`}
        value={normalizeTestament(testament)}
        onChange={(e) => onChangeTestament(normalizeTestament(e.target.value))}
        className="cursor-pointer rounded-[var(--md-sys-shape-corner-small)] border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] px-1.5 py-1 text-xs font-medium text-[var(--md-sys-color-on-surface)] transition-[border-color,box-shadow,background-color] duration-150 hover:border-[var(--md-sys-color-outline)] focus:border-[var(--md-sys-color-primary)] focus:ring-2 focus:ring-[var(--md-sys-focus-ring)] focus:outline-none"
      >
        {BIBLE_TESTAMENTS.map((t) => (
          <option key={t} value={t}>
            {t}
          </option>
        ))}
      </select>
      <span aria-hidden="true" className="font-medium select-none">
        p.
      </span>
      <PageNumberInput
        aria-label={`${ariaLabelBase}のページ`}
        value={page ?? ''}
        onChange={onChangePage}
        placeholder="1152"
        className="w-[4.5rem]"
      />
    </div>
  )
}

interface PsalmPageFieldProps {
  page: string | undefined
  onChangePage: (next: string) => void
  ariaLabelBase?: string
  className?: string
}

/** 交読詩編ページ: 讃美歌後部 p.[数字] */
export function PsalmPageField({
  page,
  onChangePage,
  ariaLabelBase = '交読詩編',
  className = '',
}: PsalmPageFieldProps) {
  return (
    <div
      className={`flex shrink-0 items-center gap-1 text-xs text-slate-600 ${className}`}
    >
      <span aria-hidden="true" className="font-medium whitespace-nowrap select-none">
        {PSALM_PAGE_PREFIX}
      </span>
      <PageNumberInput
        aria-label={`${ariaLabelBase}のページ`}
        value={page ?? ''}
        onChange={onChangePage}
        placeholder="21"
        className="w-[4.5rem]"
      />
    </div>
  )
}
