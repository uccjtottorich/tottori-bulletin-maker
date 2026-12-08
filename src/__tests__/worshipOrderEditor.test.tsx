import { useState } from 'react'
import { cleanup, fireEvent, render, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { Page1Editor } from '../components/editor/Page1Editor'
import { Page1Preview } from '../components/preview/Page1Preview'
import { PrintSheets } from '../components/preview/PrintSheets'
import { createFactorySamplePreset } from '../data/samplePreset'
import type { BulletinDocument } from '../types/bulletin'
import { mergeWithPreset, serializeBulletinJson } from '../utils/storage'
import { buildOrderOfWorshipRows } from '../utils/worshipOrder'

function EditorAndPreviewHarness({
  initialDoc,
}: {
  initialDoc?: BulletinDocument
}) {
  const [doc, setDoc] = useState<BulletinDocument>(
    () => initialDoc ?? createFactorySamplePreset(),
  )
  return (
    <div>
      <div data-testid="editor-pane">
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
      <div data-testid="preview-pane">
        <Page1Preview doc={doc} />
      </div>
      <div data-testid="print-pane">
        <PrintSheets doc={doc} />
      </div>
    </div>
  )
}

describe('1面 礼拝式順の統合リスト・追加フォーム・並び替え・連動・互換性', () => {
  afterEach(() => {
    cleanup()
  })

  it('旧「特別式順トグル」セクションが存在せず、「+ 式順を追加」から指定位置への挿入・クイック入力チップが機能する', () => {
    const view = render(<EditorAndPreviewHarness />)
    const editor = within(view.getByTestId('editor-pane'))

    expect(editor.queryByText(/特別式順トグル/)).toBeNull()

    const addBtn = editor.getByRole('button', { name: /式順を追加/ })
    fireEvent.click(addBtn)

    // 挿入位置「招詞」の直後を選択
    const select = editor.getByLabelText('挿入位置') as HTMLSelectElement
    const callAfterOption = Array.from(select.options).find((opt) =>
      opt.textContent?.includes('「招詞」の直後'),
    )
    expect(callAfterOption).toBeDefined()
    fireEvent.change(select, { target: { value: callAfterOption!.value } })

    // 自由入力で追加
    fireEvent.change(editor.getByLabelText('追加する式順名'), {
      target: { value: '入堂賛美' },
    })
    fireEvent.change(editor.getByLabelText('追加する内容・讃美歌等'), {
      target: { value: '讃12-A' },
    })
    fireEvent.change(editor.getByLabelText('追加する担当'), {
      target: { value: '一　同' },
    })
    fireEvent.click(editor.getByLabelText('追加する項目の起立マーク◎'))
    fireEvent.click(editor.getByRole('button', { name: '追加する' }))

    // 招詞（index 1）の直後（index 2）に入り、編集欄・プレビュー双方に反映される
    const labelInputs = editor.getAllByLabelText(/^式順名 \d+$/) as HTMLInputElement[]
    expect(labelInputs[1].value).toBe('招詞')
    expect(labelInputs[2].value).toBe('入堂賛美')

    const preview = within(view.getByTestId('preview-pane'))
    expect(preview.getByText('讃１２-Ａ')).toBeTruthy()
  })

  it('すべての式順行で ◎ 起立トグル、↑ / ↓ 並び替え、× 削除が統一して機能する', () => {
    const view = render(<EditorAndPreviewHarness />)
    const editor = within(view.getByTestId('editor-pane'))
    const preview = within(view.getByTestId('preview-pane'))

    // 従来トグルがなかった「招詞」にも ◎ トグルがあり、ON/OFF がプレビューに反映される
    const callStandBtn = editor.getByRole('button', {
      name: '招詞の起立マーク◎',
    })
    expect(callStandBtn.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(callStandBtn)
    expect(callStandBtn.getAttribute('aria-pressed')).toBe('true')

    const callContentEl = preview.getByText('９３-１-１２')
    const callRowEl = callContentEl.parentElement?.parentElement as HTMLElement
    expect(within(callRowEl).getByText('◎')).toBeTruthy()

    // 「招詞」を ↑ で先頭（前奏の前）へ移動
    fireEvent.click(editor.getByRole('button', { name: '招詞を上に移動' }))
    let labelInputs = editor.getAllByLabelText(/^式順名 \d+$/) as HTMLInputElement[]
    expect(labelInputs[0].value).toBe('招詞')
    expect(labelInputs[1].value).toBe('前奏')

    // 「招詞」を ↓ で元の位置に戻す
    fireEvent.click(editor.getByRole('button', { name: '招詞を下に移動' }))
    labelInputs = editor.getAllByLabelText(/^式順名 \d+$/) as HTMLInputElement[]
    expect(labelInputs[0].value).toBe('前奏')
    expect(labelInputs[1].value).toBe('招詞')

    // × で「誕生者祝福」を削除
    expect(editor.queryByLabelText('誕生者祝福の内容')).not.toBeNull()
    fireEvent.click(editor.getByRole('button', { name: '誕生者祝福を削除' }))
    expect(editor.queryByLabelText('誕生者祝福の内容')).toBeNull()
  })

  it('クイック入力チップで「聖餐式」や「聖餐」を含む式順を追加すると「配餐」欄が自動表示され、削除すると非表示になる', () => {
    const view = render(<EditorAndPreviewHarness />)
    const editor = within(view.getByTestId('editor-pane'))
    const preview = within(view.getByTestId('preview-pane'))

    // 初期状態では聖餐式がなく、配餐欄は非表示
    expect(editor.queryByText(/配餐（/)).toBeNull()
    expect(preview.queryByText(/配.*餐/)).toBeNull()

    // クイックチップから「聖餐式」を追加
    fireEvent.click(editor.getByRole('button', { name: /式順を追加/ }))
    fireEvent.click(editor.getByRole('button', { name: '聖餐式' }))
    fireEvent.click(editor.getByRole('button', { name: '追加する' }))

    expect(editor.getByText(/配餐（/)).toBeTruthy()
    expect(preview.getByText('讃８１「主の食卓を囲み」')).toBeTruthy()
    expect(preview.getByText('：（未入力）')).toBeTruthy()

    // 削除すると配餐欄も再び非表示
    fireEvent.click(editor.getByRole('button', { name: '聖餐式を削除' }))
    expect(editor.queryByText(/配餐（/)).toBeNull()
    expect(preview.queryByText('：（未入力）')).toBeNull()
  })

  it('「数字表記を整える」クリックで式順内の半角英字（A-Z, a-z）と数字が全角化される', () => {
    const doc = createFactorySamplePreset()
    doc.page1.lordsPrayer = '讃93-5-A'
    doc.page1.apostlesCreed = '讃９３-4-A'
    doc.page1.scripture = 'ゼファニヤ3：14〜18（旧約p.1474）'

    const view = render(<EditorAndPreviewHarness initialDoc={doc} />)
    const editor = within(view.getByTestId('editor-pane'))

    fireEvent.click(editor.getByRole('button', { name: '数字表記を整える' }))

    expect((editor.getByLabelText('主の祈りの内容') as HTMLInputElement).value).toBe(
      '讃９３-５-Ａ',
    )
    expect((editor.getByLabelText('使徒信条の内容') as HTMLInputElement).value).toBe(
      '讃９３-４-Ａ',
    )
    expect((editor.getByLabelText('聖書の内容') as HTMLInputElement).value).toBe(
      'ゼファニヤ３：１４〜１８（旧約ｐ.1474）',
    )
  })

  it('旧データ形式（specialToggles / specialOrders レコード・配列）を mergeWithPreset で後方互換読み込みできる', () => {
    const fromSpecialToggles = mergeWithPreset({
      page1: {
        specialToggles: {
          communion: {
            enabled: true,
            content: '讃81',
            leader: '一　同',
            stand: true,
          },
        },
        communionDuty: '田中太郎',
      },
    })
    const rowsFromToggles = buildOrderOfWorshipRows(fromSpecialToggles.page1)
    const communionRow = rowsFromToggles.find((r) => r.label === '聖餐式')
    expect(communionRow).toBeDefined()
    expect(communionRow?.stand).toBe(true)
    expect(communionRow?.subLine).toBe('当番：田中太郎')

    const fromSpecialOrdersRecord = mergeWithPreset({
      page1: {
        specialOrders: {
          anthem: {
            enabled: true,
            content: '聖歌隊奉唱',
            leader: '聖歌隊',
            stand: false,
          },
        },
      },
    })
    expect(
      buildOrderOfWorshipRows(fromSpecialOrdersRecord.page1).some(
        (r) => r.label === '讃美奉唱' && r.content === '聖歌隊奉唱',
      ),
    ).toBe(true)

    const fromSpecialOrdersArray = mergeWithPreset({
      page1: {
        specialOrders: [
          {
            id: 'legacy-sp-1',
            label: '聖餐礼拝',
            content: '讃81',
            leader: '一　同',
            stand: true,
            enabled: true,
          },
        ],
      },
    })
    expect(
      buildOrderOfWorshipRows(fromSpecialOrdersArray.page1).some(
        (r) => r.label === '聖餐礼拝' && r.stand === true,
      ),
    ).toBe(true)
    expect(fromSpecialOrdersArray.page1.specialToggles.communion.enabled).toBe(
      true,
    )
  })

  it('礼拝式順リスト行と追加フォームが幅配分クラス（w-full 非競合・shrink-0・flex-1 min-w-0）を持つ', () => {
    const view = render(<EditorAndPreviewHarness />)
    const editor = within(view.getByTestId('editor-pane'))

    // リスト行（1行目: 前奏）の各要素のクラスを確認
    const standBtn = editor.getByRole('button', { name: '前奏の起立マーク◎' })
    expect(standBtn.classList.contains('shrink-0')).toBe(true)

    const labelInput = editor.getByLabelText('式順名 1')
    expect(labelInput.classList.contains('w-24')).toBe(true)
    expect(labelInput.classList.contains('shrink-0')).toBe(true)
    expect(labelInput.classList.contains('w-full')).toBe(false)

    const contentInput = editor.getByLabelText('前奏の内容')
    expect(contentInput.classList.contains('flex-1')).toBe(true)
    expect(contentInput.classList.contains('min-w-0')).toBe(true)
    expect(contentInput.classList.contains('w-full')).toBe(false)

    const leaderInput = editor.getByLabelText('前奏の担当')
    expect(leaderInput.classList.contains('w-20')).toBe(true)
    expect(leaderInput.classList.contains('shrink-0')).toBe(true)
    expect(leaderInput.classList.contains('w-full')).toBe(false)

    const upBtn = editor.getByRole('button', { name: '前奏を上に移動' })
    const actionGroup = upBtn.parentElement as HTMLElement
    expect(actionGroup.classList.contains('shrink-0')).toBe(true)

    // 「+ 式順を追加」フォーム内の各フィールドコンテナの幅配分を確認
    fireEvent.click(editor.getByRole('button', { name: /式順を追加/ }))

    const draftLabelWrap = editor.getByLabelText('追加する式順名')
      .parentElement as HTMLElement
    expect(draftLabelWrap.classList.contains('w-24')).toBe(true)
    expect(draftLabelWrap.classList.contains('shrink-0')).toBe(true)

    const draftContentWrap = editor.getByLabelText('追加する内容・讃美歌等')
      .parentElement as HTMLElement
    expect(draftContentWrap.classList.contains('flex-1')).toBe(true)
    expect(draftContentWrap.classList.contains('min-w-0')).toBe(true)

    const draftLeaderWrap = editor.getByLabelText('追加する担当')
      .parentElement as HTMLElement
    expect(draftLeaderWrap.classList.contains('w-20')).toBe(true)
    expect(draftLeaderWrap.classList.contains('shrink-0')).toBe(true)
  })

  it('編集パネルの礼拝式順行のみ左端に連番(1, 2, 3...)と総項目数(計 N項目)が表示され、追加・移動・削除に追従しプレビュー・印刷・JSONには出力されない', () => {
    const view = render(<EditorAndPreviewHarness />)
    const editor = within(view.getByTestId('editor-pane'))
    const preview = within(view.getByTestId('preview-pane'))
    const printPane = within(view.getByTestId('print-pane'))

    const getOrderNumbers = () =>
      editor
        .getAllByTestId('order-item-number')
        .map((el) => el.textContent?.trim())

    const initialCount = editor.getAllByLabelText(/^式順名 \d+$/).length
    expect(getOrderNumbers()).toEqual(
      Array.from({ length: initialCount }, (_, i) => String(i + 1)),
    )

    // 「礼拝式順」見出しの右側に総項目数が表示され、スタイルクラスを持つ
    const headingEl = editor.getByRole('heading', { name: '礼拝式順' })
    const countEl = editor.getByTestId('order-item-count')
    expect(headingEl.nextElementSibling).toBe(countEl)
    expect(countEl.textContent?.trim()).toBe(`計 ${initialCount}項目`)
    expect(countEl.classList.contains('text-xs')).toBe(true)
    expect(countEl.classList.contains('text-slate-500')).toBe(true)
    expect(countEl.classList.contains('tabular-nums')).toBe(true)

    // 先頭行の連番要素の配置（◎ボタン直前）とスタイルクラスを確認
    const firstNumEl = editor.getAllByTestId('order-item-number')[0]
    const firstStandBtn = editor.getByRole('button', {
      name: '前奏の起立マーク◎',
    })
    expect(firstNumEl.nextElementSibling).toBe(firstStandBtn)
    expect(firstNumEl.classList.contains('w-6')).toBe(true)
    expect(firstNumEl.classList.contains('shrink-0')).toBe(true)
    expect(firstNumEl.classList.contains('tabular-nums')).toBe(true)

    // 「+ 式順を追加」で末尾に追加すると連番が 1..N+1、総項目数が 計 N+1項目 に更新される
    fireEvent.click(editor.getByRole('button', { name: /式順を追加/ }))
    const select = editor.getByLabelText('挿入位置') as HTMLSelectElement
    fireEvent.change(select, { target: { value: String(initialCount) } })
    fireEvent.change(editor.getByLabelText('追加する式順名'), {
      target: { value: '入堂賛美' },
    })
    fireEvent.click(editor.getByRole('button', { name: '追加する' }))

    expect(getOrderNumbers()).toEqual(
      Array.from({ length: initialCount + 1 }, (_, i) => String(i + 1)),
    )
    expect(editor.getByTestId('order-item-count').textContent?.trim()).toBe(
      `計 ${initialCount + 1}項目`,
    )

    // ↑ / ↓ で移動しても連番は常に現在の表示順（1..N+1）、総項目数は 計 N+1項目 を維持する
    fireEvent.click(editor.getByRole('button', { name: '招詞を上に移動' }))
    expect(getOrderNumbers()).toEqual(
      Array.from({ length: initialCount + 1 }, (_, i) => String(i + 1)),
    )
    expect(editor.getByTestId('order-item-count').textContent?.trim()).toBe(
      `計 ${initialCount + 1}項目`,
    )
    fireEvent.click(editor.getByRole('button', { name: '招詞を下に移動' }))
    expect(getOrderNumbers()).toEqual(
      Array.from({ length: initialCount + 1 }, (_, i) => String(i + 1)),
    )

    // × で削除すると連番が再び 1..N、総項目数が 計 N項目 に更新される
    fireEvent.click(editor.getByRole('button', { name: '入堂賛美を削除' }))
    expect(getOrderNumbers()).toEqual(
      Array.from({ length: initialCount }, (_, i) => String(i + 1)),
    )
    expect(editor.getByTestId('order-item-count').textContent?.trim()).toBe(
      `計 ${initialCount}項目`,
    )

    // プレビュー（右パネル）および印刷シートには連番・項目数表示が出力されない
    expect(preview.queryAllByTestId('order-item-number')).toHaveLength(0)
    expect(preview.queryByTestId('order-item-count')).toBeNull()
    expect(preview.queryByText(new RegExp(`計\\s*${initialCount}項目`))).toBeNull()

    expect(printPane.queryAllByTestId('order-item-number')).toHaveLength(0)
    expect(printPane.queryByTestId('order-item-count')).toBeNull()
    expect(printPane.queryByText(new RegExp(`計\\s*${initialCount}項目`))).toBeNull()

    const previewPreludeLabel = preview.getByText(
      (_, el) => el?.tagName === 'SPAN' && el.textContent === '前奏',
    )
    const previewPreludeRow = previewPreludeLabel.parentElement?.parentElement
    expect(previewPreludeRow?.textContent).not.toMatch(/^\s*1\b/)
    expect(previewPreludeRow?.textContent).toBe('前奏奏楽者')

    // JSONにも連番や総項目数フィールドは保存されない
    const serialized = JSON.parse(serializeBulletinJson(createFactorySamplePreset()))
    expect(serialized).not.toHaveProperty('orderItemCount')
    expect(serialized.page1).not.toHaveProperty('orderItemCount')
  })
})
