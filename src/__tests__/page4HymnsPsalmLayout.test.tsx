import { useState } from 'react'
import { cleanup, fireEvent, render, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { Page4Editor } from '../components/editor/Page4Editor'
import { Page4Preview } from '../components/preview/Page4Preview'
import { PrintSheets } from '../components/preview/PrintSheets'
import {
  createFactorySamplePreset,
  createSamplePreset,
} from '../data/samplePreset'
import type {
  BulletinDocument,
  CustomDefaultsStore,
  NextWeekHymnsPsalmStyle,
} from '../types/bulletin'
import {
  DEFAULT_NEXT_WEEK_HYMNS_PSALM_STYLE,
  estimateTextWidthEm,
  getNextWeekHymnsPsalmInlineStyle,
  NEXT_WEEK_HYMNS_PSALM_STYLE_BOUNDS,
  normalizeNextWeekHymnsPsalmStyle,
} from '../utils/autoFit'
import { carryOverToNextWeek } from '../utils/carryOver'
import {
  CUSTOM_DEFAULTS_STORAGE_KEY,
  loadCustomDefaults,
  saveCustomDefaults,
} from '../utils/customDefaults'
import {
  mergeWithPreset,
  parseBulletinJson,
  serializeBulletinJson,
} from '../utils/storage'

describe('4面 次週礼拝予告「讃美歌・交読詩編」1行維持と字間・横幅・間隔調整', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
  })

  afterEach(() => {
    cleanup()
    vi.useRealTimers()
    vi.restoreAllMocks()
    localStorage.clear()
    sessionStorage.clear()
  })

  it('3桁交読詩編でも1行維持スタイルが画面プレビュー・印刷プレビューに同一に適用され、規定幅に収まる', () => {
    const doc = createFactorySamplePreset()
    doc.page4.nextWeek.hymns = '83-234-237-91'
    doc.page4.nextWeek.responsivePsalm = '104：24〜30'
    doc.page4.nextWeek.responsivePsalmPage = ''
    doc.page4.nextWeekHymnsPsalmStyle = {
      scaleX: 94,
      letterSpacingEm: -0.02,
      itemGapEm: 0.8,
    }

    const preview = render(<Page4Preview doc={doc} />)
    const printView = render(<PrintSheets doc={doc} />)

    const previewLine = within(preview.container).getByTestId(
      'next-week-hymns-psalm-line',
    )
    const printPage4 = printView.container.querySelector(
      '[data-page="page4"]',
    ) as HTMLElement
    const printLine = within(printPage4).getByTestId('next-week-hymns-psalm-line')

    for (const el of [previewLine, printLine]) {
      expect(el.className).toContain('flex-nowrap')
      expect(el.className).toContain('whitespace-nowrap')
      expect(el.className).not.toContain('flex-wrap')
      expect(el.style.whiteSpace).toBe('nowrap')
      expect(el.style.columnGap).toBe('0.80em')
      expect(el.style.letterSpacing).toBe('-0.020em')
      expect(el.style.transform).toBe('scaleX(0.9400)')
      expect(el.style.transformOrigin).toBe('left center')
      expect(el.textContent).toContain('８３-２３４-２３７-９１')
      expect(el.textContent).toContain('交読詩編')
      expect(el.textContent).toContain('１０４：２４〜３０')
    }

    // 外側ラッパーが overflow-hidden を持たず、ベースライン揃えが崩れないこと
    expect(previewLine.parentElement?.className ?? '').not.toContain(
      'overflow-hidden',
    )

    // デフォルト itemGapEm=1.0 で 11pt / A5内寸(126.5mm - 22px chrome) に収まる確認
    const availableEm =
      ((148.5 - 22) * (96 / 25.4) - 22) / (11 * (96 / 72)) - 4.4
    const requiredEm =
      estimateTextWidthEm('８３-２３４-２３７-９１') +
      DEFAULT_NEXT_WEEK_HYMNS_PSALM_STYLE.itemGapEm +
      estimateTextWidthEm('交読詩編') +
      1.0 +
      estimateTextWidthEm('１０４：２４〜３０')
    expect(requiredEm).toBeLessThanOrEqual(availableEm)
  })

  it('getNextWeekHymnsPsalmInlineStyle は既定値で不要な transform / letterSpacing を出力せず、whitespace-nowrap と columnGap を付与する', () => {
    const style = getNextWeekHymnsPsalmInlineStyle(
      DEFAULT_NEXT_WEEK_HYMNS_PSALM_STYLE,
    )
    expect(style.whiteSpace).toBe('nowrap')
    expect(style.columnGap).toBe('1.00em')
    expect(style.transform).toBeUndefined()
    expect(style.letterSpacing).toBeUndefined()
  })

  it('微調整パネル内で「次週主日・節気名の調整（日付・礼拝名）」の直下に「讃美歌・交読詩編の調整」が表示され、3つのスライダーで更新・リセットできる', () => {
    function Harness() {
      const [doc, setDoc] = useState<BulletinDocument>(() => {
        const d = createFactorySamplePreset()
        d.page4.nextWeek.hymns = '83-234-237-91'
        d.page4.nextWeek.responsivePsalm = '104：24〜30'
        return d
      })
      return (
        <div>
          <Page4Editor
            doc={doc}
            onUpdateDoc={setDoc}
            onChangeDensity={(next) =>
              setDoc((prev) => ({
                ...prev,
                density: { ...prev.density, page4: next },
              }))
            }
          />
          <Page4Preview doc={doc} />
        </div>
      )
    }

    const view = render(<Harness />)
    const toggleBtn = view.getByTitle('次週礼拝予告の間隔・節気名の横幅を微調整')
    fireEvent.click(toggleBtn)

    const titleHeading = view.getByText('次週主日・節気名の調整（日付・礼拝名）')
    const hymnsHeading = view.getByText('讃美歌・交読詩編の調整')
    expect(
      titleHeading.compareDocumentPosition(hymnsHeading) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()

    const card = hymnsHeading.closest('.rounded-md') as HTMLElement
    const scaleSlider = within(card).getByLabelText(
      /^横幅（水平倍率）/,
    ) as HTMLInputElement
    const letterSlider = within(card).getByLabelText(/^字間/) as HTMLInputElement
    const gapSlider = within(card).getByLabelText(
      /^項目間の間隔/,
    ) as HTMLInputElement
    const resetBtn = within(card).getByRole('button', {
      name: 'リセット',
    }) as HTMLButtonElement

    expect(scaleSlider.min).toBe(
      String(NEXT_WEEK_HYMNS_PSALM_STYLE_BOUNDS.scaleX.min),
    )
    expect(scaleSlider.max).toBe(
      String(NEXT_WEEK_HYMNS_PSALM_STYLE_BOUNDS.scaleX.max),
    )
    expect(letterSlider.min).toBe(
      String(NEXT_WEEK_HYMNS_PSALM_STYLE_BOUNDS.letterSpacingEm.min),
    )
    expect(letterSlider.max).toBe(
      String(NEXT_WEEK_HYMNS_PSALM_STYLE_BOUNDS.letterSpacingEm.max),
    )
    expect(gapSlider.min).toBe(
      String(NEXT_WEEK_HYMNS_PSALM_STYLE_BOUNDS.itemGapEm.min),
    )
    expect(gapSlider.max).toBe(
      String(NEXT_WEEK_HYMNS_PSALM_STYLE_BOUNDS.itemGapEm.max),
    )
    expect(resetBtn.disabled).toBe(true)

    fireEvent.change(scaleSlider, { target: { value: '88' } })
    fireEvent.change(letterSlider, { target: { value: '-0.05' } })
    fireEvent.change(gapSlider, { target: { value: '0.6' } })

    expect(resetBtn.disabled).toBe(false)
    expect(within(card).getByText('88% (-12)')).toBeTruthy()
    expect(within(card).getByText('-0.05 em (-0.05)')).toBeTruthy()
    expect(within(card).getByText('0.6 em (-0.4)')).toBeTruthy()
    expect(toggleBtn.querySelector('span[title="標準値から微調整中"]')).not.toBeNull()

    const line = view.getByTestId('next-week-hymns-psalm-line')
    expect(line.style.transform).toBe('scaleX(0.8800)')
    expect(line.style.letterSpacing).toBe('-0.050em')
    expect(line.style.columnGap).toBe('0.60em')

    fireEvent.click(resetBtn)
    expect(resetBtn.disabled).toBe(true)
    expect(line.style.transform).toBe('')
    expect(line.style.letterSpacing).toBe('')
    expect(line.style.columnGap).toBe('1.00em')
    expect(toggleBtn.querySelector('span[title="標準値から微調整中"]')).toBeNull()
  })

  it('デフォルト保存で localStorage に永続化され、再マウントおよび「標準に戻す」で保存済み基準値が復元される', () => {
    const view = render(<App />)
    const pageNav = view.getByRole('navigation', { name: '編集ページ切替' })
    fireEvent.click(within(pageNav).getByRole('button', { name: /裏表紙/ }))

    fireEvent.click(view.getByTitle('次週礼拝予告の間隔・節気名の横幅を微調整'))
    const hymnsHeading = view.getByText('讃美歌・交読詩編の調整')
    const card = hymnsHeading.closest('.rounded-md') as HTMLElement

    fireEvent.change(within(card).getByLabelText(/^横幅（水平倍率）/), {
      target: { value: '90' },
    })
    fireEvent.change(within(card).getByLabelText(/^字間/), {
      target: { value: '-0.04' },
    })
    fireEvent.change(within(card).getByLabelText(/^項目間の間隔/), {
      target: { value: '0.7' },
    })

    fireEvent.click(within(card).getByRole('button', { name: 'デフォルト保存' }))
    expect(within(card).getByText('保存完了 ✓')).toBeTruthy()
    expect(within(card).getByText('基準設定済')).toBeTruthy()

    const savedStore = loadCustomDefaults()
    expect(savedStore.nextWeekHymnsPsalmStyle).toEqual({
      scaleX: 90,
      letterSpacingEm: -0.04,
      itemGapEm: 0.7,
    })

    // 一時変更後、ページ調整の「標準に戻す」で保存済みデフォルト値へ戻る
    fireEvent.change(within(card).getByLabelText(/^横幅（水平倍率）/), {
      target: { value: '75' },
    })
    const page4Panel = card.closest('.h-full') as HTMLElement
    fireEvent.click(
      within(page4Panel).getByTitle('ページ全体の基準文字サイズ・行間・間隔を調整'),
    )
    fireEvent.click(within(page4Panel).getByRole('button', { name: '標準に戻す' }))
    expect(
      (within(card).getByLabelText(/^横幅（水平倍率）/) as HTMLInputElement)
        .value,
    ).toBe('90')

    // ページ再読み込み相当: sessionStorage を消して App を再マウント
    cleanup()
    sessionStorage.clear()
    const reloaded = render(<App />)
    const reloadedNav = reloaded.getByRole('navigation', {
      name: '編集ページ切替',
    })
    fireEvent.click(within(reloadedNav).getByRole('button', { name: /裏表紙/ }))
    const reloadedLine = within(
      reloaded.container.querySelector('[data-page="page4"]') as HTMLElement,
    ).getByTestId('next-week-hymns-psalm-line')
    expect(reloadedLine.style.transform).toBe('scaleX(0.9000)')
    expect(reloadedLine.style.letterSpacing).toBe('-0.040em')
    expect(reloadedLine.style.columnGap).toBe('0.70em')

    // createSamplePreset() でも保存済みデフォルトが反映される
    expect(createSamplePreset().page4.nextWeekHymnsPsalmStyle).toEqual({
      scaleX: 90,
      letterSpacingEm: -0.04,
      itemGapEm: 0.7,
    })
  })

  it('JSON保存・復元、範囲外クランプ、未定義の旧JSONおよび破損 localStorage のフォールバックが安全に動作する', () => {
    const doc = createFactorySamplePreset()
    doc.page4.nextWeekHymnsPsalmStyle = {
      scaleX: 85,
      letterSpacingEm: -0.06,
      itemGapEm: 0.5,
    }
    const reparsed = parseBulletinJson(serializeBulletinJson(doc))
    expect(reparsed.page4.nextWeekHymnsPsalmStyle).toEqual({
      scaleX: 85,
      letterSpacingEm: -0.06,
      itemGapEm: 0.5,
    })

    // 範囲外値はクランプされる
    const clamped = mergeWithPreset({
      page4: {
        nextWeekHymnsPsalmStyle: {
          scaleX: 40,
          letterSpacingEm: -0.5,
          itemGapEm: 9,
        } as NextWeekHymnsPsalmStyle,
      },
    })
    expect(clamped.page4.nextWeekHymnsPsalmStyle).toEqual({
      scaleX: 70,
      letterSpacingEm: -0.1,
      itemGapEm: 2.5,
    })

    // 旧JSON（プロパティ未定義）はデフォルト値へフォールバック
    const legacy = mergeWithPreset({
      page4: {
        nextWeek: {
          dateLabel: '1月10日',
          hymns: '83-234-237-91',
          responsivePsalm: '104：24〜30',
        },
      },
    })
    expect(legacy.page4.nextWeekHymnsPsalmStyle).toEqual(
      DEFAULT_NEXT_WEEK_HYMNS_PSALM_STYLE,
    )

    // 不正値オブジェクトも安全にフォールバック
    expect(normalizeNextWeekHymnsPsalmStyle(null)).toEqual(
      DEFAULT_NEXT_WEEK_HYMNS_PSALM_STYLE,
    )
    expect(normalizeNextWeekHymnsPsalmStyle([])).toEqual(
      DEFAULT_NEXT_WEEK_HYMNS_PSALM_STYLE,
    )
    expect(
      normalizeNextWeekHymnsPsalmStyle({
        scaleX: Number.NaN,
        letterSpacingEm: 'bad',
        itemGapEm: 1.2,
      }),
    ).toEqual({
      scaleX: 100,
      letterSpacingEm: 0,
      itemGapEm: 1.2,
    })

    // localStorage の不正・範囲外カスタムデフォルトを安全にサニタイズ
    saveCustomDefaults({
      version: 1,
      nextWeekHymnsPsalmStyle: {
        scaleX: 10,
        letterSpacingEm: 2,
        itemGapEm: -3,
      },
    })
    expect(loadCustomDefaults().nextWeekHymnsPsalmStyle).toEqual({
      scaleX: 70,
      letterSpacingEm: 0.1,
      itemGapEm: 0.4,
    })

    localStorage.setItem(
      CUSTOM_DEFAULTS_STORAGE_KEY,
      JSON.stringify({ version: 1, nextWeekHymnsPsalmStyle: 'corrupted' }),
    )
    expect(loadCustomDefaults().nextWeekHymnsPsalmStyle).toBeUndefined()
  })

  it('次週へ繰越ではカスタムデフォルト未保存時に現在値を維持し、保存済み時は保存デフォルト値を適用する', () => {
    const doc = createFactorySamplePreset()
    doc.page4.nextWeekHymnsPsalmStyle = {
      scaleX: 86,
      letterSpacingEm: -0.03,
      itemGapEm: 0.6,
    }

    // カスタムデフォルトなし -> 編集中値を維持
    const carriedWithoutDefault = carryOverToNextWeek(doc, { version: 1 })
    expect(carriedWithoutDefault.page4.nextWeekHymnsPsalmStyle).toEqual({
      scaleX: 86,
      letterSpacingEm: -0.03,
      itemGapEm: 0.6,
    })

    // カスタムデフォルトあり -> 保存デフォルト値を適用
    const custom: CustomDefaultsStore = {
      version: 1,
      nextWeekHymnsPsalmStyle: {
        scaleX: 92,
        letterSpacingEm: -0.02,
        itemGapEm: 0.8,
      },
    }
    const carriedWithDefault = carryOverToNextWeek(doc, custom)
    expect(carriedWithDefault.page4.nextWeekHymnsPsalmStyle).toEqual({
      scaleX: 92,
      letterSpacingEm: -0.02,
      itemGapEm: 0.8,
    })
  })
})
