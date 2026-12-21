import { memo } from 'react'

interface TottoriChurchLogoProps {
  className?: string
}

export const TottoriChurchLogo = memo(function TottoriChurchLogo({
  className,
}: TottoriChurchLogoProps) {
  return (
    <svg
      viewBox="0 0 400 400"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      data-testid="tottori-church-logo"
      className={className}
    >
      {/* Top Cross */}
      <path d="M 200 18 L 200 78" strokeWidth={16} />
      <path d="M 172 42 L 228 42" strokeWidth={16} />

      {/* Bell Tower / Steeple & Main Gable Roof */}
      <path d="M 200 78 Q 186 106 156 118" strokeWidth={14.5} />
      <path d="M 200 78 Q 214 106 244 118" strokeWidth={14.5} />
      <path d="M 156 118 L 244 118" strokeWidth={14.5} />
      <path d="M 168 118 L 168 164" strokeWidth={14.5} />
      <path d="M 232 118 L 232 164" strokeWidth={14.5} />
      <path d="M 200 148 L 20 238" strokeWidth={16} />
      <path d="M 200 148 L 380 238" strokeWidth={16} />

      {/* Arched Window & Cross Mullion */}
      <path d="M 132 328 L 132 276 A 68 68 0 0 1 268 276 L 268 328 Z" strokeWidth={14.5} />
      <path d="M 200 208 L 200 328" strokeWidth={13.5} />
      <path d="M 132 276 L 268 276" strokeWidth={13.5} />

      {/* Bottom Wave Line */}
      <path
        d="M 40 366 C 115 366, 150 380, 200 380 C 250 380, 285 366, 360 366"
        strokeWidth={14.5}
      />
    </svg>
  )
})
