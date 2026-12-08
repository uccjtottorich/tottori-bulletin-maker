import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Page1Preview } from '../components/preview/Page1Preview'
import { Page2Preview } from '../components/preview/Page2Preview'
import { Page3Preview } from '../components/preview/Page3Preview'
import { Page4Preview } from '../components/preview/Page4Preview'
import { PrintSheets } from '../components/preview/PrintSheets'
import { createFactorySamplePreset } from '../data/samplePreset'

describe('Klee One 同梱フォント検証とプレビュー・印刷タイポグラフィ', () => {
  it('同梱されている Klee One Regular / SemiBold の WOFF2 ファイルが両方とも有効な wOF2 ヘッダを持つ', async () => {
    const fsPromises = (await import(/* @vite-ignore */ `node:${'fs/promises'}`)) as {
      readFile: (path: string) => Promise<Uint8Array>
    }
    const decodeMagic = (bytes: Uint8Array) =>
      String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3])

    const regularBytes = await fsPromises.readFile(
      'public/fonts/KleeOne-Regular.woff2',
    )
    const semiBoldBytes = await fsPromises.readFile(
      'public/fonts/KleeOne-SemiBold.woff2',
    )

    expect(decodeMagic(regularBytes)).toBe('wOF2')
    expect(decodeMagic(semiBoldBytes)).toBe('wOF2')
  })

  it('1〜4面プレビューの主要タイトル・チャプター見出しに bulletin-bold と font-semibold (600) が適用されている', () => {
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

    expect(denomEl.className).toContain('bulletin-bold')
    expect(denomEl.className).toContain('font-semibold')
    expect(churchEl.className).toContain('bulletin-bold')
    expect(churchEl.className).toContain('font-semibold')
    expect(orderTitleEl.className).toContain('bulletin-bold')
    expect(orderTitleEl.className).toContain('font-semibold')

    const p2 = render(<Page2Preview doc={doc} />)
    for (const heading of [
      '【今週の集会と予定】',
      '【次週以降の主な集会】',
      '【お 知 ら せ】',
    ]) {
      const el = p2.getByText(heading)
      expect(el.className).toContain('bulletin-bold')
      expect(el.className).toContain('font-semibold')
    }

    const p3 = render(<Page3Preview doc={doc} />)
    for (const heading of [
      '【今週の記念日】',
      '【献 金 報 告】',
      '【集 会 報 告】',
    ]) {
      const el = p3.getByText(heading)
      expect(el.className).toContain('bulletin-bold')
      expect(el.className).toContain('font-semibold')
    }

    const p4 = render(<Page4Preview doc={doc} />)
    const nextWeekHeading = p4.getByText(/<\s*次週/)
    const nextWeekHeaderRow = nextWeekHeading.closest('.bulletin-bold')
    expect(nextWeekHeaderRow).not.toBeNull()
    expect(nextWeekHeaderRow?.className).toContain('font-semibold')

    for (const heading of [
      '≪説教メモ≫',
      '【礼拝のために】',
      '【信仰生活のために】',
    ]) {
      const el = p4.getByText(heading)
      expect(el.className).toContain('bulletin-bold')
      expect(el.className).toContain('font-semibold')
    }
  })

  it('PrintSheets の印刷コンテナおよび全4面の A5 ページ枠が最優先フォントに Klee One を設定している', () => {
    const doc = createFactorySamplePreset()
    const { container } = render(<PrintSheets doc={doc} />)

    const printOnly = container.querySelector('.print-only') as HTMLElement | null
    expect(printOnly).not.toBeNull()
    expect(printOnly?.style.fontFamily.trimStart()).toMatch(/^['"]?Klee One['"]?/)

    const sheets = container.querySelectorAll('.print-sheet')
    expect(sheets).toHaveLength(2)

    const a5Pages = container.querySelectorAll('.a5-page')
    expect(a5Pages).toHaveLength(4)
    for (const page of a5Pages) {
      const el = page as HTMLElement
      expect(
        el.style.getPropertyValue('--bulletin-font').trimStart().startsWith("'Klee One'"),
      ).toBe(true)
      expect(
        el.style.getPropertyValue('--bulletin-font-bold').trimStart().startsWith("'Klee One'"),
      ).toBe(true)
    }
  })
})
