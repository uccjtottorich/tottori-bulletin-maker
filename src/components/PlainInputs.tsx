import React, { useRef } from 'react'
import { sanitizePlainText } from '../utils/textSanitize'

type BaseInputProps = Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  'value' | 'onChange'
> & {
  value: string
  onChange: (value: string) => void
  ref?: React.Ref<HTMLInputElement>
}

/**
 * Single-line text input that strictly strips HTML/rich-text on paste
 * and removes zero-width or control characters.
 */
export function PlainInput({
  value,
  onChange,
  onPaste,
  className = '',
  ref,
  ...rest
}: BaseInputProps) {
  const inputRef = useRef<HTMLInputElement>(null)

  const setRefs = (el: HTMLInputElement | null) => {
    inputRef.current = el
    if (typeof ref === 'function') {
      ref(el)
    } else if (ref) {
      ref.current = el
    }
  }

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault()
    const raw = e.clipboardData.getData('text/plain')
    const clean = sanitizePlainText(raw, false)
    const el = inputRef.current
    if (!el) {
      onChange(value + clean)
      return
    }
    const start = el.selectionStart ?? value.length
    const end = el.selectionEnd ?? value.length
    const next = value.slice(0, start) + clean + value.slice(end)
    onChange(next)

    const nextCaret = start + clean.length
    requestAnimationFrame(() => {
      if (inputRef.current) {
        inputRef.current.setSelectionRange(nextCaret, nextCaret)
      }
    })
    onPaste?.(e)
  }

  const hasWidthClass =
    /(?:^|\s)(?:[a-z0-9-]+:)?(?:w-|flex-(?:1|auto|initial|none|\[))/.test(
      className,
    )
  const hasPxClass = /(?:^|\s)(?:[a-z0-9-]+:)?px-/.test(className)
  const hasPyClass = /(?:^|\s)(?:[a-z0-9-]+:)?py-/.test(className)
  const hasFontSizeClass =
    /(?:^|\s)(?:[a-z0-9-]+:)?text-(?:xs|sm|base|lg|xl|[2-9]xl|\[)/.test(
      className,
    )

  const resolvedClassName = [
    hasWidthClass ? '' : 'w-full',
    'rounded-[var(--md-sys-shape-corner-small)] border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)]',
    hasPxClass ? '' : 'px-2.5',
    hasPyClass ? '' : 'py-1.5',
    hasFontSizeClass ? '' : 'text-sm',
    'text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)]/65 transition-[border-color,box-shadow,background-color] duration-150 hover:border-[var(--md-sys-color-outline)] focus:border-[var(--md-sys-color-primary)] focus:ring-2 focus:ring-[var(--md-sys-focus-ring)] focus:outline-none',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <input
      ref={setRefs}
      autoComplete="off"
      type="text"
      value={value}
      onChange={(e) => onChange(sanitizePlainText(e.target.value, false))}
      onPaste={handlePaste}
      className={resolvedClassName}
      {...rest}
    />
  )
}

type BaseTextareaProps = Omit<
  React.TextareaHTMLAttributes<HTMLTextAreaElement>,
  'value' | 'onChange'
> & {
  value: string
  onChange: (value: string) => void
}

/**
 * Multi-line textarea that strips rich formatting on paste so pasted text
 * from Word/Web/LINE never brings stray fonts or styles.
 */
export function PlainTextarea({
  value,
  onChange,
  onPaste,
  className = '',
  rows = 3,
  ...rest
}: BaseTextareaProps) {
  const areaRef = useRef<HTMLTextAreaElement>(null)

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    e.preventDefault()
    const raw = e.clipboardData.getData('text/plain')
    const clean = sanitizePlainText(raw, true)
    const el = areaRef.current
    if (!el) {
      onChange(value + clean)
      return
    }
    const start = el.selectionStart ?? value.length
    const end = el.selectionEnd ?? value.length
    const next = value.slice(0, start) + clean + value.slice(end)
    onChange(next)

    const nextCaret = start + clean.length
    requestAnimationFrame(() => {
      if (areaRef.current) {
        areaRef.current.setSelectionRange(nextCaret, nextCaret)
      }
    })
    onPaste?.(e)
  }

  return (
    <textarea
      ref={areaRef}
      autoComplete="off"
      rows={rows}
      value={value}
      onChange={(e) => onChange(sanitizePlainText(e.target.value, true))}
      onPaste={handlePaste}
      className={`w-full rounded-[var(--md-sys-shape-corner-small)] border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] px-2.5 py-1.5 text-sm leading-relaxed text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)]/65 transition-[border-color,box-shadow,background-color] duration-150 hover:border-[var(--md-sys-color-outline)] focus:border-[var(--md-sys-color-primary)] focus:ring-2 focus:ring-[var(--md-sys-focus-ring)] focus:outline-none ${className}`}
      {...rest}
    />
  )
}
