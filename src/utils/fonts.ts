import type { FontFamilyKey } from '../types/bulletin'

export interface FontOption {
  key: FontFamilyKey
  label: string
  description: string
  cssFamily: string
  cssBoldFamily: string
  useSeparateBoldFace: boolean
}

export const FONT_OPTIONS: FontOption[] = [
  {
    key: 'ud-kyokasho',
    label: 'Klee One（標準・OS共通同梱）',
    description: 'macOS・Windows共通のアプリ同梱フォント（Regular 400 / SemiBold 600）',
    cssFamily:
      "'Klee One', \"UD デジタル 教科書体 N-R\", \"UD Digi Kyokasho N-R\", \"UD デジタル 教科書体 NK-R\", \"UD Digi Kyokasho NK-R\", \"BIZ UDPGothic\", \"Hiragino Maru Gothic ProN\", \"Yu Gothic\", sans-serif",
    cssBoldFamily:
      "'Klee One', \"UD デジタル 教科書体 N-B\", \"UD Digi Kyokasho N-B\", \"UD デジタル 教科書体 NK-B\", \"UD Digi Kyokasho NK-B\", \"UD デジタル 教科書体 N-R\", \"UD Digi Kyokasho N-R\", \"UD デジタル 教科書体 NK-R\", \"UD Digi Kyokasho NK-R\", \"BIZ UDPGothic\", \"Hiragino Maru Gothic ProN\", \"Yu Gothic\", sans-serif",
    useSeparateBoldFace: true,
  },
  {
    key: 'biz-mincho',
    label: 'BIZ UDP明朝',
    description: 'ユニバーサルデザイン明朝',
    cssFamily:
      "'BIZ UDPMincho', 'BIZ UDP明朝', 'YuMincho', '游明朝', 'Hiragino Mincho ProN', 'MS PMincho', serif",
    cssBoldFamily:
      "'BIZ UDPMincho', 'BIZ UDP明朝', 'YuMincho', '游明朝', 'Hiragino Mincho ProN', 'MS PMincho', serif",
    useSeparateBoldFace: false,
  },
  {
    key: 'yu-mincho',
    label: '游明朝',
    description: '和文書籍・標準明朝体',
    cssFamily:
      "'YuMincho', '游明朝', 'Hiragino Mincho ProN', 'BIZ UDPMincho', serif",
    cssBoldFamily:
      "'YuMincho', '游明朝', 'Hiragino Mincho ProN', 'BIZ UDPMincho', serif",
    useSeparateBoldFace: false,
  },
  {
    key: 'ms-mincho',
    label: 'MS 明朝',
    description: '標準的な明朝体（Windows互換）',
    cssFamily: "'MS PMincho', 'MS 明朝', 'BIZ UDPMincho', serif",
    cssBoldFamily: "'MS PMincho', 'MS 明朝', 'BIZ UDPMincho', serif",
    useSeparateBoldFace: false,
  },
]

export function getFontOption(key: FontFamilyKey): FontOption {
  const found = FONT_OPTIONS.find((opt) => opt.key === key)
  return found ?? FONT_OPTIONS[0]
}

export function getFontCssFamily(key: FontFamilyKey): string {
  return getFontOption(key).cssFamily
}
