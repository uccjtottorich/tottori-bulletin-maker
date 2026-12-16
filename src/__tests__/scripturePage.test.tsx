import { useState } from 'react'
import { cleanup, fireEvent, render, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import {
  PageNumberInput,
  PsalmPageField,
  ScripturePageField,
} from '../components/PageNumberInputs'
import { Page1Editor } from '../components/editor/Page1Editor'
import { Page4Editor } from '../components/editor/Page4Editor'
import { Page1Preview } from '../components/preview/Page1Preview'
import { Page4Preview } from '../components/preview/Page4Preview'
import { PrintSheets } from '../components/preview/PrintSheets'
import { createFactorySamplePreset } from '../data/samplePreset'
import type { BibleTestament, BulletinDocument } from '../types/bulletin'
import {
  CURRENT_BULLETIN_SCHEMA_VERSION,
  mergeWithPreset,
  parseBulletinJson,
  UnsupportedSchemaVersionError,
} from '../utils/storage'

function PageFieldHarness() {
  const [psalmPage, setPsalmPage] = useState('')
  const [testament, setTestament] = useState<BibleTestament>('旧約')
  const [scripturePage, setScripturePage] = useState('')

  return (
    <div>
      <PsalmPageField page={psalmPage} onChangePage={setPsalmPage} />
      <ScripturePageField
        testament={testament}
        page={scripturePage}
        onChangeTestament={setTestament}
        onChangePage={setScripturePage}
      />
    </div>
  )
}

function FullEditorPreviewHarness({
  initialDoc,
}: {
  initialDoc?: BulletinDocument
}) {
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
      <div data-testid="p4-editor">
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
      </div>
      <div data-testid="p1-preview">
        <Page1Preview doc={doc} />
      </div>
      <div data-testid="p4-preview">
        <Page4Preview doc={doc} />
      </div>
      <div data-testid="print-sheets">
        <PrintSheets doc={doc} />
      </div>
    </div>
  )
}

