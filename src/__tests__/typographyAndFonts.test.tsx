import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Page1Preview } from '../components/preview/Page1Preview'
import { Page2Preview } from '../components/preview/Page2Preview'
import { Page3Preview } from '../components/preview/Page3Preview'
import { Page4Preview } from '../components/preview/Page4Preview'
import { PrintSheets } from '../components/preview/PrintSheets'
import { createFactorySamplePreset } from '../data/samplePreset'
import {
  BULLETIN_FONT_BOLD_STACK,
  BULLETIN_FONT_REGULAR_STACK,
  getFontOption,
} from '../utils/fonts'

describe('UD デジタル 教科書体 N-R / N-B 構成とプレビュー・印刷タイポグラフィ', () => {
  it('標準フォント設定が UD デジタル 教科書体 N-R / N-B（日本語・英語・PostScript名）を最優先とし、Klee One を含まない', () => {
    const def = getFontOption('ud-kyokasho')
    expect(def.useSeparateBoldFace).toBe(true)
    expect(def.cssFamily).toBe(BULLETIN_FONT_REGULAR_STACK)
    expect(def.cssBoldFamily).toBe(BULLETIN_FONT_BOLD_STACK)

    expect(def.cssFamily.trimStart()).toMatch(
      /^['"]?UD デジタル 教科書体 N-R['"]?/,
    )
    expect(def.cssFamily).toContain("'UD Digi Kyokasho N-R'")
    expect(def.cssFamily).toContain("'UDDigiKyokashoN-R'")
    expect(def.cssFamily).toContain("'YuKyokasho'")
    expect(def.cssFamily).not.toContain('Klee One')

    expect(def.cssBoldFamily.trimStart()).toMatch(
      /^['"]?UD デジタル 教科書体 N-B['"]?/,
    )
    expect(def.cssBoldFamily).toContain("'UD Digi Kyokasho N-B'")
    expect(def.cssBoldFamily).toContain("'UDDigiKyokashoN-B'")
    expect(def.cssBoldFamily).toContain("'UD デジタル 教科書体 N-R'")
    expect(def.cssBoldFamily).not.toContain('Klee One')
  })

  it('1〜4面プレビューの主要タイトル・チャプター見出しに bulletin-bold と font-bold が適用され、週報タイトルは筆文字を維持する', () => {
    const doc = createFactorySamplePreset()
    doc.churchHeader.denomination = '日本基督教団'
    doc.churchHeader.churchName = '架空テスト教会'
    doc.page3.anniversaries.birth = [
      { id: 'b-1', day: '6日', names: '架空 太郎' },
    ]
    doc.page4.nextWeek.serviceTitle = '次週主日礼拝'

    const p1 = render(<Page1Preview doc={doc} />)
    const denomEl = p1.getByText('日本基督教団')
    const churchEl = p1.getByText('架空テスト教会')
    const orderTitleEl = p1.getByText('礼拝式順')
    const bulletinTitleEl = p1.getByText('週報')

    expect(denomEl.className).toContain('bulletin-bold')
    expect(denomEl.className).toContain('font-bold')
    expect(churchEl.className).toContain('bulletin-bold')
    expect(churchEl.className).toContain('font-bold')
    expect(orderTitleEl.className).toContain('bulletin-bold')
    expect(orderTitleEl.className).toContain('font-bold')
    expect(bulletinTitleEl.className).toContain('bulletin-title-gyosho')
    expect(bulletinTitleEl.className).not.toContain('bulletin-bold')

    const p2 = render(<Page2Preview doc={doc} />)
    for (const heading of [
      '【今週の集会と予定】',
      '【次週以降の主な集会】',
      '【お 知 ら せ】',
    ]) {
      const el = p2.getByText(heading)
      expect(el.className).toContain('bulletin-bold')
      expect(el.className).toContain('font-bold')
    }

    const p3 = render(<Page3Preview doc={doc} />)
    for (const heading of [
      '【今週の記念日】',
      '【献 金 報 告】',
      '【集 会 報 告】',
    ]) {
      const el = p3.getByText(heading)
      expect(el.className).toContain('bulletin-bold')
      expect(el.className).toContain('font-bold')
    }

    const p4 = render(<Page4Preview doc={doc} />)
    const nextWeekHeading = p4.getByText(/<\s*次週/)
    const nextWeekHeaderRow = nextWeekHeading.closest('.bulletin-bold')
    expect(nextWeekHeaderRow).not.toBeNull()
    expect(nextWeekHeaderRow?.className).toContain('font-bold')

    for (const heading of [
      '≪説教メモ≫',
      '【礼拝のために】',
      '【信仰生活のために】',
    ]) {
      const el = p4.getByText(heading)
      expect(el.className).toContain('bulletin-bold')
      expect(el.className).toContain('font-bold')
    }

    const regularMeetingsLabel = p4.getByText('定例').closest('.bulletin-bold')
    expect(regularMeetingsLabel).not.toBeNull()
    expect(regularMeetingsLabel?.className).toContain('font-bold')
  })

  it('PrintSheets の印刷コンテナおよび全4面の A5 ページ枠が --bulletin-font-regular / --bulletin-font-bold を設定し、見出しに bulletin-bold を適用している', () => {
    const doc = createFactorySamplePreset()
    doc.churchHeader.denomination = '日本基督教団'
    doc.churchHeader.churchName = '架空テスト教会'

    const { container } = render(<PrintSheets doc={doc} />)

    const printOnly = container.querySelector('.print-only') as HTMLElement | null
    expect(printOnly).not.toBeNull()
    expect(printOnly?.style.fontFamily.trimStart()).toMatch(
      /^['"]?UD デジタル 教科書体 N-R['"]?/,
    )
    expect(
      printOnly?.style.getPropertyValue('--bulletin-font-regular').trimStart(),
    ).toMatch(/^['"]?UD デジタル 教科書体 N-R['"]?/)
    expect(
      printOnly?.style.getPropertyValue('--bulletin-font-bold').trimStart(),
    ).toMatch(/^['"]?UD デジタル 教科書体 N-B['"]?/)

    const sheets = container.querySelectorAll('.print-sheet')
    expect(sheets).toHaveLength(2)

    const a5Pages = container.querySelectorAll('.a5-page')
    expect(a5Pages).toHaveLength(4)
    for (const page of a5Pages) {
      const el = page as HTMLElement
      expect(
        el.style.getPropertyValue('--bulletin-font-regular').trimStart(),
      ).toMatch(/^['"]?UD デジタル 教科書体 N-R['"]?/)
      expect(
        el.style.getPropertyValue('--bulletin-font-bold').trimStart(),
      ).toMatch(/^['"]?UD デジタル 教科書体 N-B['"]?/)
      expect(el.querySelectorAll('.bulletin-bold').length).toBeGreaterThan(0)
    }
  })

  it('index.css が --bulletin-font-regular / --bulletin-font-bold と @media print・筆文字設定を正しく定義している', async () => {
    const fsPromises = (await import(/* @vite-ignore */ `node:${'fs/promises'}`)) as {
      readFile: (path: string, encoding: 'utf8') => Promise<string>
    }
    const indexCss = await fsPromises.readFile('src/index.css', 'utf8')
    expect(indexCss).toContain(
      `--bulletin-font-regular: ${BULLETIN_FONT_REGULAR_STACK};`,
    )
    expect(indexCss).toContain(
      `--bulletin-font-bold: ${BULLETIN_FONT_BOLD_STACK};`,
    )
    expect(indexCss).toContain('var(--bulletin-font-regular,')
    expect(indexCss).toContain('var(--bulletin-font-bold,')
    expect(indexCss).toContain('@media print')
    expect(indexCss).toContain('.print-only .a5-page .bulletin-bold')
    expect(indexCss).toContain('.bulletin-title-gyosho')
    expect(indexCss).toContain('"HGP行書体"')
  })
})
