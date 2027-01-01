import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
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
  RegularMeetingsStyle,
} from '../types/bulletin'
import {
  DEFAULT_REGULAR_MEETINGS_COLUMNS,
  DEFAULT_REGULAR_MEETINGS_STYLE,
  estimateTextWidthEm,
  getRegularMeetingsListInlineStyle,
  isNonNumericRegularMeetingTime,
  moveRegularMeetingItem,
  normalizeRegularMeetingDayOffsetX,
  normalizeRegularMeetingNameLetterSpacing,
  normalizeRegularMeetingNameScaleX,
  normalizeRegularMeetings,
  normalizeRegularMeetingsColumns,
  normalizeRegularMeetingsStyle,
  REGULAR_MEETING_DAY_OFFSET_X_BOUNDS,
  REGULAR_MEETING_NAME_LETTER_SPACING_BOUNDS,
  REGULAR_MEETING_NAME_SCALE_X_BOUNDS,
  REGULAR_MEETINGS_ITEM_GRID_TEMPLATE,
  REGULAR_MEETINGS_STYLE_BOUNDS,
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
import { formatHalfwidthTime } from '../utils/textSanitize'

describe('4面 定例集会ボックス（下部固定枠）機能拡張・2列レイアウト・CSS Grid整列', () => {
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

  it('集会の追加・編集・個別削除ができ、0件状態も安全に表示される', () => {
    function Harness() {
      const [doc, setDoc] = useState<BulletinDocument>(() =>
        createFactorySamplePreset(),
      )
      return (
        <div>
          <Page4Editor
            doc={doc}
            expandRequest={{ sectionId: 'p4-regular-meetings', seq: 1 }}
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
    const regularSection = view
      .getByText('定例集会ボックス（下部固定枠）')
      .closest('section') as HTMLElement

    // 既定の3件が初期表示される
    expect(
      within(view.getByTestId('regular-meetings-list')).getAllByTestId(
        'regular-meetings-item',
      ),
    ).toHaveLength(3)

    // 追加ボタンで4件目を追加し、内容を編集する
    fireEvent.click(
      within(regularSection).getByRole('button', { name: '集会を追加' }),
    )
    const nameInputs = within(regularSection).getAllByPlaceholderText('集会名')
    const dayInputs =
      within(regularSection).getAllByPlaceholderText('曜日・頻度')
    const timeInputs = within(regularSection).getAllByPlaceholderText('時刻')
    expect(nameInputs).toHaveLength(4)

    fireEvent.change(nameInputs[3], { target: { value: '青年会' } })
    fireEvent.change(dayInputs[3], { target: { value: '第2日曜' } })
    fireEvent.change(timeInputs[3], { target: { value: '12:30' } })

    const itemsAfterAdd = within(
      view.getByTestId('regular-meetings-list'),
    ).getAllByTestId('regular-meetings-item')
    expect(itemsAfterAdd).toHaveLength(4)
    expect(itemsAfterAdd[3].textContent).toContain('青年会')
    expect(itemsAfterAdd[3].textContent).toContain('第2日曜')
    expect(itemsAfterAdd[3].textContent).toContain('12:30')

    // 個別削除ボタンで1件削除
    fireEvent.click(
      within(regularSection).getByRole('button', { name: '青年会を削除' }),
    )
    expect(
      within(view.getByTestId('regular-meetings-list')).getAllByTestId(
        'regular-meetings-item',
      ),
    ).toHaveLength(3)

    // 全件削除で0件案内が表示される
    for (const label of ['聖日礼拝を削除', '聖書研究・祈祷会を削除', '教会学校を削除']) {
      fireEvent.click(
        within(regularSection).getByRole('button', { name: label }),
      )
    }
    expect(
      within(regularSection).getByText(
        '定例集会がありません。「＋ 集会を追加」から追加できます。',
      ),
    ).toBeTruthy()
    expect(
      within(view.getByTestId('regular-meetings-list')).queryAllByTestId(
        'regular-meetings-item',
      ),
    ).toHaveLength(0)
  })

  it('レイアウトトグルの既定値は「1列（現行準拠）」で、「2列」切替時にプレビュー・印刷とも row-major 順の2列 Grid になる', () => {
    function Harness() {
      const [doc, setDoc] = useState<BulletinDocument>(() => {
        const d = createFactorySamplePreset()
        d.page4.regularMeetings = [
          { id: 'rm-1', name: '聖日礼拝', day: '毎日曜', time: '10:30' },
          { id: 'rm-2', name: '教会学校', day: '毎日曜', time: '9:00' },
          {
            id: 'rm-3',
            name: '聖書研究・祈祷会',
            day: '毎木曜',
            time: '13:30',
          },
          { id: 'rm-4', name: '青年会', day: '第2日曜', time: '12:30' },
        ]
        return d
      })
      return (
        <div>
          <Page4Editor
            doc={doc}
            expandRequest={{ sectionId: 'p4-regular-meetings', seq: 1 }}
            onUpdateDoc={setDoc}
            onChangeDensity={(next) =>
              setDoc((prev) => ({
                ...prev,
                density: { ...prev.density, page4: next },
              }))
            }
          />
          <div data-testid="screen-preview">
            <Page4Preview doc={doc} />
          </div>
          <PrintSheets doc={doc} />
        </div>
      )
    }

    const view = render(<Harness />)
    const layoutGroup = view.getByRole('group', { name: '定例集会レイアウト' })
    const btn1 = within(layoutGroup).getByRole('button', {
      name: '1列（現行準拠）',
    })
    const btn2 = within(layoutGroup).getByRole('button', { name: '2列' })

    expect(btn1.getAttribute('aria-pressed')).toBe('true')
    expect(btn2.getAttribute('aria-pressed')).toBe('false')

    const screenList = within(view.getByTestId('screen-preview')).getByTestId(
      'regular-meetings-list',
    )
    expect(screenList.getAttribute('data-columns')).toBe('1')
    expect(screenList.style.gridTemplateColumns).toBe('minmax(0, 1fr)')

    // 2列に切替
    fireEvent.click(btn2)
    expect(btn1.getAttribute('aria-pressed')).toBe('false')
    expect(btn2.getAttribute('aria-pressed')).toBe('true')

    const printPage4 = view.container.querySelector(
      '.print-only [data-page="page4"]',
    ) as HTMLElement
    const printList = within(printPage4).getByTestId('regular-meetings-list')

    for (const listEl of [screenList, printList]) {
      expect(listEl.getAttribute('data-columns')).toBe('2')
      expect(listEl.className).toContain('regular-meetings-list--2col')
      expect(listEl.style.gridTemplateColumns).toBe('repeat(2, minmax(0, 1fr))')
      expect(listEl.style.columnGap).toBe('4.0mm')

      // row-major（左→右）順で配置されること
      const items = within(listEl).getAllByTestId('regular-meetings-item')
      expect(items.map((el) => el.querySelector('.regular-meetings-name')?.textContent)).toEqual([
        '聖日礼拝',
        '教会学校',
        '聖書研究・祈祷会',
        '青年会',
      ])
    }
  })

  it('各項目は ・ ブレットと auto minmax(0, 1fr) auto 3.15em の固定時刻幅 Grid で、非数字時刻のみ -0.04em 補正される', () => {
    const doc = createFactorySamplePreset()
    doc.page4.regularMeetingsColumns = 2
    doc.page4.regularMeetings = [
      { id: 'rm-1', name: '礼拝', day: '日曜', time: '9:30' },
      { id: 'rm-2', name: '祈祷会', day: '第1木曜日', time: '10:30' },
      {
        id: 'rm-3',
        name: '役員会',
        day: '第2日曜',
        time: '礼拝後',
      },
      { id: 'rm-4', name: 'CS', day: '日曜', time: '9:00' },
    ]

    expect(isNonNumericRegularMeetingTime('礼拝後')).toBe(true)
    expect(isNonNumericRegularMeetingTime('10:30')).toBe(false)
    expect(isNonNumericRegularMeetingTime('')).toBe(false)

    const preview = render(<Page4Preview doc={doc} />)
    const printView = render(<PrintSheets doc={doc} />)

    const previewItems = within(preview.container).getAllByTestId(
      'regular-meetings-item',
    )
    const printPage4 = printView.container.querySelector(
      '.print-only [data-page="page4"]',
    ) as HTMLElement
    const printItems = within(printPage4).getAllByTestId('regular-meetings-item')

    for (const items of [previewItems, printItems]) {
      expect(items).toHaveLength(4)
      items.forEach((item, idx) => {
        expect(item.style.gridTemplateColumns).toBe(
          REGULAR_MEETINGS_ITEM_GRID_TEMPLATE,
        )
        const bullet = item.querySelector('.regular-meetings-bullet')
        const name = item.querySelector('.regular-meetings-name')
        const timeInner = item.querySelector(
          '.regular-meetings-time-inner',
        ) as HTMLElement

        expect(bullet?.textContent?.trim()).toBe('・')
        expect(name?.textContent).toBe(doc.page4.regularMeetings[idx].name)
        expect(timeInner.textContent).toBe(
          formatHalfwidthTime(doc.page4.regularMeetings[idx].time),
        )
        // 非数字時刻（「礼拝後」）のみ -0.040em の字間補正が付く
        if (idx === 2) {
          expect(timeInner.style.letterSpacing).toBe('-0.040em')
        } else {
          expect(timeInner.style.letterSpacing).toBe('')
        }
      })
    }

    // ヘルパー関数の戻り値検証
    const style2col = getRegularMeetingsListInlineStyle(
      {
        fontSizeOffsetPt: -1.5,
        letterSpacingEm: -0.03,
        lineHeightOffset: 0.12,
        columnGapMm: 6.5,
        dayOffsetX: 0,
      },
      2,
    )
    expect(style2col).toEqual({
      gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
      fontSize: 'calc(1em - 1.5pt)',
      letterSpacing: '-0.030em',
      lineHeight:
        'calc(var(--block-lh-regularMeetings, var(--page-line-height, 1.32)) + 0.12)',
      columnGap: '6.5mm',
    })
  })

  it('⚙️ 微調整パネルの4スライダー・列間隔活性制御・リセット・デフォルト保存・標準に戻すが動作する', () => {
    const view = render(<App />)
    const pageNav = view.getByRole('navigation', { name: '編集ページ切替' })
    fireEvent.click(within(pageNav).getByRole('button', { name: /裏表紙/ }))

    // プレビューの「定例集会」ブロックをクリックして該当セクションを展開・表示する
    const previewBox = view.container.querySelector(
      '.preview-pane [data-page="page4"]',
    ) as HTMLElement
    fireEvent.click(
      within(previewBox).getByTitle('クリックして「定例集会」を編集'),
    )

    const regularSection = view
      .getByText('定例集会ボックス（下部固定枠）')
      .closest('section') as HTMLElement
    const toggleBtn = within(regularSection).getByTitle(
      '定例集会ボックスの文字サイズ・字間・行間・列間隔を微調整',
    )
    fireEvent.click(toggleBtn)

    const heading = within(regularSection).getByText(
      '定例集会リストの調整（文字・字間・行間・列間隔）',
    )
    const card = heading.closest('.rounded-md') as HTMLElement

    const fontSlider = within(card).getByLabelText(
      /^フォントサイズ/,
    ) as HTMLInputElement
    const letterSlider = within(card).getByLabelText(/^字間/) as HTMLInputElement
    const lineSlider = within(card).getByLabelText(/^行間/) as HTMLInputElement
    const gapSlider = within(card).getByLabelText(/^列間隔/) as HTMLInputElement
    const dayOffsetSlider = within(card).getByLabelText(
      /^曜日位置（X）/,
    ) as HTMLInputElement
    const resetBtn = within(card).getByRole('button', {
      name: 'リセット',
    }) as HTMLButtonElement

    // bounds 確認
    expect(fontSlider.min).toBe(
      String(REGULAR_MEETINGS_STYLE_BOUNDS.fontSizeOffsetPt.min),
    )
    expect(fontSlider.max).toBe(
      String(REGULAR_MEETINGS_STYLE_BOUNDS.fontSizeOffsetPt.max),
    )
    expect(letterSlider.min).toBe(
      String(REGULAR_MEETINGS_STYLE_BOUNDS.letterSpacingEm.min),
    )
    expect(letterSlider.max).toBe(
      String(REGULAR_MEETINGS_STYLE_BOUNDS.letterSpacingEm.max),
    )
    expect(lineSlider.min).toBe(
      String(REGULAR_MEETINGS_STYLE_BOUNDS.lineHeightOffset.min),
    )
    expect(lineSlider.max).toBe(
      String(REGULAR_MEETINGS_STYLE_BOUNDS.lineHeightOffset.max),
    )
    expect(gapSlider.min).toBe(
      String(REGULAR_MEETINGS_STYLE_BOUNDS.columnGapMm.min),
    )
    expect(gapSlider.max).toBe(
      String(REGULAR_MEETINGS_STYLE_BOUNDS.columnGapMm.max),
    )
    expect(dayOffsetSlider.min).toBe(
      String(REGULAR_MEETINGS_STYLE_BOUNDS.dayOffsetX.min),
    )
    expect(dayOffsetSlider.max).toBe(
      String(REGULAR_MEETINGS_STYLE_BOUNDS.dayOffsetX.max),
    )
    expect(dayOffsetSlider.step).toBe(
      String(REGULAR_MEETINGS_STYLE_BOUNDS.dayOffsetX.step),
    )

    // 1列時は列間隔スライダーが disabled
    expect(gapSlider.disabled).toBe(true)
    expect(resetBtn.disabled).toBe(true)

    // 2列に切替えると列間隔スライダーが有効になる
    fireEvent.click(
      within(regularSection).getByRole('button', { name: '2列' }),
    )
    expect(gapSlider.disabled).toBe(false)

    fireEvent.change(fontSlider, { target: { value: '-1.5' } })
    fireEvent.change(letterSlider, { target: { value: '-0.03' } })
    fireEvent.change(lineSlider, { target: { value: '-0.1' } })
    fireEvent.change(gapSlider, { target: { value: '6.5' } })
    fireEvent.change(dayOffsetSlider, { target: { value: '1.2' } })

    expect(resetBtn.disabled).toBe(false)
    expect(
      toggleBtn.querySelector('span[title="標準値から微調整中"]'),
    ).not.toBeNull()

    const previewPage4 = view.container.querySelector(
      '.preview-pane [data-page="page4"]',
    ) as HTMLElement
    const printPage4 = view.container.querySelector(
      '.print-only [data-page="page4"]',
    ) as HTMLElement
    for (const pageEl of [previewPage4, printPage4]) {
      const listEl = within(pageEl).getByTestId('regular-meetings-list')
      expect(listEl.style.fontSize).toContain('calc(')
      expect(listEl.style.letterSpacing).toBe('-0.030em')
      expect(listEl.style.lineHeight).toContain('calc(')
      expect(listEl.style.columnGap).toBe('6.5mm')
      const dayInners = pageEl.querySelectorAll('.regular-meetings-day-inner')
      dayInners.forEach((el) => {
        const htmlEl = el as HTMLElement
        expect(htmlEl.style.transformOrigin).toBe('right center')
        expect(htmlEl.style.transform).toBe('translateX(1.2mm)')
      })
    }

    // リセットで既定値へ戻る（未保存時は 1列 へも戻るため、保存テスト用に再び 2列 を選択）
    fireEvent.click(resetBtn)
    expect(resetBtn.disabled).toBe(true)
    expect(gapSlider.disabled).toBe(true)
    expect(
      toggleBtn.querySelector('span[title="標準値から微調整中"]'),
    ).toBeNull()

    // 再度変更してデフォルト保存
    fireEvent.click(
      within(regularSection).getByRole('button', { name: '2列' }),
    )
    fireEvent.change(fontSlider, { target: { value: '-1.0' } })
    fireEvent.change(letterSlider, { target: { value: '-0.02' } })
    fireEvent.change(lineSlider, { target: { value: '-0.06' } })
    fireEvent.change(gapSlider, { target: { value: '5.5' } })
    fireEvent.change(dayOffsetSlider, { target: { value: '-0.8' } })

    fireEvent.click(within(card).getByRole('button', { name: 'デフォルト保存' }))
    expect(within(card).getByText('保存完了 ✓')).toBeTruthy()
    expect(within(card).getByText('基準設定済')).toBeTruthy()
    expect(loadCustomDefaults().regularMeetingsStyle).toEqual({
      fontSizeOffsetPt: -1,
      letterSpacingEm: -0.02,
      lineHeightOffset: -0.06,
      columnGapMm: 5.5,
      dayOffsetX: -0.8,
    })

    // 一時変更後、ページ調整の「標準に戻す」で保存済みデフォルト値へ戻る
    fireEvent.change(fontSlider, { target: { value: '1.0' } })
    fireEvent.change(dayOffsetSlider, { target: { value: '2.0' } })
    const page4Panel = card.closest('.h-full') as HTMLElement
    fireEvent.click(
      within(page4Panel).getByTitle(
        'ページ全体の基準文字サイズ・行間・間隔を調整',
      ),
    )
    fireEvent.click(within(page4Panel).getByRole('button', { name: '標準に戻す' }))
    expect(fontSlider.value).toBe('-1')
    expect(dayOffsetSlider.value).toBe('-0.8')

    // 再マウント後も保存済みデフォルト値が反映される
    cleanup()
    sessionStorage.clear()
    const reloaded = render(<App />)
    const reloadedNav = reloaded.getByRole('navigation', {
      name: '編集ページ切替',
    })
    fireEvent.click(within(reloadedNav).getByRole('button', { name: /裏表紙/ }))
    const reloadedList = within(
      reloaded.container.querySelector(
        '.print-only [data-page="page4"]',
      ) as HTMLElement,
    ).getByTestId('regular-meetings-list')
    expect(reloadedList.style.letterSpacing).toBe('-0.020em')
    expect(createSamplePreset().page4.regularMeetingsStyle).toEqual({
      fontSizeOffsetPt: -1,
      letterSpacingEm: -0.02,
      lineHeightOffset: -0.06,
      columnGapMm: 5.5,
      dayOffsetX: -0.8,
    })
  })

  it('JSON保存・復元、旧JSON互換、空配列保持、範囲外クランプ、破損localStorage回復が安全に動作する', () => {
    const doc = createFactorySamplePreset()
    doc.page4.regularMeetings = [
      ...doc.page4.regularMeetings,
      { id: 'rm-4', name: '青年会', day: '第2日曜', time: '12:30' },
    ]
    doc.page4.regularMeetingsColumns = 2
    doc.page4.regularMeetingsStyle = {
      fontSizeOffsetPt: -1.2,
      letterSpacingEm: -0.04,
      lineHeightOffset: 0.08,
      columnGapMm: 6.0,
      dayOffsetX: 1.5,
    }

    const reparsed = parseBulletinJson(serializeBulletinJson(doc))
    expect(reparsed.page4.regularMeetings).toHaveLength(4)
    expect(reparsed.page4.regularMeetingsColumns).toBe(2)
    expect(reparsed.page4.regularMeetingsStyle).toEqual({
      fontSizeOffsetPt: -1.2,
      letterSpacingEm: -0.04,
      lineHeightOffset: 0.08,
      columnGapMm: 6.0,
      dayOffsetX: 1.5,
    })

    // 欠落フィールドのある旧JSONは既定値・既存3件に正規化される
    const legacy = mergeWithPreset({
      page4: {
        nextWeek: { dateLabel: '1月10日' },
      },
    })
    expect(legacy.page4.regularMeetings).toHaveLength(3)
    expect(legacy.page4.regularMeetingsColumns).toBe(
      DEFAULT_REGULAR_MEETINGS_COLUMNS,
    )
    expect(legacy.page4.regularMeetingsStyle).toEqual(
      DEFAULT_REGULAR_MEETINGS_STYLE,
    )

    // 意図的な空配列はそのまま保持される
    const emptyList = mergeWithPreset({
      page4: {
        regularMeetings: [],
      },
    })
    expect(emptyList.page4.regularMeetings).toEqual([])

    // 範囲外値はクランプされる
    const clamped = mergeWithPreset({
      page4: {
        regularMeetingsColumns: 9 as unknown as 1 | 2,
        regularMeetingsStyle: {
          fontSizeOffsetPt: -20,
          letterSpacingEm: 5,
          lineHeightOffset: 9,
          columnGapMm: 0.1,
          dayOffsetX: 9,
        } as RegularMeetingsStyle,
      },
    })
    expect(clamped.page4.regularMeetingsColumns).toBe(1)
    expect(clamped.page4.regularMeetingsStyle).toEqual({
      fontSizeOffsetPt: -3.5,
      letterSpacingEm: 0.1,
      lineHeightOffset: 0.5,
      columnGapMm: 1.0,
      dayOffsetX: 3.0,
    })

    // 個別正規化ヘルパーの安全性確認
    expect(normalizeRegularMeetingsColumns(2)).toBe(2)
    expect(normalizeRegularMeetingsColumns('2')).toBe(2)
    expect(normalizeRegularMeetingsColumns('1')).toBe(1)
    expect(normalizeRegularMeetingsColumns('invalid')).toBe(1)
    expect(normalizeRegularMeetingsStyle(null)).toEqual(
      DEFAULT_REGULAR_MEETINGS_STYLE,
    )
    expect(
      normalizeRegularMeetings([{ name: '臨時集会' }], []),
    ).toEqual([
      {
        id: 'rm-1',
        name: '臨時集会',
        day: '',
        time: '',
        nameLetterSpacing: 0,
        nameScaleX: 100,
        dayLetterSpacing: 0,
        dayScaleX: 100,
        dayOffsetX: 0,
        timeLetterSpacing: 0,
        timeScaleX: 100,
      },
    ])
    expect(normalizeRegularMeetingNameLetterSpacing(undefined)).toBe(0)
    expect(normalizeRegularMeetingNameLetterSpacing(Number.NaN)).toBe(0)
    expect(normalizeRegularMeetingNameLetterSpacing(-1)).toBe(-0.15)
    expect(normalizeRegularMeetingNameLetterSpacing(2)).toBe(0.3)
    expect(normalizeRegularMeetingNameLetterSpacing(-0)).toBe(0)
    expect(normalizeRegularMeetingNameScaleX(undefined)).toBe(100)
    expect(normalizeRegularMeetingNameScaleX(Number.NaN)).toBe(100)
    expect(normalizeRegularMeetingNameScaleX(10)).toBe(65)
    expect(normalizeRegularMeetingNameScaleX(200)).toBe(110)
    expect(normalizeRegularMeetingNameScaleX(87.6)).toBe(88)
    expect(normalizeRegularMeetingDayOffsetX(undefined)).toBe(0)
    expect(normalizeRegularMeetingDayOffsetX(Number.NaN)).toBe(0)
    expect(normalizeRegularMeetingDayOffsetX(-9)).toBe(-3.0)
    expect(normalizeRegularMeetingDayOffsetX(9)).toBe(3.0)
    expect(normalizeRegularMeetingDayOffsetX(-0)).toBe(0)

    // 破損 / 範囲外 localStorage のサニタイズ確認（dayOffsetX欠落の旧保存値も維持）
    localStorage.setItem(
      CUSTOM_DEFAULTS_STORAGE_KEY,
      JSON.stringify({
        version: 1,
        regularMeetingsStyle: {
          fontSizeOffsetPt: -1,
          letterSpacingEm: -0.02,
          lineHeightOffset: 0,
          columnGapMm: 4.5,
        },
      }),
    )
    expect(loadCustomDefaults().regularMeetingsStyle).toEqual({
      fontSizeOffsetPt: -1,
      letterSpacingEm: -0.02,
      lineHeightOffset: 0,
      columnGapMm: 4.5,
      dayOffsetX: 0,
    })

    saveCustomDefaults({
      version: 1,
      regularMeetingsStyle: {
        fontSizeOffsetPt: 99,
        letterSpacingEm: -99,
        lineHeightOffset: -99,
        columnGapMm: 99,
        dayOffsetX: -99,
      },
    })
    expect(loadCustomDefaults().regularMeetingsStyle).toEqual({
      fontSizeOffsetPt: 2.0,
      letterSpacingEm: -0.1,
      lineHeightOffset: -0.3,
      columnGapMm: 12.0,
      dayOffsetX: -3.0,
    })

    localStorage.setItem(
      CUSTOM_DEFAULTS_STORAGE_KEY,
      JSON.stringify({ version: 1, regularMeetingsStyle: 'corrupted' }),
    )
    expect(loadCustomDefaults().regularMeetingsStyle).toBeUndefined()
  })

  it('次週へ繰越では追加した定例集会・2列設定が維持され、スタイルは未保存時に現在値・保存済み時は保存デフォルト値を適用する', () => {
    const doc = createFactorySamplePreset()
    doc.page4.regularMeetings = [
      ...doc.page4.regularMeetings,
      { id: 'rm-4', name: '青年会', day: '第2日曜', time: '12:30' },
    ]
    doc.page4.regularMeetingsColumns = 2
    doc.page4.regularMeetingsStyle = {
      fontSizeOffsetPt: -1.4,
      letterSpacingEm: -0.02,
      lineHeightOffset: -0.04,
      columnGapMm: 5.0,
      dayOffsetX: 0.6,
    }

    const carriedWithoutDefault = carryOverToNextWeek(doc, { version: 1 })
    expect(carriedWithoutDefault.page4.regularMeetings).toHaveLength(4)
    expect(carriedWithoutDefault.page4.regularMeetingsColumns).toBe(2)
    expect(carriedWithoutDefault.page4.regularMeetingsStyle).toEqual({
      fontSizeOffsetPt: -1.4,
      letterSpacingEm: -0.02,
      lineHeightOffset: -0.04,
      columnGapMm: 5.0,
      dayOffsetX: 0.6,
    })

    const custom: CustomDefaultsStore = {
      version: 1,
      regularMeetingsStyle: {
        fontSizeOffsetPt: -0.8,
        letterSpacingEm: -0.01,
        lineHeightOffset: 0,
        columnGapMm: 4.5,
        dayOffsetX: -0.5,
      },
    }
    const carriedWithDefault = carryOverToNextWeek(doc, custom)
    expect(carriedWithDefault.page4.regularMeetings).toHaveLength(4)
    expect(carriedWithDefault.page4.regularMeetingsColumns).toBe(2)
    expect(carriedWithDefault.page4.regularMeetingsStyle).toEqual({
      fontSizeOffsetPt: -0.8,
      letterSpacingEm: -0.01,
      lineHeightOffset: 0,
      columnGapMm: 4.5,
      dayOffsetX: -0.5,
    })
  })

  it('時刻は全角入力でも半角（10:30 / 9:30）で正規化出力され、2列モード8.5ptでも主要項目が1行幅に収まる', () => {
    expect(formatHalfwidthTime('１０：３０')).toBe('10:30')
    expect(formatHalfwidthTime('９：３０')).toBe('9:30')
    expect(formatHalfwidthTime('10:30')).toBe('10:30')

    const doc = createFactorySamplePreset()
    doc.page4.regularMeetingsColumns = 2
    doc.page4.regularMeetingsStyle = {
      fontSizeOffsetPt: -2.5, // 11.0pt - 2.5pt = 8.5pt
      letterSpacingEm: 0,
      lineHeightOffset: 0,
      columnGapMm: 4.0,
      dayOffsetX: 0,
    }
    doc.page4.regularMeetings = [
      { id: 'rm-1', name: '聖日礼拝', day: '毎日曜日', time: '１０：３０' },
      { id: 'rm-2', name: '教会学校', day: '毎日曜日', time: '９：３０' },
      {
        id: 'rm-3',
        name: '聖書研究・祈祷会',
        day: '毎木曜日',
        time: '13:30',
      },
      { id: 'rm-4', name: '青年会', day: '第２日曜', time: '１２：３０' },
    ]

    const preview = render(<Page4Preview doc={doc} />)
    const printView = render(<PrintSheets doc={doc} />)
    const printPage4 = printView.container.querySelector(
      '.print-only [data-page="page4"]',
    ) as HTMLElement

    for (const root of [preview.container, printPage4]) {
      const timeCells = Array.from(
        root.querySelectorAll('.regular-meetings-time'),
      )
      expect(timeCells.map((el) => el.textContent)).toEqual([
        '10:30',
        '9:30',
        '13:30',
        '12:30',
      ])
    }

    // A5内寸(148.5 - 22 = 126.5mm) - 枠余白(px-2.5 = ~5.3mm) - ラベル枠(~11mm) - gap(~2.6mm) - 列間(4mm)
    const twoColTotalMm = 126.5 - 5.3 - 11.0 - 2.6 - 4.0
    const singleColWidthPt = (twoColTotalMm / 2) * (72 / 25.4)
    const availableEmAt8_5pt = singleColWidthPt / 8.5
    const longestItemEm =
      1.0 + // ●
      0.25 +
      estimateTextWidthEm('聖書研究・祈祷会') +
      0.25 +
      estimateTextWidthEm('毎木曜日') +
      0.15 +
      0.25 +
      estimateTextWidthEm('13:30') +
      0.15
    expect(longestItemEm).toBeLessThanOrEqual(availableEmAt8_5pt)
  })

  it('↑/↓ボタンで定例集会の順序を変更でき、先頭↑/末尾↓の無効化・プレビュー/印刷・保存・繰越に反映される', () => {
    expect(
      moveRegularMeetingItem(
        [
          { id: 'a', name: 'A', day: '', time: '' },
          { id: 'b', name: 'B', day: '', time: '' },
        ],
        0,
        -1,
      ).map((r) => r.id),
    ).toEqual(['a', 'b'])

    let latestDoc: BulletinDocument | null = null
    function Harness() {
      const [doc, setDoc] = useState<BulletinDocument>(() => {
        const d = createFactorySamplePreset()
        d.page4.regularMeetingsColumns = 2
        return d
      })
      latestDoc = doc
      return (
        <div>
          <Page4Editor
            doc={doc}
            expandRequest={{ sectionId: 'p4-regular-meetings', seq: 1 }}
            onUpdateDoc={setDoc}
            onChangeDensity={(next) =>
              setDoc((prev) => ({
                ...prev,
                density: { ...prev.density, page4: next },
              }))
            }
          />
          <div data-testid="screen-preview">
            <Page4Preview doc={doc} />
          </div>
          <PrintSheets doc={doc} />
        </div>
      )
    }

    const view = render(<Harness />)
    const regularSection = view
      .getByText('定例集会ボックス（下部固定枠）')
      .closest('section') as HTMLElement

    // 初期順: 聖日礼拝(0), 聖書研究・祈祷会(1), 教会学校(2)
    const firstUpBtn = within(regularSection).getByRole('button', {
      name: '聖日礼拝を上に移動',
    }) as HTMLButtonElement
    const lastDownBtn = within(regularSection).getByRole('button', {
      name: '教会学校を下に移動',
    }) as HTMLButtonElement
    expect(firstUpBtn.disabled).toBe(true)
    expect(lastDownBtn.disabled).toBe(true)

    // 「教会学校」を1つ上へ移動 -> [聖日礼拝, 教会学校, 聖書研究・祈祷会]
    fireEvent.click(
      within(regularSection).getByRole('button', {
        name: '教会学校を上に移動',
      }),
    )

    const getRenderedNames = (root: HTMLElement) =>
      Array.from(root.querySelectorAll('.regular-meetings-name')).map(
        (el) => el.textContent,
      )

    const screenPreview = view.getByTestId('screen-preview')
    const printPage4 = view.container.querySelector(
      '.print-only [data-page="page4"]',
    ) as HTMLElement

    expect(getRenderedNames(screenPreview)).toEqual([
      '聖日礼拝',
      '教会学校',
      '聖書研究・祈祷会',
    ])
    expect(getRenderedNames(printPage4)).toEqual([
      '聖日礼拝',
      '教会学校',
      '聖書研究・祈祷会',
    ])

    // 新しい末尾「聖書研究・祈祷会」の↓が無効、教会学校の↓が有効になっている
    expect(
      (
        within(regularSection).getByRole('button', {
          name: '聖書研究・祈祷会を下に移動',
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true)
    expect(
      (
        within(regularSection).getByRole('button', {
          name: '教会学校を下に移動',
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(false)

    // 「教会学校」をさらにもう1つ上へ -> 先頭になり↑が無効になる
    fireEvent.click(
      within(regularSection).getByRole('button', {
        name: '教会学校を上に移動',
      }),
    )
    expect(getRenderedNames(screenPreview)).toEqual([
      '教会学校',
      '聖日礼拝',
      '聖書研究・祈祷会',
    ])
    expect(
      (
        within(regularSection).getByRole('button', {
          name: '教会学校を上に移動',
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true)

    // JSON保存・復元および次週へ繰越でも変更後の順序が保持される
    expect(latestDoc).not.toBeNull()
    const reparsed = parseBulletinJson(serializeBulletinJson(latestDoc!))
    expect(reparsed.page4.regularMeetings.map((r) => r.name)).toEqual([
      '教会学校',
      '聖日礼拝',
      '聖書研究・祈祷会',
    ])

    const carried = carryOverToNextWeek(latestDoc!, { version: 1 })
    expect(carried.page4.regularMeetings.map((r) => r.name)).toEqual([
      '教会学校',
      '聖日礼拝',
      '聖書研究・祈祷会',
    ])
  })

  it('各項目は⚙️ボタンで折りたたみ可能な個別調整パネル（集会名・曜日・時刻）を持ち、1列/2列・印刷・保存・繰越に反映される', () => {
    let latestDoc: BulletinDocument | null = null
    function Harness() {
      const [doc, setDoc] = useState<BulletinDocument>(() => {
        const d = createFactorySamplePreset()
        d.page4.regularMeetingsColumns = 2
        d.page4.regularMeetingsStyle = {
          fontSizeOffsetPt: -2.7, // 11.0pt - 2.7pt = 8.3pt
          letterSpacingEm: -0.02,
          lineHeightOffset: 0,
          columnGapMm: 4.0,
          dayOffsetX: 0.5,
        }
        d.page4.regularMeetings = [
          { id: 'rm-1', name: '聖日礼拝', day: '毎日曜', time: '10:30' },
          { id: 'rm-2', name: '教会学校', day: '毎日曜', time: '9:00' },
          {
            id: 'rm-3',
            name: '聖書に親しむ集い',
            day: '毎木曜',
            time: '13:30',
          },
          { id: 'rm-4', name: 'コーヒータイム', day: '第1日曜', time: '礼拝後' },
          { id: 'rm-5', name: '祈祷会', day: '毎水曜', time: '19:00' },
          { id: 'rm-6', name: '青年会', day: '第2日曜', time: '礼拝後' },
          { id: 'rm-7', name: '婦人会', day: '第3日曜', time: '礼拝後' },
          { id: 'rm-8', name: '壮年会', day: '第4日曜', time: '礼拝後' },
        ]
        return d
      })
      latestDoc = doc
      return (
        <div>
          <Page4Editor
            doc={doc}
            expandRequest={{ sectionId: 'p4-regular-meetings', seq: 1 }}
            onUpdateDoc={setDoc}
            onChangeDensity={(next) =>
              setDoc((prev) => ({
                ...prev,
                density: { ...prev.density, page4: next },
              }))
            }
          />
          <div data-testid="screen-preview">
            <Page4Preview doc={doc} />
          </div>
          <PrintSheets doc={doc} />
        </div>
      )
    }

    const view = render(<Harness />)
    const regularSection = view
      .getByText('定例集会ボックス（下部固定枠）')
      .closest('section') as HTMLElement

    // 初期状態では個別調整パネルは折りたたまれている
    expect(
      within(regularSection).queryByLabelText('聖書に親しむ集いの集会名字間'),
    ).toBeNull()
    expect(
      within(regularSection).queryByLabelText('コーヒータイムの時刻横幅'),
    ).toBeNull()

    const bibleToggle = within(regularSection).getByRole('button', {
      name: '聖書に親しむ集いの個別調整を開く',
    })
    const coffeeToggle = within(regularSection).getByRole('button', {
      name: 'コーヒータイムの個別調整を開く',
    })
    expect(bibleToggle.getAttribute('aria-expanded')).toBe('false')
    expect(bibleToggle.getAttribute('data-modified')).toBe('false')

    // 対象2項目の⚙️パネルを開く
    fireEvent.click(bibleToggle)
    fireEvent.click(coffeeToggle)
    expect(bibleToggle.getAttribute('aria-expanded')).toBe('true')

    // 1) 集会名: 字間・横幅
    const nameLsSlider = within(regularSection).getByLabelText(
      '聖書に親しむ集いの集会名字間',
    ) as HTMLInputElement
    const nameScaleSlider = within(regularSection).getByLabelText(
      '聖書に親しむ集いの集会名横幅',
    ) as HTMLInputElement
    // 2) 曜日・頻度: 字間・横幅・X位置
    const dayLsSlider = within(regularSection).getByLabelText(
      '聖書に親しむ集いの曜日字間',
    ) as HTMLInputElement
    const dayScaleSlider = within(regularSection).getByLabelText(
      '聖書に親しむ集いの曜日横幅',
    ) as HTMLInputElement
    const dayOffsetSlider = within(regularSection).getByLabelText(
      '聖書に親しむ集いの曜日X位置',
    ) as HTMLInputElement
    // 3) 時刻: 字間・横幅（「礼拝後」の項目）
    const timeLsSlider = within(regularSection).getByLabelText(
      'コーヒータイムの時刻字間',
    ) as HTMLInputElement
    const timeScaleSlider = within(regularSection).getByLabelText(
      'コーヒータイムの時刻横幅',
    ) as HTMLInputElement

    expect(dayOffsetSlider.min).toBe(
      String(REGULAR_MEETING_DAY_OFFSET_X_BOUNDS.min),
    )
    expect(dayOffsetSlider.max).toBe(
      String(REGULAR_MEETING_DAY_OFFSET_X_BOUNDS.max),
    )
    expect(nameScaleSlider.min).toBe(
      String(REGULAR_MEETING_NAME_SCALE_X_BOUNDS.min),
    )
    expect(nameScaleSlider.max).toBe(
      String(REGULAR_MEETING_NAME_SCALE_X_BOUNDS.max),
    )
    expect(nameLsSlider.min).toBe(
      String(REGULAR_MEETING_NAME_LETTER_SPACING_BOUNDS.min),
    )
    expect(nameLsSlider.max).toBe(
      String(REGULAR_MEETING_NAME_LETTER_SPACING_BOUNDS.max),
    )

    fireEvent.change(nameLsSlider, { target: { value: '-0.03' } })
    fireEvent.change(nameScaleSlider, { target: { value: '85' } })
    fireEvent.change(dayLsSlider, { target: { value: '-0.02' } })
    fireEvent.change(dayScaleSlider, { target: { value: '90' } })
    fireEvent.change(dayOffsetSlider, { target: { value: '1.0' } })
    fireEvent.change(timeLsSlider, { target: { value: '-0.02' } })
    fireEvent.change(timeScaleSlider, { target: { value: '85' } })

    expect(bibleToggle.getAttribute('data-modified')).toBe('true')
    expect(coffeeToggle.getAttribute('data-modified')).toBe('true')
    expect(
      within(regularSection).getByTestId('regular-meeting-name-ls-rm-3')
        .textContent,
    ).toBe('-0.03em')
    expect(
      within(regularSection).getByTestId('regular-meeting-day-offset-rm-3')
        .textContent,
    ).toBe('+1.0mm')
    expect(
      within(regularSection).getByTestId('regular-meeting-time-scale-rm-4')
        .textContent,
    ).toBe('85%')

    const verifyRenderedStyles = () => {
      const screenPreview = view.getByTestId('screen-preview')
      const printPage4 = view.container.querySelector(
        '.print-only [data-page="page4"]',
      ) as HTMLElement

      for (const root of [screenPreview, printPage4]) {
        const items = within(root).getAllByTestId('regular-meetings-item')
        expect(items).toHaveLength(8)

        // idx 2: 聖書に親しむ集い
        const nameWrap = items[2].querySelector(
          '.regular-meetings-name',
        ) as HTMLElement
        const nameInner = items[2].querySelector(
          '.regular-meetings-name-inner',
        ) as HTMLElement
        const dayInner = items[2].querySelector(
          '.regular-meetings-day-inner',
        ) as HTMLElement
        expect(nameWrap.className).toContain('regular-meetings-name--scaled')
        expect(nameInner.style.transformOrigin).toBe('left center')
        expect(nameInner.style.transform).toBe('scaleX(0.8500)')
        expect(nameInner.style.letterSpacing).toBe('-0.050em')
        // 全体 dayOffsetX(0.5) + 個別 dayOffsetX(1.0) = 1.5mm、translateX 先・scaleX 後
        expect(dayInner.style.transformOrigin).toBe('right center')
        expect(dayInner.style.transform).toBe(
          'translateX(1.5mm) scaleX(0.9000)',
        )
        expect(dayInner.style.letterSpacing).toBe('-0.040em')

        // idx 3: コーヒータイム（「礼拝後」: 非数字補正 -0.04 + 全体 -0.02 + 個別 -0.02 = -0.080em）
        const timeInner = items[3].querySelector(
          '.regular-meetings-time-inner',
        ) as HTMLElement
        expect(timeInner.style.transformOrigin).toBe('right center')
        expect(timeInner.style.transform).toBe('scaleX(0.8500)')
        expect(timeInner.style.letterSpacing).toBe('-0.080em')
        expect(timeInner.style.whiteSpace).toBe('nowrap')

        // 他行の曜日は全体 dayOffsetX(0.5mm) のみ適用される
        const otherDayInner = items[0].querySelector(
          '.regular-meetings-day-inner',
        ) as HTMLElement
        expect(otherDayInner.style.transform).toBe('translateX(0.5mm)')
        expect(otherDayInner.style.transformOrigin).toBe('right center')
      }
    }

    // 2列モードおよび1列モードの両方でプレビュー・印刷ともに同一反映される
    verifyRenderedStyles()
    fireEvent.click(
      within(regularSection).getByRole('button', { name: '1列（現行準拠）' }),
    )
    verifyRenderedStyles()

    // JSON 保存・復元および次週へ繰越でも全7個別フィールド＋全体 dayOffsetX が保持される
    const reparsed = parseBulletinJson(serializeBulletinJson(latestDoc!))
    expect(reparsed.page4.regularMeetingsStyle.dayOffsetX).toBe(0.5)
    expect(reparsed.page4.regularMeetings[2]).toMatchObject({
      nameLetterSpacing: -0.03,
      nameScaleX: 85,
      dayLetterSpacing: -0.02,
      dayScaleX: 90,
      dayOffsetX: 1.0,
    })
    expect(reparsed.page4.regularMeetings[3]).toMatchObject({
      timeLetterSpacing: -0.02,
      timeScaleX: 85,
    })

    const carried = carryOverToNextWeek(latestDoc!, { version: 1 })
    expect(carried.page4.regularMeetingsStyle.dayOffsetX).toBe(0.5)
    expect(carried.page4.regularMeetings[2]).toMatchObject({
      nameLetterSpacing: -0.03,
      nameScaleX: 85,
      dayLetterSpacing: -0.02,
      dayScaleX: 90,
      dayOffsetX: 1.0,
    })
    expect(carried.page4.regularMeetings[3]).toMatchObject({
      timeLetterSpacing: -0.02,
      timeScaleX: 85,
    })

    // 「戻す」ボタンで対象項目の全7フィールドが一括リセットされ、⚙️バッジが解除される
    fireEvent.click(
      within(regularSection).getByRole('button', {
        name: '聖書に親しむ集いの個別調整をリセット',
      }),
    )
    expect(bibleToggle.getAttribute('data-modified')).toBe('false')
    expect(
      within(regularSection).getByTestId('regular-meeting-name-ls-rm-3')
        .textContent,
    ).toBe('0.00em')
    expect(
      within(regularSection).getByTestId('regular-meeting-name-scale-rm-3')
        .textContent,
    ).toBe('100%')
    expect(
      within(regularSection).getByTestId('regular-meeting-day-offset-rm-3')
        .textContent,
    ).toBe('0.0mm')
  })

  it('デフォルト保存でレイアウト・全体数値・各項目個別調整値・構成一覧が永続化され、リセット/戻す/再読込/繰越で基準復元される', () => {
    const view = render(<App />)
    const pageNav = view.getByRole('navigation', { name: '編集ページ切替' })
    fireEvent.click(within(pageNav).getByRole('button', { name: /裏表紙/ }))

    const previewBox = view.container.querySelector(
      '.preview-pane [data-page="page4"]',
    ) as HTMLElement
    fireEvent.click(
      within(previewBox).getByTitle('クリックして「定例集会」を編集'),
    )

    const regularSection = view
      .getByText('定例集会ボックス（下部固定枠）')
      .closest('section') as HTMLElement

    // 上段の「定例集会リストの調整」パネルを開く
    fireEvent.click(
      within(regularSection).getByTitle(
        '定例集会ボックスの文字サイズ・字間・行間・列間隔を微調整',
      ),
    )
    const tuningCard = within(regularSection)
      .getByText('定例集会リストの調整（文字・字間・行間・列間隔）')
      .closest('.rounded-md') as HTMLElement

    // レイアウト設定を変更: 2列 / 上部 / 縦書き
    fireEvent.click(within(regularSection).getByRole('button', { name: '2列' }))
    fireEvent.click(
      within(regularSection).getByRole('button', { name: '上部' }),
    )
    fireEvent.click(
      within(regularSection).getByRole('button', { name: '縦書き' }),
    )

    // 全体数値を変更
    fireEvent.change(within(tuningCard).getByLabelText(/^フォントサイズ/), {
      target: { value: '-2.5' },
    })
    fireEvent.change(within(tuningCard).getByLabelText(/^字間/), {
      target: { value: '-0.02' },
    })
    fireEvent.change(within(tuningCard).getByLabelText(/^列間隔/), {
      target: { value: '5.5' },
    })
    fireEvent.change(within(tuningCard).getByLabelText(/^曜日位置（X）/), {
      target: { value: '0.8' },
    })

    // 項目を追加して名称・曜日・時刻を設定
    fireEvent.click(
      within(regularSection).getByRole('button', { name: '集会を追加' }),
    )
    const nameInputs = within(regularSection).getAllByPlaceholderText('集会名')
    const dayInputs =
      within(regularSection).getAllByPlaceholderText('曜日・頻度')
    const timeInputs = within(regularSection).getAllByPlaceholderText('時刻')
    fireEvent.change(nameInputs[3], { target: { value: 'コーヒータイム' } })
    fireEvent.change(dayInputs[3], { target: { value: '第1日曜' } })
    fireEvent.change(timeInputs[3], { target: { value: '礼拝後' } })

    // 複数項目の個別調整値を設定（「聖書研究・祈祷会」と「コーヒータイム」）
    const bibleToggle = within(regularSection).getByRole('button', {
      name: '聖書研究・祈祷会の個別調整を開く',
    })
    const coffeeToggle = within(regularSection).getByRole('button', {
      name: 'コーヒータイムの個別調整を開く',
    })
    fireEvent.click(bibleToggle)
    fireEvent.click(coffeeToggle)

    fireEvent.change(
      within(regularSection).getByLabelText('聖書研究・祈祷会の集会名字間'),
      { target: { value: '-0.03' } },
    )
    fireEvent.change(
      within(regularSection).getByLabelText('聖書研究・祈祷会の集会名横幅'),
      { target: { value: '86' } },
    )
    fireEvent.change(
      within(regularSection).getByLabelText('聖書研究・祈祷会の曜日X位置'),
      { target: { value: '-0.4' } },
    )
    fireEvent.change(
      within(regularSection).getByLabelText('コーヒータイムの時刻字間'),
      { target: { value: '-0.02' } },
    )
    fireEvent.change(
      within(regularSection).getByLabelText('コーヒータイムの時刻横幅'),
      { target: { value: '88' } },
    )

    // デフォルト保存をクリック
    fireEvent.click(
      within(tuningCard).getByRole('button', { name: 'デフォルト保存' }),
    )
    expect(within(tuningCard).getByText('保存完了 ✓')).toBeTruthy()
    expect(bibleToggle.getAttribute('data-modified')).toBe('false')
    expect(coffeeToggle.getAttribute('data-modified')).toBe('false')
    expect(
      (
        within(tuningCard).getByRole('button', {
          name: 'リセット',
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true)

    const saved = loadCustomDefaults()
    expect(saved.regularMeetingsPreset?.columns).toBe(2)
    expect(saved.regularMeetingsPreset?.position).toBe('top')
    expect(saved.regularMeetingsPreset?.labelStyle).toBe('vertical')
    expect(saved.regularMeetingsPreset?.style).toEqual({
      fontSizeOffsetPt: -2.5,
      letterSpacingEm: -0.02,
      lineHeightOffset: 0,
      columnGapMm: 5.5,
      dayOffsetX: 0.8,
    })
    expect(saved.regularMeetingsPreset?.items).toHaveLength(4)
    expect(saved.regularMeetingsPreset?.items[1]).toMatchObject({
      name: '聖書研究・祈祷会',
      nameLetterSpacing: -0.03,
      nameScaleX: 86,
      dayOffsetX: -0.4,
    })
    expect(saved.regularMeetingsPreset?.items[3]).toMatchObject({
      name: 'コーヒータイム',
      timeLetterSpacing: -0.02,
      timeScaleX: 88,
    })

    // 個別項目の値を揺らすと⚙️バッジが付き、「戻す」で保存済みデフォルト値へ戻る
    fireEvent.change(
      within(regularSection).getByLabelText('聖書研究・祈祷会の集会名横幅'),
      { target: { value: '100' } },
    )
    expect(bibleToggle.getAttribute('data-modified')).toBe('true')
    fireEvent.click(
      within(regularSection).getByRole('button', {
        name: '聖書研究・祈祷会の個別調整をリセット',
      }),
    )
    expect(bibleToggle.getAttribute('data-modified')).toBe('false')
    expect(
      (
        within(regularSection).getByLabelText(
          '聖書研究・祈祷会の集会名横幅',
        ) as HTMLInputElement
      ).value,
    ).toBe('86')

    // レイアウト・全体数値・複数項目を一括で揺らしたあと、上段「リセット」で全て保存済み基準へ復元される
    fireEvent.click(
      within(regularSection).getByRole('button', { name: '1列（現行準拠）' }),
    )
    fireEvent.click(
      within(regularSection).getByRole('button', { name: '下部（現行準拠）' }),
    )
    fireEvent.click(
      within(regularSection).getByRole('button', { name: '2段（現行準拠）' }),
    )
    fireEvent.change(within(tuningCard).getByLabelText(/^フォントサイズ/), {
      target: { value: '1.0' },
    })
    fireEvent.change(
      within(regularSection).getByLabelText('コーヒータイムの時刻横幅'),
      { target: { value: '105' } },
    )
    expect(coffeeToggle.getAttribute('data-modified')).toBe('true')

    fireEvent.click(within(tuningCard).getByRole('button', { name: 'リセット' }))
    expect(
      within(regularSection)
        .getByRole('button', { name: '2列' })
        .getAttribute('aria-pressed'),
    ).toBe('true')
    expect(
      (
        within(tuningCard).getByLabelText(/^フォントサイズ/) as HTMLInputElement
      ).value,
    ).toBe('-2.5')
    expect(
      (
        within(regularSection).getByLabelText(
          'コーヒータイムの時刻横幅',
        ) as HTMLInputElement
      ).value,
    ).toBe('88')
    expect(coffeeToggle.getAttribute('data-modified')).toBe('false')

    // リロード相当（sessionStorageクリア＋App再マウント）で全構成・個別調整値が復元される
    cleanup()
    sessionStorage.clear()
    const reloaded = render(<App />)
    const reloadedNav = reloaded.getByRole('navigation', {
      name: '編集ページ切替',
    })
    fireEvent.click(within(reloadedNav).getByRole('button', { name: /裏表紙/ }))
    const reloadedPrint = reloaded.container.querySelector(
      '.print-only [data-page="page4"]',
    ) as HTMLElement
    const reloadedItems = within(reloadedPrint).getAllByTestId(
      'regular-meetings-item',
    )
    expect(reloadedItems).toHaveLength(4)
    expect(
      (
        reloadedItems[1].querySelector(
          '.regular-meetings-name-inner',
        ) as HTMLElement
      ).style.transform,
    ).toBe('scaleX(0.8600)')
    expect(
      (
        reloadedItems[3].querySelector(
          '.regular-meetings-time-inner',
        ) as HTMLElement
      ).style.transform,
    ).toBe('scaleX(0.8800)')

    // createSamplePreset / carryOverToNextWeek でも保存済みデフォルトが反映される
    const sample = createSamplePreset()
    expect(sample.page4.regularMeetings).toHaveLength(4)
    expect(sample.page4.regularMeetingsColumns).toBe(2)
    expect(sample.page4.regularMeetingsPosition).toBe('top')
    expect(sample.page4.regularMeetingsLabelStyle).toBe('vertical')

    const driftedDoc = createFactorySamplePreset()
    driftedDoc.page4.regularMeetingsColumns = 1
    driftedDoc.page4.regularMeetingsPosition = 'bottom'
    driftedDoc.page4.regularMeetingsLabelStyle = 'stacked'
    driftedDoc.page4.regularMeetings[1].nameScaleX = 100
    const carried = carryOverToNextWeek(driftedDoc, loadCustomDefaults())
    expect(carried.page4.regularMeetingsColumns).toBe(2)
    expect(carried.page4.regularMeetingsPosition).toBe('top')
    expect(carried.page4.regularMeetingsLabelStyle).toBe('vertical')
    expect(carried.page4.regularMeetings[1].nameScaleX).toBe(86)

    // 破損した regularMeetingsPreset は安全に無視される
    localStorage.setItem(
      CUSTOM_DEFAULTS_STORAGE_KEY,
      JSON.stringify({ version: 1, regularMeetingsPreset: 'corrupted' }),
    )
    expect(loadCustomDefaults().regularMeetingsPreset).toBeUndefined()
  })

  it('曜日・時刻の横幅縮小時に集会名セルのoverflowクリップで末尾文字が切れないCSS構造を保つ（再現条件: 聖書に親しむ集い）', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/index.css'), 'utf-8')
    const [screenCss, printCss] = css.split('@media print')
    expect(printCss).toBeTruthy()

    for (const [scopeName, sectionCss] of [
      ['screen', screenCss],
      ['print', printCss],
    ] as const) {
      const prefix = scopeName === 'print' ? '\\.print-only \\.a5-page ' : ''
      const getRuleBody = (selector: string): string => {
        const re = new RegExp(`${prefix}${selector}\\s*\\{([^}]*)\\}`)
        const match = sectionCss.match(re)
        expect(match, `${scopeName}: ${selector}`).not.toBeNull()
        return match![1]
      }

      // 外側コンテナ・行のみ overflow-x: clip で枠・列境界を保護する
      expect(getRuleBody('\\.regular-meetings-list')).toContain(
        'overflow-x: clip',
      )
      expect(getRuleBody('\\.regular-meetings-item')).toContain(
        'overflow-x: clip',
      )

      // 集会名・曜日・時刻の各セルと内部要素は overflow: visible を維持する
      for (const cellSel of [
        '\\.regular-meetings-name',
        '\\.regular-meetings-name--scaled',
        '\\.regular-meetings-name-inner',
        '\\.regular-meetings-day',
        '\\.regular-meetings-time',
      ]) {
        const body = getRuleBody(cellSel)
        expect(body, `${scopeName} ${cellSel}`).toContain('overflow: visible')
        expect(body, `${scopeName} ${cellSel}`).not.toContain('overflow: hidden')
        expect(body, `${scopeName} ${cellSel}`).not.toContain('overflow-x: clip')
      }
    }

    // 再現条件: 聖書に親しむ集い (字間 +0.06em / 横幅 82%)、第2・4主日 (字間 -0.03em / 横幅 67%)、礼拝後 (横幅 85%)
    const doc = createFactorySamplePreset()
    doc.page4.regularMeetingsColumns = 2
    doc.page4.regularMeetingsStyle = {
      fontSizeOffsetPt: -2.7, // 8.3pt
      letterSpacingEm: 0,
      lineHeightOffset: 0,
      columnGapMm: 4.0,
      dayOffsetX: 0,
    }
    doc.page4.regularMeetings = [
      {
        id: 'rm-bible',
        name: '聖書に親しむ集い',
        day: '第2・4主日',
        time: '礼拝後',
        nameLetterSpacing: 0.06,
        nameScaleX: 82,
        dayLetterSpacing: -0.03,
        dayScaleX: 67,
        timeScaleX: 85,
      },
    ]

    const preview = render(<Page4Preview doc={doc} />)
    const printView = render(<PrintSheets doc={doc} />)
    const printPage4 = printView.container.querySelector(
      '.print-only [data-page="page4"]',
    ) as HTMLElement

    for (const root of [preview.container, printPage4]) {
      const item = within(root).getByTestId('regular-meetings-item')
      const nameWrap = item.querySelector(
        '.regular-meetings-name',
      ) as HTMLElement
      const nameInner = item.querySelector(
        '.regular-meetings-name-inner',
      ) as HTMLElement
      const dayInner = item.querySelector(
        '.regular-meetings-day-inner',
      ) as HTMLElement
      const timeInner = item.querySelector(
        '.regular-meetings-time-inner',
      ) as HTMLElement

      expect(nameInner.textContent).toBe('聖書に親しむ集い')
      expect(nameWrap.style.overflow).toBe('')
      expect(nameInner.style.overflow).toBe('')
      expect(nameInner.style.whiteSpace).toBe('nowrap')
      expect(nameInner.style.letterSpacing).toBe('0.060em')
      expect(nameInner.style.transformOrigin).toBe('left center')
      expect(nameInner.style.transform).toBe('scaleX(0.8200)')

      expect(dayInner.textContent).toBe('第2・4主日')
      expect(dayInner.style.letterSpacing).toBe('-0.030em')
      expect(dayInner.style.transformOrigin).toBe('right center')
      expect(dayInner.style.transform).toBe('scaleX(0.6700)')

      expect(timeInner.textContent).toBe('礼拝後')
      expect(timeInner.style.transformOrigin).toBe('right center')
      expect(timeInner.style.transform).toBe('scaleX(0.8500)')
    }

    // 縮小後の視覚幅が A5 2列 1列幅に重なり・欠けなく収まる確認
    const twoColTotalMm = 126.5 - 5.3 - 11.0 - 2.6 - 4.0
    const singleColWidthPt = (twoColTotalMm / 2) * (72 / 25.4)
    const availableEmAt8_3pt = singleColWidthPt / 8.3
    const visualNameEm =
      (estimateTextWidthEm('聖書に親しむ集い') +
        Array.from('聖書に親しむ集い').length * 0.06) *
      0.82
    const visualDayEm =
      (estimateTextWidthEm('第2・4主日') +
        Array.from('第2・4主日').length * -0.03) *
      0.67
    const visualTotalEm =
      1.0 + visualNameEm + 0.25 + visualDayEm + 0.35 + 3.15
    expect(visualTotalEm).toBeLessThanOrEqual(availableEmAt8_3pt)
  })
})