describe('交読詩編・聖書本文のページ入力・出力・旧JSON互換', () => {
  afterEach(() => {
    cleanup()
  })

  it('PageNumberInput / PsalmPageField / ScripturePageField は 0-9 と - のみを許可し、聖書側では左側に [旧約 / 新約] 選択を配置する', () => {
    const onStandaloneChange = (val: string) => {
      captured = val
    }
    let captured = ''
    const standalone = render(
      <PageNumberInput
        aria-label="単体ページ"
        value=""
        onChange={onStandaloneChange}
      />,
    )
    const standaloneInput = standalone.getByLabelText(
      '単体ページ',
    ) as HTMLInputElement
    fireEvent.change(standaloneInput, { target: { value: 'abc12-34xyz!' } })
    expect(captured).toBe('12-34')

    fireEvent.change(standaloneInput, { target: { value: '１２５〜１２６p.' } })
    expect(captured).toBe('125-126')

    cleanup()

    const view = render(<PageFieldHarness />)
    const psalmInput = view.getByLabelText('交読詩編のページ') as HTMLInputElement
    fireEvent.change(psalmInput, { target: { value: 'p.12-13あ' } })
    expect(psalmInput.value).toBe('12-13')

    const testamentSelect = view.getByLabelText(
      '聖書の旧約/新約',
    ) as HTMLSelectElement
    const scriptureInput = view.getByLabelText(
      '聖書のページ',
    ) as HTMLInputElement

    // 左側に [旧約 / 新約] 選択 UI、右側にページ入力欄が配置されている
    expect(
      testamentSelect.compareDocumentPosition(scriptureInput) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(
      Array.from(testamentSelect.options).map((opt) => opt.value),
    ).toEqual(['旧約', '新約'])

    fireEvent.change(testamentSelect, { target: { value: '新約' } })
    expect(testamentSelect.value).toBe('新約')

    fireEvent.change(scriptureInput, { target: { value: 'P.125abc' } })
    expect(scriptureInput.value).toBe('125')
  })

  it('プレビュー・印刷出力で交読詩編と聖書ページの接頭辞が自動付与され、空欄時は接頭辞を出力しない', () => {
    const doc = createFactorySamplePreset()
    const view = render(<FullEditorPreviewHarness initialDoc={doc} />)

    const p1Editor = within(view.getByTestId('p1-editor'))
    const p4Editor = within(view.getByTestId('p4-editor'))
    const p1Preview = within(view.getByTestId('p1-preview'))
    const p4Preview = within(view.getByTestId('p4-preview'))
    const printSheets = within(view.getByTestId('print-sheets'))

    fireEvent.click(p1Editor.getByRole('button', { name: /交読詩編/ }))
    fireEvent.click(p1Editor.getByRole('button', { name: /聖書.*旧約/ }))
    // 1面: 交読詩編 '12' -> 讃美歌後部 p.12, 聖書 '新約' + '125' -> 新約 P.125
    fireEvent.change(p1Editor.getByLabelText('交読詩編のページ'), {
      target: { value: '12' },
    })
    fireEvent.change(p1Editor.getByLabelText('聖書の旧約/新約'), {
      target: { value: '新約' },
    })
    fireEvent.change(p1Editor.getByLabelText('聖書のページ'), {
      target: { value: '125' },
    })

    // 4面次週予告: 交読詩編 '12-13' -> 讃美歌後部 p.12-13, 聖書 '旧約' + '850' -> 旧約 P.850
    fireEvent.change(p4Editor.getByLabelText('次週 交読詩編のページ'), {
      target: { value: '12-13' },
    })
    fireEvent.change(p4Editor.getByLabelText('次週 聖書の旧約/新約'), {
      target: { value: '旧約' },
    })
    fireEvent.change(p4Editor.getByLabelText('次週 聖書のページ'), {
      target: { value: '850' },
    })

    expect(p1Preview.getByText('１９：８〜１１（讃美歌後部 p.12）')).toBeTruthy()
    expect(p1Preview.getByText('イザヤ書５５：１〜１１（新約 P.125）')).toBeTruthy()
    expect(p4Preview.getByText('８５：１〜１４（讃美歌後部 p.12-13）')).toBeTruthy()
    expect(p4Preview.getByText('ゼファニヤ３：１４〜１８（旧約 P.850）')).toBeTruthy()

    const printPage1 = printSheets
      .getByText('１９：８〜１１（讃美歌後部 p.12）')
      .closest('[data-page="page1"]')
    const printPage4 = printSheets
      .getByText('ゼファニヤ３：１４〜１８（旧約 P.850）')
      .closest('[data-page="page4"]')
    expect(printPage1).not.toBeNull()
    expect(printPage4).not.toBeNull()
    expect(
      within(printPage1 as HTMLElement).getByText(
        'イザヤ書５５：１〜１１（新約 P.125）',
      ),
    ).toBeTruthy()
    expect(
      within(printPage4 as HTMLElement).getByText(
        '８５：１〜１４（讃美歌後部 p.12-13）',
      ),
    ).toBeTruthy()

    // 空欄時は接頭辞のみが出力されないこと
    fireEvent.change(p1Editor.getByLabelText('交読詩編のページ'), {
      target: { value: '' },
    })
    fireEvent.change(p1Editor.getByLabelText('聖書のページ'), {
      target: { value: '' },
    })
    fireEvent.change(p4Editor.getByLabelText('次週 交読詩編のページ'), {
      target: { value: '' },
    })
    fireEvent.change(p4Editor.getByLabelText('次週 聖書のページ'), {
      target: { value: '' },
    })

    expect(p1Preview.getByText('１９：８〜１１')).toBeTruthy()
    expect(p1Preview.getByText('イザヤ書５５：１〜１１')).toBeTruthy()
    expect(p1Preview.queryByText(/讃美歌後部 p\./)).toBeNull()
    expect(p1Preview.queryByText(/新約 P\./)).toBeNull()
    expect(p1Preview.queryByText(/旧約 P\./)).toBeNull()

    expect(p4Preview.getByText('８５：１〜１４')).toBeTruthy()
    expect(p4Preview.getByText('ゼファニヤ３：１４〜１８')).toBeTruthy()
    expect(p4Preview.queryByText(/讃美歌後部 p\./)).toBeNull()
    expect(p4Preview.queryByText(/旧約 P\./)).toBeNull()
    expect(p4Preview.queryByText(/新約 P\./)).toBeNull()

    expect(printSheets.queryByText(/讃美歌後部 p\./)).toBeNull()
    expect(printSheets.queryByText(/旧約 P\./)).toBeNull()
    expect(printSheets.queryByText(/新約 P\./)).toBeNull()
  })

  it('旧JSONの単独文字列・本文混在文字列を非破壊で構造化フィールドへ移行し、schemaVersion 1 を受け入れ 3 を拒否する', () => {
    // 1. 単独文字列でのページ保存（schemaVersion: 1）
    const standaloneLegacy = parseBulletinJson(
      JSON.stringify({
        schemaVersion: 1,
        version: 1,
        page1: {
          responsivePsalm: '23：1〜6',
          responsivePsalmPage: '讃美歌後部 p.12',
          scripture: '詩編23：1〜6',
          scripturePage: '旧P.850',
        },
        page4: {
          nextWeek: {
            responsivePsalm: '100：1〜5',
            responsivePsalmPage: '讃美歌後部 p.45-46',
            scripture: 'ヨハネ3：16',
            scripturePage: '新約 P.125',
          },
        },
      }),
    )

    expect(standaloneLegacy.schemaVersion).toBe(CURRENT_BULLETIN_SCHEMA_VERSION)
    expect(standaloneLegacy.page1.responsivePsalm).toBe('23：1〜6')
    expect(standaloneLegacy.page1.responsivePsalmPage).toBe('12')
    expect(standaloneLegacy.page1.scripture).toBe('詩編23：1〜6')
    expect(standaloneLegacy.page1.scriptureTestament).toBe('旧約')
    expect(standaloneLegacy.page1.scripturePage).toBe('850')

    expect(standaloneLegacy.page4.nextWeek.responsivePsalm).toBe('100：1〜5')
    expect(standaloneLegacy.page4.nextWeek.responsivePsalmPage).toBe('45-46')
    expect(standaloneLegacy.page4.nextWeek.scripture).toBe('ヨハネ3：16')
    expect(standaloneLegacy.page4.nextWeek.scriptureTestament).toBe('新約')
    expect(standaloneLegacy.page4.nextWeek.scripturePage).toBe('125')

    // 2. 本文混在文字列（page1 / orderItems / page4.nextWeek）
    const inlineLegacy = mergeWithPreset({
      schemaVersion: 1,
      page1: {
        responsivePsalm: '19：8〜11（讃美歌後部 p.21）',
        scripture: 'イザヤ書55：1〜11（旧約p.1152）',
        orderItems: [
          {
            id: 'psalm',
            label: '交読詩編',
            content: '19：8〜11（讃美歌後部 p.21）',
            leader: '〃',
            stand: false,
          },
          {
            id: 'scripture',
            label: '聖書',
            content: 'イザヤ書55：1〜11（旧約p.1152）',
            leader: '司式者',
            stand: false,
          },
        ],
      },
      page4: {
        nextWeek: {
          responsivePsalm: '118：1〜14（讃美歌後部 p.33）',
          scripture: 'ローマ8：1〜11（新約 p.284）',
        },
      },
    })

    expect(inlineLegacy.schemaVersion).toBe(CURRENT_BULLETIN_SCHEMA_VERSION)
    expect(inlineLegacy.page1.responsivePsalm).toBe('19：8〜11')
    expect(inlineLegacy.page1.responsivePsalmPage).toBe('21')
    expect(inlineLegacy.page1.scripture).toBe('イザヤ書55：1〜11')
    expect(inlineLegacy.page1.scriptureTestament).toBe('旧約')
    expect(inlineLegacy.page1.scripturePage).toBe('1152')

    const psalmItem = inlineLegacy.page1.orderItems?.find(
      (it) => it.id === 'psalm',
    )
    const scriptureItem = inlineLegacy.page1.orderItems?.find(
      (it) => it.id === 'scripture',
    )
    expect(psalmItem?.content).toBe('19：8〜11')
    expect(psalmItem?.page).toBe('21')
    expect(scriptureItem?.content).toBe('イザヤ書55：1〜11')
    expect(scriptureItem?.testament).toBe('旧約')
    expect(scriptureItem?.page).toBe('1152')

    expect(inlineLegacy.page4.nextWeek.responsivePsalm).toBe('118：1〜14')
    expect(inlineLegacy.page4.nextWeek.responsivePsalmPage).toBe('33')
    expect(inlineLegacy.page4.nextWeek.scripture).toBe('ローマ8：1〜11')
    expect(inlineLegacy.page4.nextWeek.scriptureTestament).toBe('新約')
    expect(inlineLegacy.page4.nextWeek.scripturePage).toBe('284')

    // 3. 未来の schemaVersion は拒否される
    expect(() =>
      parseBulletinJson(
        JSON.stringify({
          schemaVersion: CURRENT_BULLETIN_SCHEMA_VERSION + 1,
          issueNumber: 1,
        }),
      ),
    ).toThrow(UnsupportedSchemaVersionError)
  })
})
