import { cleanup, fireEvent, render, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { PageDensityControl } from '../components/PageDensityControl'
import { PreviewPane } from '../components/preview/PreviewPane'
import { createFactorySamplePreset } from '../data/samplePreset'
import type { CustomDefaultsStore, PageKey } from '../types/bulletin'
import {
  computeAutoFit,
  DEFAULT_DENSITY_BY_PAGE,
  DENSITY_BOUNDS,
  PAGE_BLOCK_SPECS,
} from '../utils/autoFit'
import { saveCustomDefaults } from '../utils/customDefaults'
import { saveDraftToSessionStorage } from '../utils/storage'

function createMockMeasureEnv(
  availableHeight: number,
  computeHeight: (pageEl: HTMLElement) => number,
) {
  const pageEl = document.createElement('div')
  const boxEl = document.createElement('div')
  const flowEl = document.createElement('div')

  Object.defineProperty(boxEl, 'clientHeight', {
    configurable: true,
    value: availableHeight,
  })
  Object.defineProperty(flowEl, 'offsetHeight', {
    configurable: true,
    get: () => computeHeight(pageEl),
  })
  Object.defineProperty(flowEl, 'scrollHeight', {
    configurable: true,
    get: () => computeHeight(pageEl),
  })

  return { pageEl, boxEl, flowEl }
}

describe('全ページ(1〜4P)「自動調整」縦方向間隔専用化・文字サイズ/字間/横幅保護', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    localStorage.clear()
    sessionStorage.clear()
  })

  it('1〜4Pすべてで縮小・拡張のどちらの場合も fontSizePt と全ブロック fontSizeOffsetPt が一切変更されない', () => {
    const pages: PageKey[] = ['page1', 'page2', 'page3', 'page4']

    for (const pk of pages) {
      const specs = PAGE_BLOCK_SPECS[pk]
      const current = {
        ...DEFAULT_DENSITY_BY_PAGE[pk],
        fontSizePt: 10.2,
        lineHeight: 1.38,
        paragraphSpacingPt: 2.5,
        sectionSpacingPt: 6.0,
        blockOverrides: Object.fromEntries(
          specs.map((s, idx) => [
            s.key,
            {
              fontSizeOffsetPt: idx === 0 ? -0.6 : 0.4,
              lineHeightOffset: 0,
              paragraphSpacingOffsetPt: 0,
              sectionSpacingOffsetPt: 0,
            },
          ]),
        ),
      }
      const customDefaults: CustomDefaultsStore = {
        version: 1,
        pages: {
          [pk]: {
            fontSizePt: 11.0, // 保存済みと現在の fontSizePt が異なっていても現在値を守る
            lineHeight: 1.38,
            paragraphSpacingPt: 2.5,
            sectionSpacingPt: 6.0,
          },
        },
        blocks: {
          [`${pk}.${specs[0].key}`]: {
            fontSizePt: 9.0,
            lineHeight: 1.35,
            paragraphSpacingPt: 2.0,
            sectionSpacingPt: 5.0,
          },
        },
      }

      // A) 溢れ（縮小）ケース
      const shrinkEnv = createMockMeasureEnv(718, (el) => {
        const lh = parseFloat(el.style.getPropertyValue('--page-line-height') || '1.38')
        const pGap = parseFloat(el.style.getPropertyValue('--page-p-gap') || '2.5')
        const sec = parseFloat(el.style.getPropertyValue('--page-sec-gap') || '6')
        return Math.round(520 + (lh / 1.38) * 180 + pGap * 12 + sec * 8)
      })
      const shrinkResult = computeAutoFit(
        pk,
        shrinkEnv.pageEl,
        shrinkEnv.boxEl,
        shrinkEnv.flowEl,
        current,
        customDefaults,
      )
      expect(shrinkResult.status).toBe('fitted')
      expect(shrinkResult.next.fontSizePt).toBe(10.2)
      for (const spec of specs) {
        expect(shrinkResult.next.blockOverrides[spec.key].fontSizeOffsetPt).toBe(
          current.blockOverrides[spec.key].fontSizeOffsetPt,
        )
      }
      expect(
        shrinkResult.next.sectionSpacingPt < current.sectionSpacingPt ||
          shrinkResult.next.paragraphSpacingPt < current.paragraphSpacingPt ||
          shrinkResult.next.lineHeight < current.lineHeight,
      ).toBe(true)

      // B) 余白過多（拡張）ケース
      const expandEnv = createMockMeasureEnv(718, (el) => {
        const lh = parseFloat(el.style.getPropertyValue('--page-line-height') || '1.38')
        const pGap = parseFloat(el.style.getPropertyValue('--page-p-gap') || '2.5')
        const sec = parseFloat(el.style.getPropertyValue('--page-sec-gap') || '6')
        return Math.round(350 + (lh / 1.38) * 160 + pGap * 10 + sec * 6)
      })
      const expandResult = computeAutoFit(
        pk,
        expandEnv.pageEl,
        expandEnv.boxEl,
        expandEnv.flowEl,
        current,
        { version: 1 },
      )
      expect(expandResult.next.fontSizePt).toBe(10.2)
      for (const spec of specs) {
        expect(expandResult.next.blockOverrides[spec.key].fontSizeOffsetPt).toBe(
          current.blockOverrides[spec.key].fontSizeOffsetPt,
        )
      }
    }
  })

  it('行間・間隔を最小値まで縮めても収まらない場合、フォントサイズを絶対に下げず overflow-at-min を返す', () => {
    const current = {
      ...DEFAULT_DENSITY_BY_PAGE.page4,
      fontSizePt: 11.4,
      blockOverrides: {
        ...DEFAULT_DENSITY_BY_PAGE.page4.blockOverrides,
        regularMeetings: {
          fontSizeOffsetPt: -2.0,
          lineHeightOffset: 0,
          paragraphSpacingOffsetPt: 0,
          sectionSpacingOffsetPt: 0,
        },
      },
    }

    const env = createMockMeasureEnv(718, () => 980)
    const res = computeAutoFit(
      'page4',
      env.pageEl,
      env.boxEl,
      env.flowEl,
      current,
    )

    expect(res.status).toBe('overflow-at-min')
    expect(res.next.fontSizePt).toBe(11.4)
    expect(res.next.blockOverrides.regularMeetings.fontSizeOffsetPt).toBe(-2.0)
    expect(res.next.sectionSpacingPt).toBe(DENSITY_BOUNDS.sectionSpacingPt.min)
    expect(res.next.paragraphSpacingPt).toBe(
      DENSITY_BOUNDS.paragraphSpacingPt.min,
    )
    expect(res.next.lineHeight).toBe(DENSITY_BOUNDS.lineHeight.min)
  })

  it('App統合: 4Pの自動調整で字間・横幅・定例集会個別調整値は不変のまま保護され、最小値超過時に案内トーストを表示する', () => {
    const doc = createFactorySamplePreset()
    doc.density.page4.fontSizePt = 10.6
    doc.page4.nextWeekHymnsPsalmStyle = {
      scaleX: 88,
      letterSpacingEm: -0.04,
      itemGapEm: 0.7,
    }
    doc.page4.regularMeetingsColumns = 2
    doc.page4.regularMeetingsStyle = {
      fontSizeOffsetPt: -2.2,
      letterSpacingEm: -0.03,
      lineHeightOffset: 0,
      columnGapMm: 5.5,
      dayOffsetX: 0.8,
    }
    doc.page4.regularMeetings = [
      {
        id: 'rm-1',
        name: '聖書に親しむ集い',
        day: '第2・4主日',
        time: '礼拝後',
        nameLetterSpacing: 0.06,
        nameScaleX: 82,
        dayLetterSpacing: -0.03,
        dayScaleX: 67,
        dayOffsetX: -0.5,
        timeLetterSpacing: -0.02,
        timeScaleX: 85,
      },
    ]

    saveCustomDefaults({
      version: 1,
      regularMeetingsPreset: {
        style: { ...doc.page4.regularMeetingsStyle },
        columns: 2,
        position: 'bottom',
        labelStyle: 'stacked',
        items: doc.page4.regularMeetings,
      },
    })
    saveDraftToSessionStorage(doc)

    // jsdom では clientHeight=0 のため、モックで「最小間隔でも溢れる」状態を再現する
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(718)
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(960)
    vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(960)

    const view = render(<App />)
    const nav = view.getByRole('navigation', { name: '編集ページ切替' })
    fireEvent.click(within(nav).getByRole('button', { name: /裏表紙/ }))

    const page4Panel = view.container.querySelector(
      '.page-density[data-open]',
    ) as HTMLElement
    // 4P の自動調整ボタンをクリック（非表示ページ分を除き visible な page4 のものを取得）
    const autoFitBtns = view.getAllByRole('button', { name: '自動調整' })
    const page4AutoFitBtn = autoFitBtns[autoFitBtns.length - 1]
    expect(page4Panel).not.toBeNull()
    fireEvent.click(page4AutoFitBtn)

    // トースト案内が表示される
    expect(
      view.getByText(
        /行間・間隔の最小値でも収まりきりませんでした.*文字サイズや文章量を調整してください。/,
      ),
    ).toBeTruthy()

    // 4P のフォントサイズ・字間・横幅・定例集会個別7項目が一切変化していない
    const p4Preview = view.container.querySelector(
      '.preview-pane [data-page="page4"]',
    ) as HTMLElement
    expect(p4Preview.style.getPropertyValue('--page-font-size')).toBe('10.6pt')

    const hymnsLine = within(p4Preview).getByTestId(
      'next-week-hymns-psalm-line',
    )
    expect(hymnsLine.style.transform).toBe('scaleX(0.8800)')
    expect(hymnsLine.style.letterSpacing).toBe('-0.040em')
    expect(hymnsLine.style.columnGap).toBe('0.70em')

    const listEl = within(p4Preview).getByTestId('regular-meetings-list')
    expect(listEl.style.letterSpacing).toBe('-0.030em')
    expect(listEl.style.columnGap).toBe('5.5mm')

    const nameInner = listEl.querySelector(
      '.regular-meetings-name-inner',
    ) as HTMLElement
    const dayInner = listEl.querySelector(
      '.regular-meetings-day-inner',
    ) as HTMLElement
    const timeInner = listEl.querySelector(
      '.regular-meetings-time-inner',
    ) as HTMLElement

    expect(nameInner.style.transform).toBe('scaleX(0.8200)')
    expect(nameInner.style.letterSpacing).toBe('0.030em') // -0.03 + 0.06
    expect(dayInner.style.transform).toBe('translateX(0.3mm) scaleX(0.6700)') // 0.8 + (-0.5)
    expect(dayInner.style.letterSpacing).toBe('-0.060em') // -0.03 + (-0.03)
    expect(timeInner.style.transform).toBe('scaleX(0.8500)')
    expect(timeInner.style.letterSpacing).toBe('-0.090em') // -0.03 + (-0.04) + (-0.02)
  })

  it('自動調整ボタンのツールチップとⓘ案内に「文字サイズ・字間・横幅はそのまま」が明記されている', () => {
    const expectedTip =
      '文字サイズ・字間・横幅はそのままに、行間と間隔のみを自動調整します'

    // 正常状態の PageDensityControl
    const normal = render(
      <PageDensityControl
        pageKey="page4"
        pageLabel="4面（裏表紙・次週予告・説教メモ）"
        density={DEFAULT_DENSITY_BY_PAGE.page4}
        measurement={{
          usedHeight: 650,
          availableHeight: 718,
          occupancy: 650 / 718,
          overflowPx: 0,
          isOverflowing: false,
        }}
        onChange={vi.fn()}
        onAutoFit={vi.fn()}
      />,
    )
    expect(normal.getByRole('button', { name: '自動調整' }).getAttribute('title')).toBe(
      expectedTip,
    )
    fireEvent.click(normal.getByRole('button', { name: /状態詳細と対処案内/ }))
    expect(normal.getByRole('region', { name: /対処案内/ }).textContent).toContain(
      '文字サイズ・字間・横幅をそのままに、行間と間隔のみを整えます',
    )
    cleanup()

    // 溢れ状態の PageDensityControl
    const overflow = render(
      <PageDensityControl
        pageKey="page2"
        pageLabel="2面（集会予定・お知らせ前半）"
        density={DEFAULT_DENSITY_BY_PAGE.page2}
        measurement={{
          usedHeight: 760,
          availableHeight: 718,
          occupancy: 760 / 718,
          overflowPx: 42,
          isOverflowing: true,
        }}
        onChange={vi.fn()}
        onAutoFit={vi.fn()}
      />,
    )
    fireEvent.click(overflow.getByRole('button', { name: /状態詳細と対処案内/ }))
    expect(
      overflow.getByRole('region', { name: /対処案内/ }).textContent,
    ).toContain('文字サイズ・字間・横幅は変わりません')
    cleanup()

    // PreviewPane（通常・面付け両方）
    const preview = render(
      <PreviewPane
        doc={createFactorySamplePreset()}
        activePage="page1"
        previewMode="single"
        tabScrollSeq={0}
        onPreviewModeChange={vi.fn()}
        onSelectPage={vi.fn()}
        onSelectSection={vi.fn()}
        measurements={{}}
        onRegisterRefs={vi.fn()}
        onMeasure={vi.fn()}
        onAutoFit={vi.fn()}
      />,
    )
    expect(
      preview.getByRole('button', { name: '自動調整' }).getAttribute('title'),
    ).toBe(expectedTip)
  })
})
