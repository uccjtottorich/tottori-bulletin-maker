import { cleanup, render, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { Page1Editor } from '../components/editor/Page1Editor'
import { Page1Preview } from '../components/preview/Page1Preview'
import { PrintSheets } from '../components/preview/PrintSheets'
import { createFactorySamplePreset } from '../data/samplePreset'
import { carryOverToNextWeek } from '../utils/carryOver'
import {
  clearOrderContentFitCache,
  computeOrderContentAutoFit,
  computeOrderContentAutoFitByEm,
  getOrderContentEffectiveWidthEm,
  NO_AUTO_FIT_RESULT,
  ORDER_CONTENT_AUTO_FIT_LIMITS,
  ORDER_CONTENT_RIGHT_GAP_EM,
} from '../utils/orderContentAutoFit'
import { parseBulletinJson, serializeBulletinJson } from '../utils/storage'

function getContentTextSpan(
  container: HTMLElement,
  rowKey: string,
): HTMLElement {
  const el = container.querySelector(
    `[data-order-content-text="${rowKey}"]`,
  ) as HTMLElement | null
  if (!el) {
    throw new Error(`Content text element not found for rowKey=${rowKey}`)
  }
  return el
}

function getContentColDiv(
  container: HTMLElement,
  rowKey: string,
): HTMLElement {
  const el = container.querySelector(
    `[data-order-content-col="${rowKey}"]`,
  ) as HTMLElement | null
  if (!el) {
    throw new Error(`Content column element not found for rowKey=${rowKey}`)
  }
  return el
}

describe('1面 礼拝式順「内容」列の自動1行フィットと担当列1em余白', () => {
  afterEach(() => {
    cleanup()
    clearOrderContentFitCache()
  })

  it('短いテキストは変更せず、中程度超過は字間(-0.08emまで)で収め、大幅超過はscaleX(0.78まで)で1行フィットする', () => {
    // 1. 有効幅内に収まる短いテキストには一切変更を加えない
    const shortRes = computeOrderContentAutoFit('讃８３(１)「聖なるかな」', 200, () => 140)
    expect(shortRes).toEqual(NO_AUTO_FIT_RESULT)

    // 2. 1emの右余白が有効幅計算に差し引かれていること
    expect(ORDER_CONTENT_RIGHT_GAP_EM).toBe(1.0)
    const effectiveEmNoLeader = getOrderContentEffectiveWidthEm(11, {
      hasTrailingLeader: false,
    })
    const effectiveEmWithLeader = getOrderContentEffectiveWidthEm(11, {
      hasTrailingLeader: true,
    })
    expect(effectiveEmNoLeader).toBeGreaterThan(15)
    expect(effectiveEmNoLeader).toBeLessThan(20)
    expect(effectiveEmWithLeader).toBeLessThan(effectiveEmNoLeader)

    // 3. 段階1: letter-spacing を -0.01em ずつ詰めて収まる場合は scaleX=1 のまま
    const moderateRes = computeOrderContentAutoFit(
      '讃美歌テスト曲名',
      200,
      (ls) => 206 + ls * 150, // ls=0 -> 206, ls=-0.04 -> 200
    )
    expect(moderateRes.isAutoFitted).toBe(true)
    expect(moderateRes.letterSpacingEm).toBe(-0.04)
    expect(moderateRes.scaleX).toBe(1)

    // 4. 段階2: -0.08em まで詰めても収まらない場合、最小 0.78 まで scaleX を適用
    const longScriptureRes = computeOrderContentAutoFitByEm(
      'ルカによる福音書２：８〜１５（新約 p.103）',
      effectiveEmNoLeader,
    )
    expect(longScriptureRes.isAutoFitted).toBe(true)
    expect(longScriptureRes.letterSpacingEm).toBe(
      ORDER_CONTENT_AUTO_FIT_LIMITS.maxTightenLetterSpacingEm,
    )
    expect(longScriptureRes.scaleX).toBeGreaterThanOrEqual(
      ORDER_CONTENT_AUTO_FIT_LIMITS.minScaleX,
    )
    expect(longScriptureRes.scaleX).toBeLessThan(1)

    // 5. 極端に長いテキストは -0.08em と 0.78 にクランプされる
    const extremeRes = computeOrderContentAutoFit(
      '非常に長い賛美歌の題名と追加の説明テキストが続く場合のテスト文字列',
      200,
      (ls) => 350 + ls * 100,
    )
    expect(extremeRes.isAutoFitted).toBe(true)
    expect(extremeRes.letterSpacingEm).toBe(-0.08)
    expect(extremeRes.scaleX).toBe(0.78)
  })

  it('Page1Preview と PrintSheets で全内容列に pr-[1em] が付与され、長文のみ1行フィットし画面・印刷が一致する', () => {
    const doc = createFactorySamplePreset()
    doc.page1.scripture = 'ルカによる福音書2：8〜15'
    doc.page1.scriptureTestament = '新約'
    doc.page1.scripturePage = '103'
    doc.page1.openingHymn = '讃83(1)「聖なるかな」'
    doc.page1.sermonHymn =
      '讃235「久しく待ちにし主よとく来たりて民を救いたまえ」'

    const previewView = render(<Page1Preview doc={doc} />)
    const printView = render(<PrintSheets doc={doc} />)
    const printPage1 = printView.container.querySelector(
      '[data-page="page1"]',
    ) as HTMLElement

    // すべての内容列コンテナに pr-[1em] が適用されている
    const contentCols = previewView.container.querySelectorAll(
      '[data-order-content-col]',
    )
    expect(contentCols.length).toBeGreaterThan(5)
    for (const col of contentCols) {
      expect(col.classList.contains('pr-[1em]')).toBe(true)
    }

    const printCols = printPage1.querySelectorAll('[data-order-content-col]')
    expect(printCols.length).toBe(contentCols.length)
    for (const col of printCols) {
      expect(col.classList.contains('pr-[1em]')).toBe(true)
    }

    // 短いテキスト（開会讃美歌・招詞）には自動フィットの letterSpacing / transform が付かない
    for (const shortKey of ['call', 'open-hymn']) {
      const pSpan = getContentTextSpan(previewView.container, shortKey)
      const prSpan = getContentTextSpan(printPage1, shortKey)
      expect(pSpan.style.letterSpacing).toBe('')
      expect(pSpan.style.transform).toBe('')
      expect(pSpan.style.whiteSpace).toBe('')
      expect(prSpan.style.letterSpacing).toBe('')
      expect(prSpan.style.transform).toBe('')
    }

    // 長い聖書・長い讃美歌は自動フィットされ、画面プレビューと PrintSheets で同一スタイルになる
    for (const longKey of ['scripture', 'sermon-hymn']) {
      const pSpan = getContentTextSpan(previewView.container, longKey)
      const prSpan = getContentTextSpan(printPage1, longKey)
      expect(pSpan.style.whiteSpace).toBe('nowrap')
      expect(pSpan.style.letterSpacing).toBe('-0.08em')
      expect(pSpan.style.transform).toMatch(/^scaleX\(0\.\d+\)$/)
      expect(prSpan.style.whiteSpace).toBe(pSpan.style.whiteSpace)
      expect(prSpan.style.letterSpacing).toBe(pSpan.style.letterSpacing)
      expect(prSpan.style.transform).toBe(pSpan.style.transform)
    }

    // リーダー線(dotted)あり時も 1em 余白と一致する動作を維持する
    doc.page1.leaderLineStyle = 'dotted'
    cleanup()
    clearOrderContentFitCache()
    const dottedPreview = render(<Page1Preview doc={doc} />)
    const dottedPrint = render(<PrintSheets doc={doc} />)
    const dottedPrintP1 = dottedPrint.container.querySelector(
      '[data-page="page1"]',
    ) as HTMLElement
    const dottedCol = getContentColDiv(dottedPreview.container, 'scripture')
    expect(dottedCol.classList.contains('pr-[1em]')).toBe(true)
    const dottedPSpan = getContentTextSpan(dottedPreview.container, 'scripture')
    const dottedPrSpan = getContentTextSpan(dottedPrintP1, 'scripture')
    expect(dottedPrSpan.style.letterSpacing).toBe(dottedPSpan.style.letterSpacing)
    expect(dottedPrSpan.style.transform).toBe(dottedPSpan.style.transform)
  })

  it('実DOM幅計測結果が共有キャッシュを通じて非表示の PrintSheets にも正確に同期される', () => {
    const doc = createFactorySamplePreset()
    doc.page1.sermonTitle = '「主を尋ね求める」'

    const previewView = render(<Page1Preview doc={doc} />)
    const printView = render(<PrintSheets doc={doc} />)
    const printPage1 = printView.container.querySelector(
      '[data-page="page1"]',
    ) as HTMLElement

    const previewBox = getContentColDiv(previewView.container, 'sermon')
    const previewSpan = getContentTextSpan(previewView.container, 'sermon')

    // 画面プレビュー側に実測値をモック（有効幅 240px に対し、自然幅 250px、-0.05em で 239px になるケース）
    Object.defineProperty(previewBox, 'clientWidth', {
      configurable: true,
      value: 256, // 256 - ~14.67(1em) ≈ 241.3px available
    })
    Object.defineProperty(previewSpan, 'scrollWidth', {
      configurable: true,
      get: () => {
        const ls = parseFloat(previewSpan.style.letterSpacing || '0')
        return Math.round(252 + ls * 240) // ls=-0.05 => 240 <= 241.3
      },
    })

    // 再レンダーで useLayoutEffect を再実行し実測キャッシュを更新させる
    const docUpdated = {
      ...doc,
      page1: {
        ...doc.page1,
        sermonTitle: '「主を尋ね求める恵みの時」',
      },
    }
    previewView.rerender(<Page1Preview doc={docUpdated} />)
    printView.rerender(<PrintSheets doc={docUpdated} />)

    const updatedPreviewSpan = getContentTextSpan(
      previewView.container,
      'sermon',
    )
    const updatedPrintSpan = getContentTextSpan(printPage1, 'sermon')

    expect(updatedPreviewSpan.style.letterSpacing).toBe('-0.05em')
    expect(updatedPreviewSpan.style.transform).toBe('')
    expect(updatedPrintSpan.style.letterSpacing).toBe(
      updatedPreviewSpan.style.letterSpacing,
    )
    expect(updatedPrintSpan.style.transform).toBe(
      updatedPreviewSpan.style.transform,
    )
  })

  it('左列の項目名・手動 scriptureStyle・既存エディタUI・JSON保存と次週へ繰越に影響を与えない', () => {
    const doc = createFactorySamplePreset()
    doc.page1.scripture = 'ルカによる福音書2：8〜15'
    doc.page1.scriptureTestament = '新約'
    doc.page1.scripturePage = '103'

    // 1. 左列項目名は既存の JustifiedLabel (justify-between) を維持し自動フィット対象外
    const preview = render(<Page1Preview doc={doc} />)
    const preludeLabel = preview.getByText('前').parentElement as HTMLElement
    expect(preludeLabel.className).toContain('justify-between')
    expect(preludeLabel.style.letterSpacing).toBe('')
    expect(preludeLabel.style.transform).toBe('')

    // 2. 手動 scriptureStyle が設定されている場合は手動値を優先し、1em余白は維持
    const manualDoc = createFactorySamplePreset()
    manualDoc.page1.scriptureStyle = {
      scaleX: 85,
      letterSpacingEm: -0.03,
      fontSizeOffsetPt: 0,
    }
    cleanup()
    const manualPreview = render(<Page1Preview doc={manualDoc} />)
    const scriptureCol = getContentColDiv(manualPreview.container, 'scripture')
    expect(scriptureCol.classList.contains('pr-[1em]')).toBe(true)
    const manualSpan = within(scriptureCol).getByText(
      'イザヤ書５５：１〜１１（旧約 p.1152）',
    )
    expect(manualSpan.style.transform).toBe('scaleX(0.8500)')
    expect(manualSpan.style.letterSpacing).toBe('-0.030em')

    // 3. エディタUIに新しいドロップボックスや調整スライダーが追加されていないこと
    cleanup()
    const editor = render(
      <Page1Editor
        doc={doc}
        onUpdateDoc={() => {}}
        onChangeDensity={() => {}}
      />,
    )
    expect(editor.queryByText(/字間・長体/)).toBeNull()
    expect(editor.queryByText(/調整対象/)).toBeNull()

    // 4. JSON保存と次週へ繰越のデータ構造が変わっていないこと
    const serialized = JSON.parse(serializeBulletinJson(doc))
    const parsed = parseBulletinJson(JSON.stringify(serialized))
    expect(parsed.page1.scripture).toBe('ルカによる福音書2：8〜15')
    const carried = carryOverToNextWeek(doc)
    expect(carried.page1.serviceTitle).toBe('降誕前節第２主日礼拝')
  })
})
