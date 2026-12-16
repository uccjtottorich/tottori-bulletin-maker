import { useState } from 'react'
import { act, cleanup, fireEvent, render, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { Page1Editor } from '../components/editor/Page1Editor'
import { Page1Preview } from '../components/preview/Page1Preview'
import { PrintSheets } from '../components/preview/PrintSheets'
import {
  createFactorySamplePreset,
  createSamplePreset,
} from '../data/samplePreset'
import type { BulletinDocument, ChurchHeaderLayout } from '../types/bulletin'
import { carryOverToNextWeek } from '../utils/carryOver'
import {
  DEFAULT_CHURCH_HEADER_LAYOUT,
  loadSavedChurchHeaderLayoutDefault,
  P1_ADJUST_DEFAULTS_STORAGE_KEY,
  saveChurchHeaderLayoutDefault,
} from '../utils/churchHeaderLayout'
import {
  CURRENT_BULLETIN_SCHEMA_VERSION,
  mergeWithPreset,
  parseBulletinJson,
  serializeBulletinJson,
  UnsupportedSchemaVersionError,
} from '../utils/storage'

function HeaderHarness({ initialDoc }: { initialDoc?: BulletinDocument }) {
  const [doc, setDoc] = useState<BulletinDocument>(
    () => initialDoc ?? createFactorySamplePreset(),
  )
  return (
    <div>
      <div data-testid="p1-editor">
        <Page1Editor
          doc={doc}
          onUpdateDoc={setDoc}
          onChangeDensity={(next) =>
            setDoc((prev) => ({
              ...prev,
              density: { ...prev.density, page1: next },
            }))
          }
        />
      </div>
      <div data-testid="p1-preview">
        <Page1Preview doc={doc} onSelectSection={() => {}} />
      </div>
      <div data-testid="print-sheets">
        <PrintSheets doc={doc} />
      </div>
    </div>
  )
}

describe('1面 教会ヘッダー独立制御・イラスト差し替え・繰越・旧JSON互換', () => {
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

  it('教会イラストを拡大・縮小・X/Y軸移動しても独立レイヤーで動作し、週報タイトルや教団・教会名に影響しない', () => {
    const doc = createFactorySamplePreset()
    doc.churchHeader.denomination = '日本基督教団'
    doc.churchHeader.churchName = '架空テスト教会'

    const view = render(<HeaderHarness initialDoc={doc} />)
    const editor = within(view.getByTestId('p1-editor'))
    const preview = within(view.getByTestId('p1-preview'))
    const printEl = view.getByTestId('print-sheets')

    // 初期状態（既定値）では歯車ボタンの微調整引き出しは閉じ、変更インジケーター（紫ドット）も非表示
    const gearBtn = editor.getByTitle(
      '教会ヘッダーの文字サイズ・行間・サイズ・位置を微調整',
    ) as HTMLButtonElement
    expect(gearBtn.getAttribute('aria-expanded')).toBe('false')
    expect(gearBtn.querySelector('[title="標準値から微調整中"]')).toBeNull()

    // 教会ヘッダー設定を開いても基本項目のみ表示され、「サイズ・位置の独立調整」は閉じていること
    fireEvent.click(editor.getByRole('button', { name: /教会ヘッダー設定/ }))
    expect(editor.getByLabelText('会堂ペン画イラストを表示する')).toBeTruthy()
    expect(editor.queryByText('サイズ・位置の独立調整')).toBeNull()
    expect(editor.queryByLabelText('教会イラストのサイズ')).toBeNull()

    // 歯車（⚙ 微調整）ボタンをクリックすると「サイズ・位置の独立調整」が開くこと
    fireEvent.click(gearBtn)
    expect(gearBtn.getAttribute('aria-expanded')).toBe('true')
    expect(editor.getByText('サイズ・位置の独立調整')).toBeTruthy()

    const resetLayoutBtn = editor.getByRole('button', {
      name: '既定値に戻す',
    }) as HTMLButtonElement
    expect(resetLayoutBtn.disabled).toBe(true)

    const layer = preview.getByTestId('church-illustration-layer')
    expect(layer.className).toContain('pointer-events-none')
    expect(layer.className).toContain('absolute')
    expect(layer.className).toContain('top-0')
    expect(layer.className).toContain('left-0')
    expect(layer.className).not.toContain('preview-interactive-block')

    // スペーサーが削除され、右側の教会情報ブロックが全幅・右寄せで描画されること
    expect(
      view.getByTestId('p1-preview').querySelector('.w-\\[35mm\\]'),
    ).toBeNull()
    const infoBlock = preview.getByTestId('church-header-info-block')
    expect(infoBlock.className).toContain('w-full')
    expect(infoBlock.className).toContain('text-right')

    // 既定値（イラスト: 111% / +1.5mm / -0.5mm、週報: 101% / 0.0mm、教団名: 111% / 0.0mm、教会名: 111% / -0.5mm、下部情報: 100% / 1.26）
    const scaleSlider = editor.getByLabelText(
      '教会イラストのサイズ',
    ) as HTMLInputElement
    const xSlider = editor.getByLabelText(
      '教会イラストのX軸位置',
    ) as HTMLInputElement
    const ySlider = editor.getByLabelText(
      '教会イラストのY軸位置',
    ) as HTMLInputElement
    expect(scaleSlider.value).toBe('111')
    expect(xSlider.value).toBe('1.5')
    expect(ySlider.value).toBe('-0.5')
    expect(xSlider.min).toBe('-15')
    expect(xSlider.max).toBe('30')
    expect(
      (editor.getByLabelText('週報タイトルのサイズ') as HTMLInputElement).value,
    ).toBe('101')
    expect(
      (editor.getByLabelText('週報タイトルのX軸位置') as HTMLInputElement).value,
    ).toBe('0')
    expect(
      (editor.getByLabelText('教団名のサイズ') as HTMLInputElement).value,
    ).toBe('111')
    expect(
      (editor.getByLabelText('教団名のX軸位置') as HTMLInputElement).value,
    ).toBe('0')
    expect(
      (editor.getByLabelText('教会名のサイズ') as HTMLInputElement).value,
    ).toBe('111')
    expect(
      (editor.getByLabelText('教会名のX軸位置') as HTMLInputElement).value,
    ).toBe('-0.5')
    expect(
      (
        editor.getByLabelText(
          '下部情報ブロックの文字サイズ',
        ) as HTMLInputElement
      ).value,
    ).toBe('100')
    expect(
      (editor.getByLabelText('下部情報ブロックの行間') as HTMLInputElement)
        .value,
    ).toBe('1.19')

    const previewImg = within(layer).getByAltText('教会イラスト') as HTMLImageElement
    expect(previewImg.style.height).toBe(`${(39 * 111) / 100}mm`)
    expect(previewImg.style.transform).toBe('translate(1.5mm, -0.5mm)')

    fireEvent.change(scaleSlider, {
      target: { value: '125' },
    })
    fireEvent.change(xSlider, {
      target: { value: '4.5' },
    })
    fireEvent.change(ySlider, {
      target: { value: '-3' },
    })

    expect(gearBtn.querySelector('[title="標準値から微調整中"]')).toBeTruthy()
    expect(resetLayoutBtn.disabled).toBe(false)
    expect(previewImg.style.height).toBe(`${(39 * 125) / 100}mm`)
    expect(previewImg.style.transform).toBe('translate(4.5mm, -3mm)')

    // タイトル・教団名・教会名の transform は既定値のまま変わっていないこと
    const titleEl = view
      .getByTestId('p1-preview')
      .querySelector('.bulletin-title-gyosho') as HTMLElement
    expect(titleEl.style.transform).toBe('')
    expect(preview.getByText('日本基督教団').style.transform).toBe('')
    expect(preview.getByText('架空テスト教会').style.transform).toBe(
      'translateX(-0.5mm)',
    )

    // PrintSheets 側の 1面にも反映されていること
    const printPage1 = printEl.querySelector('[data-page="page1"]') as HTMLElement
    const printLayer = within(printPage1).getByTestId('church-illustration-layer')
    expect(printLayer.className).toContain('pointer-events-none')
    expect(printLayer.className).toContain('absolute')
    expect(printLayer.className).toContain('top-0')
    expect(printLayer.className).toContain('left-0')
    expect(printLayer.className).not.toContain('preview-interactive-block')
    const printInfoBlock = within(printPage1).getByTestId(
      'church-header-info-block',
    )
    expect(printInfoBlock.className).toContain('w-full')
    expect(printInfoBlock.className).toContain('text-right')

    const printImg = within(printPage1).getByAltText(
      '教会イラスト',
    ) as HTMLImageElement
    expect(printImg.style.height).toBe(`${(39 * 125) / 100}mm`)
    expect(printImg.style.transform).toBe('translate(4.5mm, -3mm)')

    // 「既定値に戻す」で新既定値（111% / +1.5mm / -0.5mm）に戻り、歯車上の紫ドットも消えること
    fireEvent.click(resetLayoutBtn)
    expect(previewImg.style.height).toBe(`${(39 * 111) / 100}mm`)
    expect(previewImg.style.transform).toBe('translate(1.5mm, -0.5mm)')
    expect(printImg.style.height).toBe(`${(39 * 111) / 100}mm`)
    expect(printImg.style.transform).toBe('translate(1.5mm, -0.5mm)')
    expect(gearBtn.querySelector('[title="標準値から微調整中"]')).toBeNull()
    expect(resetLayoutBtn.disabled).toBe(true)

    // 歯車ボタンを再度クリックすると「サイズ・位置の独立調整」が閉じること
    fireEvent.click(gearBtn)
    expect(gearBtn.getAttribute('aria-expanded')).toBe('false')
    expect(editor.queryByText('サイズ・位置の独立調整')).toBeNull()
  })

  it('イラスト画像のアップロード差し替えと「初期イラストに戻す」が機能する', async () => {
    const view = render(<HeaderHarness />)
    const editor = within(view.getByTestId('p1-editor'))
    const preview = within(view.getByTestId('p1-preview'))
    const printEl = view.getByTestId('print-sheets')

    fireEvent.click(editor.getByRole('button', { name: /教会ヘッダー設定/ }))

    const initialImg = preview.getByAltText('教会イラスト') as HTMLImageElement
    const initialSrc = initialImg.getAttribute('src')
    const resetBtn = editor.getByRole('button', { name: '初期イラストに戻す' })
    expect((resetBtn as HTMLButtonElement).disabled).toBe(true)

    const svgText = '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><circle cx="20" cy="20" r="18"/></svg>'
    const svgFile = new File([svgText], 'custom-church.svg', {
      type: 'image/svg+xml',
    })
    const fileInput = editor.getByLabelText(
      'イラスト画像ファイルを選択',
    ) as HTMLInputElement

    fireEvent.change(fileInput, { target: { files: [svgFile] } })

    await waitFor(() => {
      const updatedSrc = (
        preview.getByAltText('教会イラスト') as HTMLImageElement
      ).getAttribute('src')
      expect(updatedSrc).toMatch(/^data:image\/svg\+xml/)
    })

    const printPage1 = printEl.querySelector('[data-page="page1"]') as HTMLElement
    expect(
      (within(printPage1).getByAltText('教会イラスト') as HTMLImageElement).getAttribute(
        'src',
      ),
    ).toMatch(/^data:image\/svg\+xml/)

    expect((resetBtn as HTMLButtonElement).disabled).toBe(false)
    fireEvent.click(resetBtn)

    await waitFor(() => {
      expect(
        (preview.getByAltText('教会イラスト') as HTMLImageElement).getAttribute(
          'src',
        ),
      ).toBe(initialSrc)
    })
    expect((resetBtn as HTMLButtonElement).disabled).toBe(true)
  })

  it('「週報」・教団名・教会名・下部情報ブロックのサイズと位置を独立して調整でき、既存フォントクラスを維持する', () => {
    const doc = createFactorySamplePreset()
    doc.churchHeader.denomination = '日本基督教団'
    doc.churchHeader.churchName = '架空テスト教会'

    const view = render(<HeaderHarness initialDoc={doc} />)
    const editor = within(view.getByTestId('p1-editor'))
    const preview = within(view.getByTestId('p1-preview'))

    fireEvent.click(editor.getByRole('button', { name: /教会ヘッダー設定/ }))
    fireEvent.click(
      editor.getByTitle(
        '教会ヘッダーの文字サイズ・行間・サイズ・位置を微調整',
      ),
    )

    fireEvent.change(editor.getByLabelText('週報タイトルのサイズ'), {
      target: { value: '115' },
    })
    fireEvent.change(editor.getByLabelText('週報タイトルのX軸位置'), {
      target: { value: '-2.5' },
    })
    fireEvent.change(editor.getByLabelText('教団名のサイズ'), {
      target: { value: '90' },
    })
    fireEvent.change(editor.getByLabelText('教団名のX軸位置'), {
      target: { value: '1.5' },
    })
    fireEvent.change(editor.getByLabelText('教会名のサイズ'), {
      target: { value: '120' },
    })
    fireEvent.change(editor.getByLabelText('教会名のX軸位置'), {
      target: { value: '2' },
    })
    fireEvent.change(editor.getByLabelText('下部情報ブロックの文字サイズ'), {
      target: { value: '88' },
    })
    fireEvent.change(editor.getByLabelText('下部情報ブロックの行間'), {
      target: { value: '1.4' },
    })

    const titleEl = view
      .getByTestId('p1-preview')
      .querySelector('.bulletin-title-gyosho') as HTMLElement
    expect(titleEl.className).toContain('bulletin-title-gyosho')
    expect(titleEl.style.fontSize).toContain('3.0475em')
    expect(titleEl.style.transform).toBe('translateX(-2.5mm)')

    const denomEl = preview.getByText('日本基督教団')
    expect(denomEl.className).toContain('bulletin-bold')
    expect(denomEl.style.fontSize).toContain('0.828em')
    expect(denomEl.style.transform).toBe('translateX(1.5mm)')

    const churchEl = preview.getByText('架空テスト教会')
    expect(churchEl.className).toContain('bulletin-bold')
    expect(churchEl.style.fontSize).toContain('1.74em')
    expect(churchEl.style.transform).toBe('translateX(2mm)')

    const pastorLine = preview.getByText(/牧師 〇〇/)
    const infoLinesWrapper = pastorLine.parentElement as HTMLElement
    const infoOuter = infoLinesWrapper.parentElement as HTMLElement
    expect(infoLinesWrapper.style.fontSize).toBe('88%')
    expect(infoOuter.style.lineHeight).toBe('1.4')
  })

  it('次週へ繰越（carryOverToNextWeek）でカスタムイラストとヘッダー独立配置設定がそのまま昇格・継承される', () => {
    const doc = createFactorySamplePreset()
    doc.churchHeader.customIllustrationDataUrl = 'data:image/png;base64,AAAA'
    doc.churchHeader.layout = {
      illustration: { scale: 118, offsetX: -3.5, offsetY: 2.5 },
      bulletinTitle: { scale: 108, offsetX: 1.5 },
      denomination: { scale: 95, offsetX: -1 },
      churchName: { scale: 112, offsetX: 2 },
      infoBlock: { fontScale: 92, lineHeight: 1.32 },
    }

    const nextDoc = carryOverToNextWeek(doc)
    expect(nextDoc.churchHeader.customIllustrationDataUrl).toBe(
      'data:image/png;base64,AAAA',
    )
    expect(nextDoc.churchHeader.layout).toEqual(doc.churchHeader.layout)
    // 元のオブジェクトと参照共有しないこと
    expect(nextDoc.churchHeader.layout).not.toBe(doc.churchHeader.layout)
  })

  it('ヘッダー拡張フィールドの無い旧JSONを読み込んでも既定値で正規化され、保存済みレイアウトは重複拡大せず保持され、未来バージョンは拒否される', () => {
    expect(DEFAULT_CHURCH_HEADER_LAYOUT).toEqual({
      illustration: { scale: 111, offsetX: 1.5, offsetY: -0.5 },
      bulletinTitle: { scale: 101, offsetX: 0 },
      denomination: { scale: 111, offsetX: 0 },
      churchName: { scale: 111, offsetX: -0.5 },
      infoBlock: { fontScale: 100, lineHeight: 1.19 },
    })

    for (const rawInput of [
      { version: 1, churchHeader: { churchName: '架空旧教会' } },
      {
        schemaVersion: 2,
        version: 1,
        churchHeader: { churchName: '架空v2教会', showIllustration: true },
      },
      {
        schemaVersion: 3,
        version: 1,
        churchHeader: { churchName: '架空v3教会' },
      },
    ]) {
      const loaded = parseBulletinJson(JSON.stringify(rawInput))
      expect(loaded.schemaVersion).toBe(CURRENT_BULLETIN_SCHEMA_VERSION)
      expect(loaded.churchHeader.customIllustrationDataUrl).toBe('')
      expect(loaded.churchHeader.layout).toEqual(DEFAULT_CHURCH_HEADER_LAYOUT)
    }

    // 既に layout を保存済みのJSON（例: No.38 等）は数値が重複拡大されずそのまま維持されること
    const savedNo38 = parseBulletinJson(
      JSON.stringify({
        schemaVersion: 3,
        version: 1,
        issueNumber: 38,
        churchHeader: {
          churchName: '架空38号教会',
          layout: {
            illustration: { scale: 100, offsetX: 0, offsetY: 0 },
            bulletinTitle: { scale: 100, offsetX: 0 },
            denomination: { scale: 100, offsetX: 0 },
            churchName: { scale: 100, offsetX: 0 },
            infoBlock: { fontScale: 100, lineHeight: 1.26 },
          },
        },
      }),
    )
    expect(savedNo38.churchHeader.layout).toEqual({
      illustration: { scale: 100, offsetX: 0, offsetY: 0 },
      bulletinTitle: { scale: 100, offsetX: 0 },
      denomination: { scale: 100, offsetX: 0 },
      churchName: { scale: 100, offsetX: 0 },
      infoBlock: { fontScale: 100, lineHeight: 1.26 },
    })

    // 不正な値・範囲外の値もクランプ/正規化されること
    const clamped = mergeWithPreset({
      schemaVersion: 3,
      churchHeader: {
        customIllustrationDataUrl: 'javascript:alert(1)',
        layout: {
          illustration: { scale: 999, offsetX: -100, offsetY: 50 },
          bulletinTitle: { scale: 10, offsetX: 100 },
        },
      },
    })
    expect(clamped.churchHeader.customIllustrationDataUrl).toBe('')
    expect(clamped.churchHeader.layout?.illustration).toEqual({
      scale: 150,
      offsetX: -15,
      offsetY: 20,
    })
    expect(clamped.churchHeader.layout?.bulletinTitle).toEqual({
      scale: 60,
      offsetX: 20,
    })

    const upperClamped = mergeWithPreset({
      schemaVersion: 3,
      churchHeader: {
        layout: {
          illustration: { offsetX: 100 },
        },
      },
    })
    expect(upperClamped.churchHeader.layout?.illustration.offsetX).toBe(30)

    expect(() =>
      parseBulletinJson(
        JSON.stringify({
          schemaVersion: CURRENT_BULLETIN_SCHEMA_VERSION + 1,
          issueNumber: 1,
        }),
      ),
    ).toThrow(UnsupportedSchemaVersionError)
  })

  it('下部注記（起立案内）のY軸位置調整がプレビュー・印刷・繰越・旧JSON正規化に正しく反映される', () => {
    const view = render(<HeaderHarness />)
    const editor = within(view.getByTestId('p1-editor'))
    const preview = within(view.getByTestId('p1-preview'))
    const printEl = view.getByTestId('print-sheets')

    // 初期状態では変更インジケーター（紫ドット）は非表示
    expect(editor.queryByTestId('bottom-note-offset-modified-dot')).toBeNull()

    // 下部注記（起立案内）アコーディオンを開く
    fireEvent.click(editor.getByRole('button', { name: /下部注記（起立案内）/ }))

    const noteSectionEl = view
      .getByTestId('p1-editor')
      .querySelector('#editor-section-p1-note') as HTMLElement
    const noteSection = within(noteSectionEl)

    const ySlider = noteSection.getByLabelText(
      '下部注記のY軸位置',
    ) as HTMLInputElement
    expect(ySlider.min).toBe('-5')
    expect(ySlider.max).toBe('15')
    expect(ySlider.step).toBe('0.5')
    expect(ySlider.value).toBe('0')

    const resetBtn = noteSection.getByRole('button', {
      name: '既定値に戻す',
    }) as HTMLButtonElement
    expect(resetBtn.disabled).toBe(true)

    const previewNote = preview.getByTestId('page1-bottom-note')
    const printPage1 = printEl.querySelector('[data-page="page1"]') as HTMLElement
    const printNote = within(printPage1).getByTestId('page1-bottom-note')
    expect(previewNote.style.transform).toBe('')
    expect(printNote.style.transform).toBe('')

    // +4.5mm へ移動
    fireEvent.change(ySlider, { target: { value: '4.5' } })
    expect(previewNote.style.transform).toBe('translateY(4.5mm)')
    expect(printNote.style.transform).toBe('translateY(4.5mm)')
    expect(editor.getByTestId('bottom-note-offset-modified-dot')).toBeTruthy()
    expect(resetBtn.disabled).toBe(false)

    // -2.5mm へ移動
    fireEvent.change(ySlider, { target: { value: '-2.5' } })
    expect(previewNote.style.transform).toBe('translateY(-2.5mm)')
    expect(printNote.style.transform).toBe('translateY(-2.5mm)')

    // 「既定値に戻す」で 0.0mm に復帰
    fireEvent.click(resetBtn)
    expect(ySlider.value).toBe('0')
    expect(previewNote.style.transform).toBe('')
    expect(printNote.style.transform).toBe('')
    expect(editor.queryByTestId('bottom-note-offset-modified-dot')).toBeNull()
    expect(resetBtn.disabled).toBe(true)

    // 次週へ繰越（carryOverToNextWeek）で Y軸位置がそのまま承継されること
    const doc = createFactorySamplePreset()
    doc.page1.bottomNoteOffsetY = 4.5
    const nextDoc = carryOverToNextWeek(doc)
    expect(nextDoc.page1.bottomNoteOffsetY).toBe(4.5)

    // 旧JSON（bottomNoteOffsetY 欠落）は 0.0mm に正規化され、範囲外は [-5, 15] にクランプされること
    const legacy = parseBulletinJson(
      JSON.stringify({ version: 1, page1: { bottomNote: '旧注記' } }),
    )
    expect(legacy.page1.bottomNoteOffsetY).toBe(0)

    const clampedLow = mergeWithPreset({
      schemaVersion: CURRENT_BULLETIN_SCHEMA_VERSION,
      page1: { bottomNoteOffsetY: -50 },
    })
    expect(clampedLow.page1.bottomNoteOffsetY).toBe(-5)

    const clampedHigh = mergeWithPreset({
      schemaVersion: CURRENT_BULLETIN_SCHEMA_VERSION,
      page1: { bottomNoteOffsetY: 50 },
    })
    expect(clampedHigh.page1.bottomNoteOffsetY).toBe(15)
  })

  it('サイズ・位置の独立調整をデフォルト保存すると1.5秒フィードバックが表示され、リロード・新規作成・印刷プレビューに反映される', () => {
    vi.useFakeTimers()

    const customLayout: ChurchHeaderLayout = {
      illustration: { scale: 122, offsetX: 3.5, offsetY: -2 },
      bulletinTitle: { scale: 95, offsetX: 1.5 },
      denomination: { scale: 105, offsetX: -1 },
      churchName: { scale: 118, offsetX: 2.5 },
      infoBlock: { fontScale: 94, lineHeight: 1.32 },
    }

    const view1 = render(<App />)
    fireEvent.click(view1.getByRole('button', { name: /教会ヘッダー設定/ }))
    fireEvent.click(
      view1.getByTitle('教会ヘッダーの文字サイズ・行間・サイズ・位置を微調整'),
    )

    fireEvent.change(view1.getByLabelText('教会イラストのサイズ'), {
      target: { value: String(customLayout.illustration.scale) },
    })
    fireEvent.change(view1.getByLabelText('教会イラストのX軸位置'), {
      target: { value: String(customLayout.illustration.offsetX) },
    })
    fireEvent.change(view1.getByLabelText('教会イラストのY軸位置'), {
      target: { value: String(customLayout.illustration.offsetY) },
    })
    fireEvent.change(view1.getByLabelText('週報タイトルのサイズ'), {
      target: { value: String(customLayout.bulletinTitle.scale) },
    })
    fireEvent.change(view1.getByLabelText('週報タイトルのX軸位置'), {
      target: { value: String(customLayout.bulletinTitle.offsetX) },
    })
    fireEvent.change(view1.getByLabelText('教団名のサイズ'), {
      target: { value: String(customLayout.denomination.scale) },
    })
    fireEvent.change(view1.getByLabelText('教団名のX軸位置'), {
      target: { value: String(customLayout.denomination.offsetX) },
    })
    fireEvent.change(view1.getByLabelText('教会名のサイズ'), {
      target: { value: String(customLayout.churchName.scale) },
    })
    fireEvent.change(view1.getByLabelText('教会名のX軸位置'), {
      target: { value: String(customLayout.churchName.offsetX) },
    })
    fireEvent.change(view1.getByLabelText('下部情報ブロックの文字サイズ'), {
      target: { value: String(customLayout.infoBlock.fontScale) },
    })
    fireEvent.change(view1.getByLabelText('下部情報ブロックの行間'), {
      target: { value: String(customLayout.infoBlock.lineHeight) },
    })

    const saveBtn = view1.getByRole('button', {
      name: '現在の設定をデフォルトに保存',
    })
    fireEvent.click(saveBtn)

    expect(view1.getByText('保存しました')).toBeTruthy()
    expect(
      JSON.parse(localStorage.getItem(P1_ADJUST_DEFAULTS_STORAGE_KEY)!),
    ).toEqual(customLayout)

    act(() => {
      vi.advanceTimersByTime(1500)
    })
    expect(view1.queryByText('保存しました')).toBeNull()
    expect(
      view1.getByRole('button', { name: '現在の設定をデフォルトに保存' }),
    ).toBeTruthy()

    // リロード相当（sessionStorage クリア + 再マウント）で保存済みデフォルト値が反映され、印刷プレビューも崩れず一致すること
    cleanup()
    sessionStorage.clear()

    const view2 = render(<App />)
    fireEvent.click(view2.getByRole('button', { name: /教会ヘッダー設定/ }))
    fireEvent.click(
      view2.getByTitle('教会ヘッダーの文字サイズ・行間・サイズ・位置を微調整'),
    )

    expect(
      (view2.getByLabelText('教会イラストのサイズ') as HTMLInputElement).value,
    ).toBe('122')
    expect(
      (view2.getByLabelText('教団名のサイズ') as HTMLInputElement).value,
    ).toBe('105')
    expect(
      (view2.getByLabelText('教会名のX軸位置') as HTMLInputElement).value,
    ).toBe('2.5')
    expect(
      (view2.getByLabelText('下部情報ブロックの行間') as HTMLInputElement)
        .value,
    ).toBe('1.32')

    const gearBtn2 = view2.getByTitle(
      '教会ヘッダーの文字サイズ・行間・サイズ・位置を微調整',
    )
    expect(gearBtn2.querySelector('[title="標準値から微調整中"]')).toBeNull()

    const printSheet = view2.container.querySelector(
      '.print-only [data-page="page1"]',
    ) as HTMLElement
    expect(printSheet).not.toBeNull()
    const printImg = within(printSheet).getByAltText(
      '教会イラスト',
    ) as HTMLImageElement
    expect(printImg.style.height).toBe(`${(39 * 122) / 100}mm`)
    expect(printImg.style.transform).toBe('translate(3.5mm, -2mm)')
    expect(within(printSheet).getByText('日本基督教団').style.transform).toBe(
      'translateX(-1mm)',
    )
    expect(within(printSheet).getByText('〇〇教会').style.transform).toBe(
      'translateX(2.5mm)',
    )

    // 新規作成（初期サンプルデータを復元）でも保存済みデフォルト値が維持されること
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    fireEvent.change(view2.getByLabelText('教会イラストのサイズ'), {
      target: { value: '80' },
    })
    fireEvent.click(view2.getByRole('button', { name: /データ・保管庫/ }))
    fireEvent.click(
      view2.getByRole('button', { name: /初期サンプルデータを復元/ }),
    )
    expect(
      (view2.getByLabelText('教会イラストのサイズ') as HTMLInputElement).value,
    ).toBe('122')
    expect(createSamplePreset().churchHeader.layout).toEqual(customLayout)
  })

  it('既存JSON読込時はJSON内の調整値を優先し、調整フィールド未定義の旧JSONのみ保存済みデフォルト値を補完する', async () => {
    const savedDefault: ChurchHeaderLayout = {
      illustration: { scale: 130, offsetX: 5, offsetY: -3 },
      bulletinTitle: { scale: 92, offsetX: -2 },
      denomination: { scale: 104, offsetX: 1 },
      churchName: { scale: 120, offsetX: 3 },
      infoBlock: { fontScale: 90, lineHeight: 1.35 },
    }
    saveChurchHeaderLayoutDefault(savedDefault)

    // 1. churchHeader.layout を明示的に含む既存JSONはファイルの値を優先
    const explicitLayout: ChurchHeaderLayout = {
      illustration: { scale: 100, offsetX: 0, offsetY: 0 },
      bulletinTitle: { scale: 100, offsetX: 0 },
      denomination: { scale: 100, offsetX: 0 },
      churchName: { scale: 100, offsetX: 0 },
      infoBlock: { fontScale: 100, lineHeight: 1.25 },
    }
    const existingDoc = createFactorySamplePreset()
    existingDoc.issueNumber = 77
    existingDoc.churchHeader.churchName = '架空既存レイアウト教会'
    existingDoc.churchHeader.layout = explicitLayout
    const existingJsonText = serializeBulletinJson(existingDoc, true)

    const loadedExplicit = parseBulletinJson(existingJsonText)
    expect(loadedExplicit.churchHeader.layout).toEqual(explicitLayout)

    // App の JSON読込でもファイル内レイアウトが優先され、印刷出力にも反映されること
    const view = render(<App />)
    fireEvent.click(view.getByRole('button', { name: /データ・保管庫/ }))
    const fileInput = document.querySelector(
      'input[type="file"]:not([accept])',
    ) as HTMLInputElement
    const existingFile = new File([existingJsonText], 'existing.json', {
      type: 'application/json',
    })
    Object.defineProperty(existingFile, 'text', {
      value: async () => existingJsonText,
    })
    await act(async () => {
      fireEvent.change(fileInput, { target: { files: [existingFile] } })
    })

    await waitFor(() => {
      expect(view.getByDisplayValue('77')).toBeTruthy()
    })
    fireEvent.click(view.getByRole('button', { name: /教会ヘッダー設定/ }))
    fireEvent.click(
      view.getByTitle('教会ヘッダーの文字サイズ・行間・サイズ・位置を微調整'),
    )
    expect(
      (view.getByLabelText('教会イラストのサイズ') as HTMLInputElement).value,
    ).toBe('100')
    expect(
      (view.getByLabelText('下部情報ブロックの行間') as HTMLInputElement)
        .value,
    ).toBe('1.25')

    // 2. churchHeader.layout が未定義の旧JSONは localStorage の保存済みデフォルト値で補完される
    const legacyWithoutLayout = JSON.stringify({
      version: 1,
      issueNumber: 12,
      churchHeader: { churchName: '架空旧レイアウト補完教会' },
    })
    const loadedLegacy = parseBulletinJson(legacyWithoutLayout)
    expect(loadedLegacy.churchHeader.layout).toEqual(savedDefault)
  })

  it('「デフォルト値に戻す」は未保存時に初期定義値へ、保存済み時は保存済みデフォルト値へ戻し、繰越時は編集中値を維持する', () => {
    // 1. localStorage 未保存時: 初期定義値に戻る
    const view1 = render(<HeaderHarness />)
    const editor1 = within(view1.getByTestId('p1-editor'))
    const preview1 = within(view1.getByTestId('p1-preview'))
    fireEvent.click(editor1.getByRole('button', { name: /教会ヘッダー設定/ }))
    fireEvent.click(
      editor1.getByTitle('教会ヘッダーの文字サイズ・行間・サイズ・位置を微調整'),
    )
    fireEvent.change(editor1.getByLabelText('教会イラストのサイズ'), {
      target: { value: '140' },
    })
    fireEvent.change(editor1.getByLabelText('教団名のX軸位置'), {
      target: { value: '4' },
    })
    fireEvent.click(
      editor1.getByRole('button', { name: 'デフォルト値に戻す' }),
    )
    expect(
      (editor1.getByLabelText('教会イラストのサイズ') as HTMLInputElement)
        .value,
    ).toBe(String(DEFAULT_CHURCH_HEADER_LAYOUT.illustration.scale))
    expect(
      (editor1.getByLabelText('教団名のX軸位置') as HTMLInputElement).value,
    ).toBe(String(DEFAULT_CHURCH_HEADER_LAYOUT.denomination.offsetX))
    expect(
      (preview1.getByAltText('教会イラスト') as HTMLImageElement).style.height,
    ).toBe(`${(39 * DEFAULT_CHURCH_HEADER_LAYOUT.illustration.scale) / 100}mm`)

    cleanup()

    // 2. localStorage 保存済み時: 保存済みデフォルト値に戻り、印刷出力も一致する
    const savedDefault: ChurchHeaderLayout = {
      illustration: { scale: 115, offsetX: 2.5, offsetY: -1.5 },
      bulletinTitle: { scale: 98, offsetX: 1 },
      denomination: { scale: 108, offsetX: -0.5 },
      churchName: { scale: 114, offsetX: 1.5 },
      infoBlock: { fontScale: 96, lineHeight: 1.28 },
    }
    saveChurchHeaderLayoutDefault(savedDefault)

    const view2 = render(<HeaderHarness initialDoc={createSamplePreset()} />)
    const editor2 = within(view2.getByTestId('p1-editor'))
    const preview2 = within(view2.getByTestId('p1-preview'))
    const printEl2 = view2.getByTestId('print-sheets')
    fireEvent.click(editor2.getByRole('button', { name: /教会ヘッダー設定/ }))
    const gearBtn2 = editor2.getByTitle(
      '教会ヘッダーの文字サイズ・行間・サイズ・位置を微調整',
    )
    fireEvent.click(gearBtn2)

    fireEvent.change(editor2.getByLabelText('教会イラストのサイズ'), {
      target: { value: '85' },
    })
    fireEvent.change(editor2.getByLabelText('教会名のX軸位置'), {
      target: { value: '-5' },
    })
    expect(gearBtn2.querySelector('[title="標準値から微調整中"]')).toBeTruthy()

    fireEvent.click(
      editor2.getByRole('button', { name: 'デフォルト値に戻す' }),
    )
    expect(
      (editor2.getByLabelText('教会イラストのサイズ') as HTMLInputElement)
        .value,
    ).toBe('115')
    expect(
      (editor2.getByLabelText('教会名のX軸位置') as HTMLInputElement).value,
    ).toBe('1.5')
    expect(gearBtn2.querySelector('[title="標準値から微調整中"]')).toBeNull()
    expect(
      (preview2.getByAltText('教会イラスト') as HTMLImageElement).style.height,
    ).toBe(`${(39 * 115) / 100}mm`)
    const printPage1 = printEl2.querySelector(
      '[data-page="page1"]',
    ) as HTMLElement
    expect(
      (within(printPage1).getByAltText('教会イラスト') as HTMLImageElement)
        .style.height,
    ).toBe(`${(39 * 115) / 100}mm`)

    // 3. 「次週へ繰越」は localStorage のデフォルト値ではなく現在の編集中調整値を引き継ぐ
    const editingDoc = createSamplePreset()
    editingDoc.churchHeader.layout = {
      illustration: { scale: 90, offsetX: -2, offsetY: 3 },
      bulletinTitle: { scale: 105, offsetX: 2 },
      denomination: { scale: 102, offsetX: 1.5 },
      churchName: { scale: 107, offsetX: -2.5 },
      infoBlock: { fontScale: 91, lineHeight: 1.42 },
    }
    const carried = carryOverToNextWeek(editingDoc)
    expect(carried.churchHeader.layout).toEqual(editingDoc.churchHeader.layout)
    expect(carried.churchHeader.layout).not.toEqual(savedDefault)
  })

  it('localStorage に破損JSONや範囲外数値が保存されていても安全にフォールバック・クランプする', () => {
    localStorage.setItem(P1_ADJUST_DEFAULTS_STORAGE_KEY, '{broken json')
    expect(loadSavedChurchHeaderLayoutDefault()).toBeNull()
    expect(createSamplePreset().churchHeader.layout).toEqual(
      DEFAULT_CHURCH_HEADER_LAYOUT,
    )

    localStorage.setItem(
      P1_ADJUST_DEFAULTS_STORAGE_KEY,
      JSON.stringify({
        illustration: { scale: 999, offsetX: -100, offsetY: 100 },
        infoBlock: { fontScale: 10, lineHeight: 9 },
      }),
    )
    expect(loadSavedChurchHeaderLayoutDefault()).toEqual({
      illustration: { scale: 150, offsetX: -15, offsetY: 20 },
      bulletinTitle: DEFAULT_CHURCH_HEADER_LAYOUT.bulletinTitle,
      denomination: DEFAULT_CHURCH_HEADER_LAYOUT.denomination,
      churchName: DEFAULT_CHURCH_HEADER_LAYOUT.churchName,
      infoBlock: { fontScale: 70, lineHeight: 1.6 },
    })
  })
})
