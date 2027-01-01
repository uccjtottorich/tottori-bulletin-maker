import { cleanup, fireEvent, render, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { PageDensityControl } from '../components/PageDensityControl'
import { A5PageFrame } from '../components/preview/A5PageFrame'
import { PreviewPane } from '../components/preview/PreviewPane'
import { createFactorySamplePreset } from '../data/samplePreset'
import type { CustomDefaultsStore, PageKey } from '../types/bulletin'
import {
  AUTO_FIT_TARGETS,
  computeAutoFit,
  DEFAULT_DENSITY_BY_PAGE,
  DENSITY_BOUNDS,
  getEffectiveBlockLayout,
  PAGE_BLOCK_SPECS,
} from '../utils/autoFit'
import { saveCustomDefaults } from '../utils/customDefaults'
import { getFontOption } from '../utils/fonts'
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

  it('4Pの78%状態から保存済みカスタム基準値があっても98〜100%へ拡張し、定例集会ボックス内部の行間・段落間隔は固定し外側間隔のみ広げる', () => {
    const customDefaults: CustomDefaultsStore = {
      version: 1,
      pages: {
        page4: {
          fontSizePt: 10.6,
          lineHeight: 1.32,
          paragraphSpacingPt: 2.0,
          sectionSpacingPt: 5.0,
        },
      },
      blocks: {
        'page4.regularMeetings': {
          fontSizePt: 8.6,
          lineHeight: 1.28,
          paragraphSpacingPt: 1.5,
          sectionSpacingPt: 5.0,
        },
      },
    }

    const current = {
      ...DEFAULT_DENSITY_BY_PAGE.page4,
      fontSizePt: 10.6,
      lineHeight: 1.32,
      paragraphSpacingPt: 2.0,
      sectionSpacingPt: 5.0,
      blockOverrides: {
        ...DEFAULT_DENSITY_BY_PAGE.page4.blockOverrides,
        regularMeetings: {
          fontSizeOffsetPt: -2.0,
          lineHeightOffset: -0.04,
          paragraphSpacingOffsetPt: -0.5,
          sectionSpacingOffsetPt: 0,
        },
      },
    }

    // 初期状態 718px 中 560px (78%)、行間・間隔を広げると 98〜100% に到達する
    const env = createMockMeasureEnv(718, (el) => {
      const lh = parseFloat(
        el.style.getPropertyValue('--page-line-height') || '1.32',
      )
      const pGap = parseFloat(
        el.style.getPropertyValue('--page-p-gap') || '2.0',
      )
      const sec = parseFloat(
        el.style.getPropertyValue('--page-sec-gap') || '5.0',
      )
      return Math.round(560 + (lh - 1.32) * 180 + (pGap - 2.0) * 10 + (sec - 5.0) * 5)
    })

    const first = computeAutoFit(
      'page4',
      env.pageEl,
      env.boxEl,
      env.flowEl,
      current,
      customDefaults,
    )
    expect(first.status).toBe('fitted')
    expect(first.measurement.occupancy).toBeGreaterThanOrEqual(
      AUTO_FIT_TARGETS.page4.minOptimalOccupancy,
    )
    expect(first.measurement.occupancy).toBeLessThanOrEqual(
      AUTO_FIT_TARGETS.page4.maxTargetOccupancy,
    )
    expect(first.measurement.isOverflowing).toBe(false)
    expect(first.measurement.overflowPx).toBe(0)
    // 文字サイズは不変
    expect(first.next.fontSizePt).toBe(10.6)
    expect(first.next.blockOverrides.regularMeetings.fontSizeOffsetPt).toBe(-2.0)
    // 定例集会ボックスの内部行間・段落間隔は保存済み基準値に固定、外側セクション間隔のみ拡張
    const rmEff = getEffectiveBlockLayout(first.next, 'regularMeetings')
    expect(rmEff.lineHeight).toBe(1.28)
    expect(rmEff.paragraphSpacingPt).toBe(1.5)
    expect(rmEff.sectionSpacingPt).toBeGreaterThan(5.0)

    // 2回目は目標範囲内のため already-optimal
    const second = computeAutoFit(
      'page4',
      env.pageEl,
      env.boxEl,
      env.flowEl,
      first.next,
      customDefaults,
    )
    expect(second.status).toBe('already-optimal')
  })

  it('4Pで上限値まで広げても98%に届かない場合は already-optimal にせず at-max を返す', () => {
    const current = {
      ...DEFAULT_DENSITY_BY_PAGE.page4,
      fontSizePt: 10.6,
      lineHeight: 1.32,
      paragraphSpacingPt: 2.0,
      sectionSpacingPt: 5.0,
    }

    // 上限値まで広げても 600px (84%) にしかならない疎なページ
    const env = createMockMeasureEnv(718, (el) => {
      const lh = parseFloat(
        el.style.getPropertyValue('--page-line-height') || '1.32',
      )
      const pGap = parseFloat(
        el.style.getPropertyValue('--page-p-gap') || '2.0',
      )
      const sec = parseFloat(
        el.style.getPropertyValue('--page-sec-gap') || '5.0',
      )
      return Math.round(
        560 + (lh - 1.32) * 15 + (pGap - 2.0) * 1.5 + (sec - 5.0) * 0.6,
      )
    })

    const first = computeAutoFit(
      'page4',
      env.pageEl,
      env.boxEl,
      env.flowEl,
      current,
    )
    expect(first.status).toBe('at-max')
    expect(first.next.sectionSpacingPt).toBe(DENSITY_BOUNDS.sectionSpacingPt.max)
    expect(first.next.paragraphSpacingPt).toBe(
      DENSITY_BOUNDS.paragraphSpacingPt.max,
    )
    expect(first.next.lineHeight).toBe(DENSITY_BOUNDS.lineHeight.max)
    expect(first.measurement.occupancy).toBeLessThan(
      AUTO_FIT_TARGETS.page4.minOptimalOccupancy,
    )

    // すでに上限値に達した状態での2回目も at-max のまま（最適なバランスと誤表示しない）
    const second = computeAutoFit(
      'page4',
      env.pageEl,
      env.boxEl,
      env.flowEl,
      first.next,
    )
    expect(second.status).toBe('at-max')
  })

  it('App統合: 4Pの拡張上限到達時に「調整上限に達しました」トーストを表示し、定例集会の内部書式を保護する', () => {
    const doc = createFactorySamplePreset()
    doc.density.page4.fontSizePt = 10.6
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
      pages: {
        page4: {
          fontSizePt: 10.6,
          lineHeight: 1.32,
          paragraphSpacingPt: 2.0,
          sectionSpacingPt: 5.0,
        },
      },
      regularMeetingsPreset: {
        style: { ...doc.page4.regularMeetingsStyle },
        columns: 2,
        position: 'bottom',
        labelStyle: 'stacked',
        items: doc.page4.regularMeetings,
      },
    })
    saveDraftToSessionStorage(doc)

    // 上限値でも 560px / 718px = 78% のままの疎なページ
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(718)
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(560)
    vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(560)

    const view = render(<App />)
    const nav = view.getByRole('navigation', { name: '編集ページ切替' })
    fireEvent.click(within(nav).getByRole('button', { name: /裏表紙/ }))

    const autoFitBtns = view.getAllByRole('button', { name: '自動調整' })
    const page4AutoFitBtn = autoFitBtns[autoFitBtns.length - 1]
    fireEvent.click(page4AutoFitBtn)

    expect(
      view.getByText('4面: 調整上限に達しました（占有率 78%）'),
    ).toBeTruthy()
    expect(view.queryByText(/最適なバランスです/)).toBeNull()

    const p4Preview = view.container.querySelector(
      '.preview-pane [data-page="page4"]',
    ) as HTMLElement
    expect(p4Preview.style.getPropertyValue('--page-font-size')).toBe('10.6pt')
    expect(p4Preview.style.getPropertyValue('--block-lh-regularMeetings')).toBe(
      '1.32',
    )
    expect(
      p4Preview.style.getPropertyValue('--block-pgap-regularMeetings'),
    ).toBe('2pt')

    const listEl = within(p4Preview).getByTestId('regular-meetings-list')
    expect(listEl.style.letterSpacing).toBe('-0.030em')
    expect(listEl.style.columnGap).toBe('5.5mm')
    expect(
      (listEl.querySelector('.regular-meetings-name-inner') as HTMLElement)
        .style.transform,
    ).toBe('scaleX(0.8200)')
    expect(
      (listEl.querySelector('.regular-meetings-day-inner') as HTMLElement)
        .style.transform,
    ).toBe('translateX(0.3mm) scaleX(0.6700)')
    expect(
      (listEl.querySelector('.regular-meetings-time-inner') as HTMLElement)
        .style.transform,
    ).toBe('scaleX(0.8500)')
  })

  it('App統合: 4Pが78%から98〜100%へ拡張したとき、1回目は調整完了・2回目は最適なバランスのトーストを表示し定例集会の内部書式を保護する', () => {
    const doc = createFactorySamplePreset()
    doc.density.page4.fontSizePt = 10.6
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
      pages: {
        page4: {
          fontSizePt: 10.6,
          lineHeight: 1.32,
          paragraphSpacingPt: 2.0,
          sectionSpacingPt: 5.0,
        },
      },
      regularMeetingsPreset: {
        style: { ...doc.page4.regularMeetingsStyle },
        columns: 2,
        position: 'bottom',
        labelStyle: 'stacked',
        items: doc.page4.regularMeetings,
      },
    })
    saveDraftToSessionStorage(doc)

    const calcHeight = (el: HTMLElement) => {
      const pageEl = el.closest?.('.a5-page[data-page="page4"]') as HTMLElement | null
      if (!pageEl) return 600
      const lh = parseFloat(
        pageEl.style.getPropertyValue('--page-line-height') || '1.32',
      )
      const pGap = parseFloat(
        pageEl.style.getPropertyValue('--page-p-gap') || '2.0',
      )
      const sec = parseFloat(
        pageEl.style.getPropertyValue('--page-sec-gap') || '5.0',
      )
      return Math.round(
        560 + (lh - 1.32) * 180 + (pGap - 2.0) * 10 + (sec - 5.0) * 5,
      )
    }

    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(718)
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(
      function (this: HTMLElement) {
        return calcHeight(this)
      },
    )
    vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockImplementation(
      function (this: HTMLElement) {
        return calcHeight(this)
      },
    )

    const view = render(<App />)
    const nav = view.getByRole('navigation', { name: '編集ページ切替' })
    fireEvent.click(within(nav).getByRole('button', { name: /裏表紙/ }))

    const autoFitBtns = view.getAllByRole('button', { name: '自動調整' })
    const page4AutoFitBtn = autoFitBtns[autoFitBtns.length - 1]

    // 1回目: 78% → 98〜100% へ自動調整
    fireEvent.click(page4AutoFitBtn)
    expect(
      view.getByText(/4面の行間・間隔を自動調整しました（占有率 (9[89]|100)%）/),
    ).toBeTruthy()

    const p4Preview = view.container.querySelector(
      '.preview-pane [data-page="page4"]',
    ) as HTMLElement
    expect(p4Preview.style.getPropertyValue('--page-font-size')).toBe('10.6pt')
    expect(p4Preview.style.getPropertyValue('--block-lh-regularMeetings')).toBe(
      '1.32',
    )
    expect(
      p4Preview.style.getPropertyValue('--block-pgap-regularMeetings'),
    ).toBe('2pt')
    expect(
      p4Preview.style.getPropertyValue('--block-font-regularMeetings'),
    ).toBe('10.6pt')

    const listEl = within(p4Preview).getByTestId('regular-meetings-list')
    expect(listEl.style.letterSpacing).toBe('-0.030em')
    expect(listEl.style.columnGap).toBe('5.5mm')
    expect(
      (listEl.querySelector('.regular-meetings-name-inner') as HTMLElement)
        .style.transform,
    ).toBe('scaleX(0.8200)')
    expect(
      (listEl.querySelector('.regular-meetings-day-inner') as HTMLElement)
        .style.transform,
    ).toBe('translateX(0.3mm) scaleX(0.6700)')
    expect(
      (listEl.querySelector('.regular-meetings-time-inner') as HTMLElement)
        .style.transform,
    ).toBe('scaleX(0.8500)')

    // 2回目: 目標範囲内なので「最適なバランスです」
    fireEvent.click(page4AutoFitBtn)
    expect(
      view.getByText(
        /4面: 行間・間隔はすでに最適なバランスです（占有率 (9[89]|100)%）/,
      ),
    ).toBeTruthy()
  })

  it('解消不能な溢れ時、小数第4位が切り上がる保存済み基準値でも無限ループせず有限回数で overflow-at-min を返す', () => {
    const trickyPresets = [
      {
        fontSizePt: 10.6,
        sectionSpacingPt: 7.0,
        paragraphSpacingPt: 3.0,
        lineHeight: 1.38,
      },
      {
        fontSizePt: 10.6,
        sectionSpacingPt: 12.0,
        paragraphSpacingPt: 4.5,
        lineHeight: 1.5,
      },
      {
        fontSizePt: 10.6,
        sectionSpacingPt: 24.0,
        paragraphSpacingPt: 14.0,
        lineHeight: 2.0,
      },
    ]

    for (const preset of trickyPresets) {
      let measureCalls = 0
      const pageEl = document.createElement('div')
      const boxEl = document.createElement('div')
      const flowEl = document.createElement('div')
      Object.defineProperty(boxEl, 'clientHeight', {
        configurable: true,
        value: 718,
      })
      Object.defineProperty(flowEl, 'offsetHeight', {
        configurable: true,
        get: () => {
          measureCalls += 1
          return 960
        },
      })
      Object.defineProperty(flowEl, 'scrollHeight', {
        configurable: true,
        get: () => 960,
      })

      const current = {
        ...DEFAULT_DENSITY_BY_PAGE.page4,
        ...preset,
        blockOverrides: {
          ...DEFAULT_DENSITY_BY_PAGE.page4.blockOverrides,
          sermonMemo: {
            fontSizeOffsetPt: -0.5,
            lineHeightOffset: 0,
            paragraphSpacingOffsetPt: 0,
            sectionSpacingOffsetPt: 0,
          },
        },
      }
      const customDefaults: CustomDefaultsStore = {
        version: 1,
        pages: { page4: preset },
      }

      const res = computeAutoFit(
        'page4',
        pageEl,
        boxEl,
        flowEl,
        current,
        customDefaults,
      )

      expect(res.status).toBe('overflow-at-min')
      expect(measureCalls).toBeLessThanOrEqual(160)
      expect(res.next.sectionSpacingPt).toBe(DENSITY_BOUNDS.sectionSpacingPt.min)
      expect(res.next.paragraphSpacingPt).toBe(
        DENSITY_BOUNDS.paragraphSpacingPt.min,
      )
      expect(res.next.lineHeight).toBe(DENSITY_BOUNDS.lineHeight.min)
      expect(res.next.fontSizePt).toBe(preset.fontSizePt)
      expect(res.next.blockOverrides.sermonMemo.fontSizeOffsetPt).toBe(-0.5)
    }
  })

  it('availableHeight が 0 の場合は即時終了して現在値を維持する', () => {
    let measureCalls = 0
    const pageEl = document.createElement('div')
    const boxEl = document.createElement('div')
    const flowEl = document.createElement('div')
    Object.defineProperty(boxEl, 'clientHeight', {
      configurable: true,
      value: 0,
    })
    Object.defineProperty(flowEl, 'offsetHeight', {
      configurable: true,
      get: () => {
        measureCalls += 1
        return 740
      },
    })
    Object.defineProperty(flowEl, 'scrollHeight', {
      configurable: true,
      get: () => 740,
    })

    const current = {
      ...DEFAULT_DENSITY_BY_PAGE.page4,
      fontSizePt: 10.6,
      lineHeight: 1.4,
    }
    const res = computeAutoFit('page4', pageEl, boxEl, flowEl, current)
    expect(res.status).toBe('already-optimal')
    expect(res.next).toEqual(current)
    expect(measureCalls).toBeLessThanOrEqual(4)
  })

  it('A5PageFrame は溢れ状態でも同一計測値なら onMeasure を再呼び出しせず、リセットや高さ変化時のみ通知する', () => {
    let currentHeight = 740
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(718)
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(
      () => currentHeight,
    )
    vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockImplementation(
      () => currentHeight,
    )

    const fontOption = getFontOption('ud-kyokasho')
    const onMeasure = vi.fn()
    const view = render(
      <A5PageFrame
        pageKey="page4"
        density={DEFAULT_DENSITY_BY_PAGE.page4}
        fontOption={fontOption}
        onMeasure={onMeasure}
      >
        <div>長文説教メモ</div>
      </A5PageFrame>,
    )

    expect(onMeasure).toHaveBeenCalledTimes(1)
    const firstMeasurement = onMeasure.mock.calls[0][1]
    expect(firstMeasurement.isOverflowing).toBe(true)

    // 同一の measurement prop で再レンダーしても onMeasure は呼ばれない
    view.rerender(
      <A5PageFrame
        pageKey="page4"
        density={DEFAULT_DENSITY_BY_PAGE.page4}
        fontOption={fontOption}
        measurement={firstMeasurement}
        onMeasure={onMeasure}
      >
        <div>長文説教メモ</div>
      </A5PageFrame>,
    )
    expect(onMeasure).toHaveBeenCalledTimes(1)

    // measurement が undefined にリセットされた場合は再通知する
    view.rerender(
      <A5PageFrame
        pageKey="page4"
        density={DEFAULT_DENSITY_BY_PAGE.page4}
        fontOption={fontOption}
        measurement={undefined}
        onMeasure={onMeasure}
      >
        <div>長文説教メモ</div>
      </A5PageFrame>,
    )
    expect(onMeasure).toHaveBeenCalledTimes(2)

    // 高さが変化した場合は再通知する
    currentHeight = 780
    view.rerender(
      <A5PageFrame
        pageKey="page4"
        density={DEFAULT_DENSITY_BY_PAGE.page4}
        fontOption={fontOption}
        measurement={firstMeasurement}
        onMeasure={onMeasure}
      >
        <div>さらに長文の説教メモ</div>
      </A5PageFrame>,
    )
    expect(onMeasure).toHaveBeenCalledTimes(3)
    expect(onMeasure.mock.calls[2][1].usedHeight).toBe(780)
  })

  it('App統合: 4面の長文説教メモで103%溢れが起きても停止せず、自動調整で overflow-at-min トーストを表示する', () => {
    const doc = createFactorySamplePreset()
    doc.density.page4.fontSizePt = 10.6
    saveCustomDefaults({
      version: 1,
      pages: {
        page4: {
          fontSizePt: 10.6,
          sectionSpacingPt: 7.0,
          paragraphSpacingPt: 3.0,
          lineHeight: 1.38,
        },
      },
    })
    saveDraftToSessionStorage(doc)

    // 740 / 718 ≒ 103% の解消不能な溢れ状態を再現
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(718)
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(740)
    vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(740)

    const view = render(<App />)
    const nav = view.getByRole('navigation', { name: '編集ページ切替' })
    fireEvent.click(within(nav).getByRole('button', { name: /裏表紙/ }))

    // 長文の説教メモを入力してもフリーズせず溢れ警告（103%）が表示される
    const memoArea = view.container.querySelector(
      '#sermon-memo-body',
    ) as HTMLTextAreaElement
    expect(memoArea).not.toBeNull()
    fireEvent.change(memoArea, {
      target: { value: 'これは説教メモです。ここに今週の説教のメモが入ります。'.repeat(20) },
    })

    expect(view.getAllByText(/103%/).length).toBeGreaterThan(0)

    // 4P の自動調整をクリックしても無限ループせず即座に案内トーストを表示する
    const autoFitBtns = view.getAllByRole('button', { name: '自動調整' })
    fireEvent.click(autoFitBtns[autoFitBtns.length - 1])

    expect(
      view.getByText(
        /4面: 行間・間隔の最小値でも収まりきりませんでした（103%）。文字サイズや文章量を調整してください。/,
      ),
    ).toBeTruthy()
  })

  it('4Pが94%状態（675px/718px）のとき already-optimal にせず98〜100%へ拡張し、定例集会内部書式と文字サイズを保護する', () => {
    const customDefaults: CustomDefaultsStore = {
      version: 1,
      pages: {
        page4: {
          fontSizePt: 10.6,
          lineHeight: 1.32,
          paragraphSpacingPt: 2.0,
          sectionSpacingPt: 5.0,
        },
      },
      blocks: {
        'page4.regularMeetings': {
          fontSizePt: 8.6,
          lineHeight: 1.28,
          paragraphSpacingPt: 1.5,
          sectionSpacingPt: 5.0,
        },
      },
    }

    const current = {
      ...DEFAULT_DENSITY_BY_PAGE.page4,
      fontSizePt: 10.6,
      lineHeight: 1.32,
      paragraphSpacingPt: 2.0,
      sectionSpacingPt: 5.0,
      blockOverrides: {
        ...DEFAULT_DENSITY_BY_PAGE.page4.blockOverrides,
        regularMeetings: {
          fontSizeOffsetPt: -2.0,
          lineHeightOffset: -0.04,
          paragraphSpacingOffsetPt: -0.5,
          sectionSpacingOffsetPt: 0,
        },
      },
    }

    const env = createMockMeasureEnv(718, (el) => {
      const lh = parseFloat(
        el.style.getPropertyValue('--page-line-height') || '1.32',
      )
      const pGap = parseFloat(
        el.style.getPropertyValue('--page-p-gap') || '2.0',
      )
      const sec = parseFloat(
        el.style.getPropertyValue('--page-sec-gap') || '5.0',
      )
      return Math.round(
        675 + (lh - 1.32) * 180 + (pGap - 2.0) * 10 + (sec - 5.0) * 5,
      )
    })

    const first = computeAutoFit(
      'page4',
      env.pageEl,
      env.boxEl,
      env.flowEl,
      current,
      customDefaults,
    )
    expect(first.status).toBe('fitted')
    expect(first.measurement.occupancy).toBeGreaterThanOrEqual(0.98)
    expect(first.measurement.occupancy).toBeLessThanOrEqual(1.0)
    expect(first.measurement.usedHeight).toBeLessThanOrEqual(716)
    expect(first.measurement.isOverflowing).toBe(false)
    expect(first.measurement.overflowPx).toBe(0)
    expect(first.next.fontSizePt).toBe(10.6)

    const rmEff = getEffectiveBlockLayout(first.next, 'regularMeetings')
    expect(rmEff.lineHeight).toBe(1.28)
    expect(rmEff.paragraphSpacingPt).toBe(1.5)

    const second = computeAutoFit(
      'page4',
      env.pageEl,
      env.boxEl,
      env.flowEl,
      first.next,
      customDefaults,
    )
    expect(second.status).toBe('already-optimal')
  })

  it('4Pで次の拡張ステップが100%を超過する場合、溢れる直前のステップで停止しオーバーフローさせない', () => {
    const current = {
      ...DEFAULT_DENSITY_BY_PAGE.page4,
      fontSizePt: 10.6,
      lineHeight: 1.32,
      paragraphSpacingPt: 2.0,
      sectionSpacingPt: 5.0,
    }

    // 1ステップごとに大きく伸びるモデル（次の1ステップで718pxを超える）
    const env = createMockMeasureEnv(718, (el) => {
      const lh = parseFloat(
        el.style.getPropertyValue('--page-line-height') || '1.32',
      )
      const pGap = parseFloat(
        el.style.getPropertyValue('--page-p-gap') || '2.0',
      )
      const sec = parseFloat(
        el.style.getPropertyValue('--page-sec-gap') || '5.0',
      )
      const delta = (sec - 5.0) * 18 + (pGap - 2.0) * 28 + (lh - 1.32) * 350
      return Math.round(698 + delta)
    })

    const res = computeAutoFit(
      'page4',
      env.pageEl,
      env.boxEl,
      env.flowEl,
      current,
    )
    expect(res.measurement.isOverflowing).toBe(false)
    expect(res.measurement.overflowPx).toBe(0)
    expect(res.measurement.occupancy).toBeLessThanOrEqual(1.0)
    expect(res.measurement.usedHeight).toBeLessThanOrEqual(716)
    expect(res.measurement.occupancy).toBeGreaterThanOrEqual(0.98)
  })

  it('4Pが94〜96%から98%へ到達できない場合（上限到達／次ステップ溢れ）は already-optimal にせず at-max を返す', () => {
    const current = {
      ...DEFAULT_DENSITY_BY_PAGE.page4,
      fontSizePt: 10.6,
      lineHeight: 1.32,
      paragraphSpacingPt: 2.0,
      sectionSpacingPt: 5.0,
    }

    // A) 上限値まで広げても 95% (682px/718px) 止まり
    const maxBoundEnv = createMockMeasureEnv(718, (el) => {
      const lh = parseFloat(
        el.style.getPropertyValue('--page-line-height') || '1.32',
      )
      const pGap = parseFloat(
        el.style.getPropertyValue('--page-p-gap') || '2.0',
      )
      const sec = parseFloat(
        el.style.getPropertyValue('--page-sec-gap') || '5.0',
      )
      return Math.round(
        675 + (lh - 1.32) * 3 + (pGap - 2.0) * 0.25 + (sec - 5.0) * 0.1,
      )
    })
    const maxFirst = computeAutoFit(
      'page4',
      maxBoundEnv.pageEl,
      maxBoundEnv.boxEl,
      maxBoundEnv.flowEl,
      current,
    )
    expect(maxFirst.status).toBe('at-max')
    expect(maxFirst.measurement.occupancy).toBeLessThan(0.98)
    const maxSecond = computeAutoFit(
      'page4',
      maxBoundEnv.pageEl,
      maxBoundEnv.boxEl,
      maxBoundEnv.flowEl,
      maxFirst.next,
    )
    expect(maxSecond.status).toBe('at-max')

    // B) 94% (675px) のまま、どの1ステップを進めても溢れる（730px）
    const overflowStepEnv = createMockMeasureEnv(718, (el) => {
      const lh = parseFloat(
        el.style.getPropertyValue('--page-line-height') || '1.32',
      )
      const pGap = parseFloat(
        el.style.getPropertyValue('--page-p-gap') || '2.0',
      )
      const sec = parseFloat(
        el.style.getPropertyValue('--page-sec-gap') || '5.0',
      )
      return lh > 1.32 || pGap > 2.0 || sec > 5.0 ? 730 : 675
    })
    const stepFirst = computeAutoFit(
      'page4',
      overflowStepEnv.pageEl,
      overflowStepEnv.boxEl,
      overflowStepEnv.flowEl,
      current,
    )
    expect(stepFirst.status).toBe('at-max')
    expect(stepFirst.measurement.usedHeight).toBe(675)
    expect(stepFirst.measurement.isOverflowing).toBe(false)
    const stepSecond = computeAutoFit(
      'page4',
      overflowStepEnv.pageEl,
      overflowStepEnv.boxEl,
      overflowStepEnv.flowEl,
      stepFirst.next,
    )
    expect(stepSecond.status).toBe('at-max')
  })

  it('1〜3面の自動調整目標占有率は変更されていない', () => {
    for (const pk of ['page1', 'page2', 'page3'] as const) {
      expect(AUTO_FIT_TARGETS[pk].minOptimalOccupancy).toBe(0.88)
      expect(AUTO_FIT_TARGETS[pk].maxTargetOccupancy).toBe(0.95)
    }
    expect(AUTO_FIT_TARGETS.page4).toEqual({
      minOptimalOccupancy: 0.98,
      expandTriggerOccupancy: 0.99,
      expandTargetOccupancy: 1.0,
      maxTargetOccupancy: 1.0,
    })
  })
})
