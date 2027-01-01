import { useState } from 'react'
import { cleanup, fireEvent, render, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { Page1Editor } from '../components/editor/Page1Editor'
import { Page4Editor } from '../components/editor/Page4Editor'
import { Page1Preview } from '../components/preview/Page1Preview'
import { PrintSheets } from '../components/preview/PrintSheets'
import { createFactorySamplePreset } from '../data/samplePreset'
import type { BulletinDocument } from '../types/bulletin'
import { clearOrderContentFitCache } from '../utils/orderContentAutoFit'
import {
  classifyOrderRole,
  clearOrderRoleFitCache,
  computeOrderRoleAutoFit,
  computeOrderRoleAutoFitByEm,
  ORDER_ROLE_COL_WIDTH_EM,
  ORDER_ROLE_LONG_FONT_SCALE,
} from '../utils/orderRoleAutoFit'
import {
  formatWorshipNumerals,
  normalizePageNotation,
} from '../utils/textSanitize'
import { getEffectiveOrderItems } from '../utils/worshipOrder'

function getRoleColDiv(container: HTMLElement, rowKey: string): HTMLElement {
  const el = container.querySelector(
    `[data-order-role-col="${rowKey}"]`,
  ) as HTMLElement | null
  if (!el) throw new Error(`Role column not found for rowKey=${rowKey}`)
  return el
}

function getRoleBoxSpan(container: HTMLElement, rowKey: string): HTMLElement {
  const el = container.querySelector(
    `[data-order-role-box="${rowKey}"]`,
  ) as HTMLElement | null
  if (!el) throw new Error(`Role box not found for rowKey=${rowKey}`)
  return el
}

function getRoleTextSpan(container: HTMLElement, rowKey: string): HTMLElement {
  const el = container.querySelector(
    `[data-order-role-text="${rowKey}"]`,
  ) as HTMLElement | null
  if (!el) throw new Error(`Role text not found for rowKey=${rowKey}`)
  return el
}

describe('1面 礼拝式順「担当」列の固定幅・自動幅補正とページ表記(p.)統一', () => {
  afterEach(() => {
    cleanup()
    clearOrderRoleFitCache()
    clearOrderContentFitCache()
  })

  it('担当文字列の種別判定と em ベースの縮小計算（4字は等倍+scaleX、5字以上は85%+scaleX）を行う', () => {
    expect(classifyOrderRole('').kind).toBe('empty')
    expect(classifyOrderRole('   ').kind).toBe('empty')
    expect(classifyOrderRole('〃').kind).toBe('repeat')
    expect(classifyOrderRole('牧').kind).toBe('single')
    expect(classifyOrderRole('一　同')).toEqual({
      kind: 'justified',
      text: '一同',
      compactCharCount: 2,
      fontSizeScale: 1,
    })
    expect(classifyOrderRole('牧　師').kind).toBe('justified')
    expect(classifyOrderRole('当　番').kind).toBe('justified')
    expect(classifyOrderRole('奏楽者').kind).toBe('justified')
    expect(classifyOrderRole('司式者').kind).toBe('justified')
    expect(classifyOrderRole('聖歌隊').kind).toBe('justified')

    expect(classifyOrderRole('教会学校')).toEqual({
      kind: 'fit',
      text: '教会学校',
      compactCharCount: 4,
      fontSizeScale: 1,
    })
    expect(classifyOrderRole('鳥取太郎')).toEqual({
      kind: 'fit',
      text: '鳥取太郎',
      compactCharCount: 4,
      fontSizeScale: 1,
    })
    expect(classifyOrderRole('長谷川花子')).toEqual({
      kind: 'fit',
      text: '長谷川花子',
      compactCharCount: 5,
      fontSizeScale: ORDER_ROLE_LONG_FONT_SCALE,
    })
    expect(classifyOrderRole('鳥取太郎兄')).toEqual({
      kind: 'fit',
      text: '鳥取太郎兄',
      compactCharCount: 5,
      fontSizeScale: ORDER_ROLE_LONG_FONT_SCALE,
    })
    expect(classifyOrderRole('長谷川花子姉')).toEqual({
      kind: 'fit',
      text: '長谷川花子姉',
      compactCharCount: 6,
      fontSizeScale: ORDER_ROLE_LONG_FONT_SCALE,
    })

    // 4字: 3.5 / 4 = 0.8750, fontSizeScale = 1
    const fit4 = computeOrderRoleAutoFitByEm('教会学校', 1)
    expect(fit4.fontSizeScale).toBe(1)
    expect(fit4.scaleX).toBe(0.875)
    expect(fit4.isAutoFitted).toBe(true)

    // 5字: 3.5 / (5 * 0.85) ≈ 0.8235
    const fit5 = computeOrderRoleAutoFitByEm(
      '長谷川花子',
      ORDER_ROLE_LONG_FONT_SCALE,
    )
    expect(fit5.fontSizeScale).toBe(0.85)
    expect(fit5.scaleX).toBeCloseTo(3.5 / (5 * 0.85), 3)
    expect(fit5.isAutoFitted).toBe(true)

    // 6字: 3.5 / (6 * 0.85) ≈ 0.6862
    const fit6 = computeOrderRoleAutoFitByEm(
      '長谷川花子姉',
      ORDER_ROLE_LONG_FONT_SCALE,
    )
    expect(fit6.fontSizeScale).toBe(0.85)
    expect(fit6.scaleX).toBeLessThan(0.7)
    expect(fit6.isAutoFitted).toBe(true)

    // 実測幅ベースの計算
    const domMeasured = computeOrderRoleAutoFit(70, 52.5, 1)
    expect(domMeasured.scaleX).toBe(0.75)
  })

  it('Page1Preview と PrintSheets で空欄・〃・1〜3字・4字・5〜6字・長文聖書行がすべて基準3.5em内に収まり画面と印刷が一致する', () => {
    const doc = createFactorySamplePreset()
    doc.page1.scripture = 'ルカによる福音書2：8〜15'
    doc.page1.scriptureTestament = '新約'
    doc.page1.scripturePage = '103'
    doc.page1.scriptureLeader = '教会学校'

    const items = getEffectiveOrderItems(doc.page1).slice()
    items.splice(items.length - 2, 0, {
      id: 'custom-testimony',
      stand: false,
      label: '証　し',
      content: '信仰の歩み',
      leader: '長谷川花子',
    })
    items.splice(items.length - 2, 0, {
      id: 'custom-testimony-2',
      stand: false,
      label: '感　想',
      content: '主の恵み',
      leader: '鳥取太郎兄',
    })
    items.splice(items.length - 2, 0, {
      id: 'custom-single',
      stand: false,
      label: '黙　想',
      content: '',
      leader: '牧',
    })
    doc.page1.orderItems = items

    const preview = render(<Page1Preview doc={doc} />)
    const printView = render(<PrintSheets doc={doc} />)
    const printPage1 = printView.container.querySelector(
      '[data-page="page1"]',
    ) as HTMLElement

    // 1. 全行の担当列が w-[3.5em]・items-center で固定されている
    for (const key of [
      'offering',
      'lords-prayer',
      'custom-single',
      'open-hymn',
      'prelude',
      'scripture',
      'custom-testimony',
      'custom-testimony-2',
    ]) {
      const col = getRoleColDiv(preview.container, key)
      expect(col.classList.contains(`w-[${ORDER_ROLE_COL_WIDTH_EM}em]`)).toBe(
        true,
      )
      expect(col.classList.contains('shrink-0')).toBe(true)
      expect(col.classList.contains('items-center')).toBe(true)
    }

    // 2. 空欄 (献金) & 〃 (主の祈り) & 1字 (黙想)
    const offeringSpan = getRoleTextSpan(preview.container, 'offering')
    expect(offeringSpan.getAttribute('data-order-role-mode')).toBe('empty')
    expect(offeringSpan.textContent).toBe('')

    const repeatSpan = getRoleTextSpan(preview.container, 'lords-prayer')
    expect(repeatSpan.getAttribute('data-order-role-mode')).toBe('repeat')
    expect(repeatSpan.className).toContain('text-center')
    expect(repeatSpan.textContent).toBe('〃')

    const singleCol = getRoleColDiv(preview.container, 'custom-single')
    expect(
      singleCol.querySelector('[data-order-role-mode="single"]'),
    ).not.toBeNull()

    // 3. 2〜3字 (一同・牧師・当番・奏楽者・司式者・聖歌隊) は既存の均等割付を維持
    const preludeCol = getRoleColDiv(preview.container, 'prelude')
    expect(
      preludeCol.querySelector('[data-order-role-mode="justified"]'),
    ).not.toBeNull()
    expect(preludeCol.querySelector('.justify-between')).not.toBeNull()

    // 4. 4字 (教会学校): フォントサイズは基本のまま、scaleX のみ縮小、右端基準、改行なし
    const p4Box = getRoleBoxSpan(preview.container, 'scripture')
    const p4Span = getRoleTextSpan(preview.container, 'scripture')
    const pr4Span = getRoleTextSpan(printPage1, 'scripture')
    expect(p4Box.getAttribute('data-order-role-mode')).toBe('fit-4')
    expect(p4Span.className).toContain('whitespace-nowrap')
    expect(p4Span.style.fontSize).toBe('')
    expect(p4Span.style.transformOrigin).toBe('right center')
    expect(p4Span.style.transform).toBe('scaleX(0.8750)')
    expect(pr4Span.style.transform).toBe(p4Span.style.transform)
    expect(pr4Span.style.fontSize).toBe(p4Span.style.fontSize)

    // 5. 5字以上 (長谷川花子 / 鳥取太郎兄): 0.85em 縮小 + 残余超過分に scaleX、画面・印刷一致
    for (const longKey of ['custom-testimony', 'custom-testimony-2']) {
      const pBox = getRoleBoxSpan(preview.container, longKey)
      const pSpan = getRoleTextSpan(preview.container, longKey)
      const prSpan = getRoleTextSpan(printPage1, longKey)
      expect(pBox.getAttribute('data-order-role-mode')).toBe('fit-5plus')
      expect(pBox.className).toContain('items-center')
      expect(pSpan.className).toContain('whitespace-nowrap')
      expect(pSpan.style.fontSize).toBe('0.85em')
      expect(pSpan.style.transformOrigin).toBe('right center')
      expect(pSpan.style.transform).toMatch(/^scaleX\(0\.\d+\)$/)
      expect(prSpan.style.fontSize).toBe(pSpan.style.fontSize)
      expect(prSpan.style.transform).toBe(pSpan.style.transform)
    }

    // 6. 長文聖書行の右余白 pr-[1em] も維持され、担当列と重ならない構造を保つ
    const scriptureContentCol = preview.container.querySelector(
      '[data-order-content-col="scripture"]',
    ) as HTMLElement
    expect(scriptureContentCol.classList.contains('pr-[1em]')).toBe(true)
  })

  it('実DOM計測結果の共有キャッシュ同期と全体文字サイズ変更時の再計算が機能する', () => {
    const doc = createFactorySamplePreset()
    doc.page1.scriptureLeader = '教会学校'

    const preview = render(<Page1Preview doc={doc} />)
    const printView = render(<PrintSheets doc={doc} />)
    const printPage1 = printView.container.querySelector(
      '[data-page="page1"]',
    ) as HTMLElement

    const roleBox = getRoleBoxSpan(preview.container, 'scripture')
    const roleText = getRoleTextSpan(preview.container, 'scripture')

    // 3.5em 相当の許容幅 56px に対し、自然幅 70px が計測されたケース (scaleX = 0.8000)
    Object.defineProperty(roleBox, 'clientWidth', {
      configurable: true,
      value: 56,
    })
    roleBox.getBoundingClientRect = () =>
      ({ width: 56 } as DOMRect)
    roleText.getBoundingClientRect = () =>
      ({ width: 70 } as DOMRect)

    // フォントサイズ変更（自動調整・ページ調整・微調整相当）で useLayoutEffect を再実行させる
    const resizedDoc: BulletinDocument = {
      ...doc,
      density: {
        ...doc.density,
        page1: {
          ...doc.density.page1,
          fontSizePt: 10.2,
          blockOverrides: {
            ...doc.density.page1.blockOverrides,
            orderOfWorship: {
              ...doc.density.page1.blockOverrides?.orderOfWorship,
              fontSizeOffsetPt: -0.5,
            },
          },
        },
      },
    }

    preview.rerender(<Page1Preview doc={resizedDoc} />)
    printView.rerender(<PrintSheets doc={resizedDoc} />)

    const updatedPreviewSpan = getRoleTextSpan(preview.container, 'scripture')
    const updatedPrintSpan = getRoleTextSpan(printPage1, 'scripture')
    expect(updatedPreviewSpan.style.transform).toBe('scaleX(0.8000)')
    expect(updatedPrintSpan.style.transform).toBe('scaleX(0.8000)')
  })

  it('数字表記を整える で各種 P./p./PP. バリエーションを半角小文字 p./pp. に統一し、誤変換を防ぎ、Undo で元に戻せる', () => {
    // 1. 仕様書の変換例
    expect(formatWorshipNumerals('ルカによる福音書2:8〜15（新約 P.103）')).toBe(
      'ルカによる福音書２：８〜１５（新約 p.103）',
    )
    expect(formatWorshipNumerals('新約 Ｐ.103')).toBe('新約 p.103')
    expect(formatWorshipNumerals('新約 Ｐ．103')).toBe('新約 p.103')
    expect(formatWorshipNumerals('新約 ｐ．103')).toBe('新約 p.103')
    expect(formatWorshipNumerals('新約 p．103')).toBe('新約 p.103')
    expect(formatWorshipNumerals('新約 P. 103')).toBe('新約 p.103')
    expect(formatWorshipNumerals('新約 p. 103')).toBe('新約 p.103')
    expect(formatWorshipNumerals('（讃美歌後部 Ｐ．106）')).toBe(
      '（讃美歌後部 p.106）',
    )
    expect(formatWorshipNumerals('（讃美歌後部 p. 106）')).toBe(
      '（讃美歌後部 p.106）',
    )
    expect(formatWorshipNumerals('PP.103')).toBe('pp.103')
    expect(formatWorshipNumerals('pp. 103-105')).toBe('pp.103-105')
    expect(formatWorshipNumerals('ＰＰ．１０３')).toBe('pp.103')
    expect(formatWorshipNumerals('PP.10-12')).toBe('pp.10-12')

    // 2. 純粋ページ表記関数
    expect(normalizePageNotation('新約 Ｐ．１０３・PP. 10-12')).toBe(
      '新約 p.103・pp.10-12',
    )

    // 3. 誤変換防止（讃美歌記号・URL・英単語・英略語）
    expect(formatWorshipNumerals('讃93-5-A')).toBe('讃９３-５-Ａ')
    expect(formatWorshipNumerals('https://example.com/P.103')).toBe(
      'https://example.com/P.103',
    )
    expect(formatWorshipNumerals('P.S.')).toBe('Ｐ.Ｓ.')
    expect(formatWorshipNumerals('app.123')).toBe('ａｐｐ.１２３')

    // 4. Page1Editor / Page4Editor の onBeforeBulkChange 呼び出し
    const onBeforeP1 = vi.fn()
    const doc = createFactorySamplePreset()
    doc.page1.scripture = 'ルカによる福音書2:8〜15（新約 P.103）'
    function P1Harness() {
      const [state, setState] = useState(doc)
      return (
        <Page1Editor
          doc={state}
          onUpdateDoc={setState}
          onChangeDensity={() => {}}
          onBeforeBulkChange={onBeforeP1}
        />
      )
    }
    const p1Ed = render(<P1Harness />)
    fireEvent.click(p1Ed.getByRole('button', { name: '数字表記を整える' }))
    expect(onBeforeP1).toHaveBeenCalledTimes(1)

    cleanup()
    const onBeforeP4 = vi.fn()
    function P4Harness() {
      const [state, setState] = useState(doc)
      return (
        <Page4Editor
          doc={state}
          onUpdateDoc={setState}
          onChangeDensity={() => {}}
          onBeforeBulkChange={onBeforeP4}
        />
      )
    }
    const p4Ed = render(<P4Harness />)
    fireEvent.click(p4Ed.getByRole('button', { name: '数字表記を整える' }))
    expect(onBeforeP4).toHaveBeenCalledTimes(1)

    // 5. App 全体の「元に戻す」との連動
    cleanup()
    const appView = render(<App />)
    fireEvent.click(appView.getByRole('button', { name: /聖書/ }))
    const scriptureInput = appView.getByLabelText('聖書の内容') as HTMLInputElement
    const originalVal = 'ルカによる福音書2:8〜15（新約 P.103）'
    fireEvent.change(scriptureInput, { target: { value: originalVal } })
    expect(scriptureInput.value).toBe(originalVal)

    fireEvent.click(
      within(appView.container).getAllByRole('button', {
        name: '数字表記を整える',
      })[0],
    )
    expect(scriptureInput.value).toBe(
      'ルカによる福音書２：８〜１５（新約 p.103）',
    )

    const undoBtn = appView.getByRole('button', { name: '元に戻す' })
    fireEvent.click(undoBtn)
    expect((appView.getByLabelText('聖書の内容') as HTMLInputElement).value).toBe(
      originalVal,
    )
  })

  it('長い聖書行（ルカによる福音書２：２２〜３８）と手動 scriptureStyle・リーダー線切替でも全行が固定グリッドと右担当列3.5em・クリップ余白を維持する', () => {
    const cases: Array<{
      name: string
      leaderLineStyle: 'none' | 'dotted' | 'solid'
      scriptureStyle: {
        scaleX: number
        letterSpacingEm: number
        fontSizeOffsetPt: number
      }
    }> = [
      {
        name: 'auto-none',
        leaderLineStyle: 'none',
        scriptureStyle: { scaleX: 100, letterSpacingEm: 0, fontSizeOffsetPt: 0 },
      },
      {
        name: 'manual-shrink-dotted',
        leaderLineStyle: 'dotted',
        scriptureStyle: {
          scaleX: 85,
          letterSpacingEm: -0.04,
          fontSizeOffsetPt: 0,
        },
      },
      {
        name: 'manual-extreme-solid',
        leaderLineStyle: 'solid',
        scriptureStyle: {
          scaleX: 105,
          letterSpacingEm: 0.05,
          fontSizeOffsetPt: 0,
        },
      },
    ]

    for (const tc of cases) {
      cleanup()
      clearOrderRoleFitCache()
      clearOrderContentFitCache()

      const doc = createFactorySamplePreset()
      doc.page1.scripture = 'ルカによる福音書2：22〜38'
      doc.page1.scriptureTestament = '新約'
      doc.page1.scripturePage = '103'
      doc.page1.scriptureLeader = '司式者'
      doc.page1.leaderLineStyle = tc.leaderLineStyle
      doc.page1.scriptureStyle = tc.scriptureStyle

      const preview = render(<Page1Preview doc={doc} />)
      const printView = render(<PrintSheets doc={doc} />)
      const printPage1 = printView.container.querySelector(
        '[data-page="page1"]',
      ) as HTMLElement

      for (const root of [preview.container, printPage1]) {
        // 1. 主要行すべてが固定グリッド .bulletin-order-row を持ち、内容なし行のみ --no-content を付与
        for (const key of ['prelude', 'call', 'scripture', 'pastoral-prayer']) {
          const rowEl = root.querySelector(
            `[data-order-row="${key}"]`,
          ) as HTMLElement | null
          expect(rowEl, `${tc.name} missing row ${key}`).not.toBeNull()
          expect(rowEl!.classList.contains('bulletin-order-row')).toBe(true)
        }
        const preludeRow = root.querySelector(
          '[data-order-row="prelude"]',
        ) as HTMLElement
        const pastoralRow = root.querySelector(
          '[data-order-row="pastoral-prayer"]',
        ) as HTMLElement
        const callRow = root.querySelector(
          '[data-order-row="call"]',
        ) as HTMLElement
        const scriptureRow = root.querySelector(
          '[data-order-row="scripture"]',
        ) as HTMLElement
        expect(
          preludeRow.classList.contains('bulletin-order-row--no-content'),
        ).toBe(true)
        expect(
          pastoralRow.classList.contains('bulletin-order-row--no-content'),
        ).toBe(true)
        expect(
          callRow.classList.contains('bulletin-order-row--no-content'),
        ).toBe(false)
        expect(
          scriptureRow.classList.contains('bulletin-order-row--no-content'),
        ).toBe(false)

        // 2. 全担当列が固定幅クラス .bulletin-order-role-col / w-[3.5em] / shrink-0 を保持
        const roleCols = root.querySelectorAll('[data-order-role-col]')
        expect(roleCols.length).toBeGreaterThan(5)
        for (const roleCol of roleCols) {
          expect(roleCol.classList.contains('bulletin-order-role-col')).toBe(
            true,
          )
          expect(roleCol.classList.contains('w-[3.5em]')).toBe(true)
          expect(roleCol.classList.contains('shrink-0')).toBe(true)
        }

        // 3. 全内容列が pr-[1em] と内部 .bulletin-order-content-clip を保持
        const contentCols = root.querySelectorAll('[data-order-content-col]')
        expect(contentCols.length).toBeGreaterThan(5)
        for (const col of contentCols) {
          expect(col.classList.contains('pr-[1em]')).toBe(true)
          expect(
            col.querySelector('.bulletin-order-content-clip'),
          ).not.toBeNull()
        }

        // 4. 2文字（牧師・一同・当番）と3文字（奏楽者・司式者）の JustifiedLabel 維持
        for (const key of [
          'prelude',
          'call',
          'open-hymn',
          'scripture',
          'pastoral-prayer',
          'thanksgiving-prayer',
        ]) {
          const roleCol = getRoleColDiv(root, key)
          const justified = roleCol.querySelector(
            '.justify-between',
          ) as HTMLElement | null
          expect(justified, `${tc.name} ${key} JustifiedLabel`).not.toBeNull()
          expect(justified!.classList.contains('w-[3.5em]')).toBe(true)
        }
      }
    }
  })
})
