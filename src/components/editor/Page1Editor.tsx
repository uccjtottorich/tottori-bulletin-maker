import { useEffect, useRef, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronRight,
  Image as ImageIcon,
  Plus,
  RotateCcw,
  Save,
  X,
} from 'lucide-react'
import type {
  BulletinDocument,
  ChurchHeaderLayout,
  CustomDefaultsStore,
  CustomLayoutDefault,
  EditorSectionId,
  LeaderLineStyle,
  LongLabelStyle,
  Page1Data,
  PageDensitySettings,
  PageKey,
  ServiceTitleStyle,
  ServiceTitleStyleKey,
  WorshipOrderItem,
} from '../../types/bulletin'
import {
  BOTTOM_NOTE_OFFSET_Y_BOUNDS,
  DEFAULT_BOTTOM_NOTE_OFFSET_Y,
  DEFAULT_SERVICE_TITLE_STYLE,
  getEffectiveLongLabelStyle,
  isLongLabelStyleModified,
  LONG_LABEL_BOUNDS,
  normalizeBottomNoteOffsetY,
} from '../../utils/autoFit'
import {
  cloneChurchHeaderLayout,
  cloneDefaultChurchHeaderLayout,
  getEffectiveChurchHeaderLayoutDefault,
  HEADER_LAYOUT_BOUNDS,
  isChurchHeaderLayoutModified,
  loadSavedChurchHeaderLayoutDefault,
  normalizeChurchHeaderLayout,
  normalizeCustomIllustrationDataUrl,
  resizeIllustrationFileToDataUrl,
  saveChurchHeaderLayoutDefault,
} from '../../utils/churchHeaderLayout'
import {
  getEffectiveLeaderLineDefault,
  getEffectiveLongLabelDefault,
  getEffectiveServiceTitleDefault,
  isBlockLayoutModified,
  isServiceTitleModifiedAgainstDefault,
} from '../../utils/customDefaults'
import {
  formatWorshipNumerals,
  normalizeCommunionDutyInput,
  parseIssueNumber,
} from '../../utils/textSanitize'
import {
  getEffectiveOrderItems,
  getLongOrderLabelItems,
  getOrderInsertOptionLabel,
  hasCommunionOrderItem,
  insertOrderItemAt,
  isCommunionOrderItem,
  moveOrderItem,
  removeOrderItem,
  SPECIAL_ORDER_PRESETS,
  syncPage1FromOrderItems,
} from '../../utils/worshipOrder'
import { getOrderItemPageKind } from '../../utils/scripturePage'
import { PageNumberInputRow } from './OrderItemPageRow'
import { PlainInput, PlainTextarea } from '../PlainInputs'
import {
  BlockOffsetsEditor,
  CardTuningToggleButton,
  CollapsibleTuningDrawer,
  LeaderLineStyleEditor,
  PerItemLongLabelStyleEditor,
  type PerItemLongLabelEntry,
  ServiceTitleStyleEditor,
} from './CardTuningPanel'

interface Page1EditorProps {
  doc: BulletinDocument
  customDefaults?: CustomDefaultsStore
  onUpdateDoc: (updater: (prev: BulletinDocument) => BulletinDocument) => void
  onChangeDensity: (next: PageDensitySettings) => void
  onSaveBlockDefault?: (
    pageKey: PageKey,
    blockKey: string,
    layout: CustomLayoutDefault,
  ) => void
  onSaveServiceTitleStyleDefault?: (
    key: ServiceTitleStyleKey,
    style: ServiceTitleStyle,
  ) => void
  onSaveLeaderLineDefault?: (style: LeaderLineStyle) => void
  onSaveLongLabelDefault?: (rowKey: string, style: LongLabelStyle) => void
  savedChurchHeaderLayoutDefault?: ChurchHeaderLayout | null
  onSaveChurchHeaderLayoutDefault?: (layout: ChurchHeaderLayout) => void
  highlightedSection?: EditorSectionId | null
  expandRequest?: { sectionId: EditorSectionId; seq: number } | null
}

interface HeaderSliderRowProps {
  label: string
  ariaLabel: string
  value: number
  min: number
  max: number
  step: number
  displayValue: string
  onChange: (value: number) => void
}

function HeaderSliderRow({
  label,
  ariaLabel,
  value,
  min,
  max,
  step,
  displayValue,
  onChange,
}: HeaderSliderRowProps) {
  return (
    <label className="grid grid-cols-[4.5rem_1fr_3.6rem] items-center gap-2 text-[11px] text-slate-600">
      <span className="truncate font-medium">{label}</span>
      <input
        type="range"
        aria-label={ariaLabel}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1.5 w-full cursor-pointer accent-indigo-600"
      />
      <span className="text-right font-mono text-[10px] tabular-nums text-slate-700">
        {displayValue}
      </span>
    </label>
  )
}

export function Page1Editor({
  doc,
  customDefaults,
  onUpdateDoc,
  onChangeDensity,
  onSaveBlockDefault,
  onSaveServiceTitleStyleDefault,
  onSaveLeaderLineDefault,
  onSaveLongLabelDefault,
  savedChurchHeaderLayoutDefault,
  onSaveChurchHeaderLayoutDefault,
  highlightedSection,
  expandRequest,
}: Page1EditorProps) {
  const [headerOpen, setHeaderOpen] = useState(false)
  const [noteOpen, setNoteOpen] = useState(false)

  const [issueTuningOpen, setIssueTuningOpen] = useState(false)
  const [orderTuningOpen, setOrderTuningOpen] = useState(false)
  const [ministersTuningOpen, setMinistersTuningOpen] = useState(false)
  const [headerTuningOpen, setHeaderTuningOpen] = useState(false)

  const [addFormOpen, setAddFormOpen] = useState(false)
  const [insertIndex, setInsertIndex] = useState<number>(0)
  const [draftLabel, setDraftLabel] = useState('')
  const [draftContent, setDraftContent] = useState('')
  const [draftLeader, setDraftLeader] = useState('')
  const [draftStand, setDraftStand] = useState(false)
  const [issueText, setIssueText] = useState(() => String(doc.issueNumber))
  const [illustrationError, setIllustrationError] = useState<string | null>(
    null,
  )
  const illustrationFileInputRef = useRef<HTMLInputElement>(null)
  const [localSavedHeaderDefault, setLocalSavedHeaderDefault] =
    useState<ChurchHeaderLayout | null>(() =>
      loadSavedChurchHeaderLayoutDefault(),
    )
  const [headerDefaultSavedFeedback, setHeaderDefaultSavedFeedback] =
    useState(false)
  const headerDefaultFeedbackTimerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (headerDefaultFeedbackTimerRef.current !== null) {
        window.clearTimeout(headerDefaultFeedbackTimerRef.current)
      }
    }
  }, [])

  useEffect(() => {
    setIssueText(String(doc.issueNumber))
  }, [doc.issueNumber])

  useEffect(() => {
    if (!expandRequest) return
    if (expandRequest.sectionId === 'p1-church-header') setHeaderOpen(true)
    if (expandRequest.sectionId === 'p1-note') setNoteOpen(true)
  }, [expandRequest])

  const { page1, churchHeader } = doc
  const density = doc.density.page1
  const orderItems = getEffectiveOrderItems(page1)
  const hasCommunion = hasCommunionOrderItem(page1)
  const resolvedSavedHeaderDefault =
    savedChurchHeaderLayoutDefault !== undefined
      ? savedChurchHeaderLayoutDefault
      : localSavedHeaderDefault
  const hasSavedHeaderDefault = Boolean(resolvedSavedHeaderDefault)
  const effectiveHeaderLayoutDefault = getEffectiveChurchHeaderLayoutDefault(
    resolvedSavedHeaderDefault,
  )
  const headerLayout = normalizeChurchHeaderLayout(
    churchHeader.layout,
    effectiveHeaderLayoutDefault,
  )
  const isHeaderLayoutModifiedFromFactory =
    isChurchHeaderLayoutModified(headerLayout)
  const isHeaderLayoutModifiedFromDefault = isChurchHeaderLayoutModified(
    headerLayout,
    effectiveHeaderLayoutDefault,
  )
  const bottomNoteOffsetY = normalizeBottomNoteOffsetY(page1.bottomNoteOffsetY)
  const isBottomNoteOffsetModified =
    Math.abs(bottomNoteOffsetY - DEFAULT_BOTTOM_NOTE_OFFSET_Y) > 1e-6
  const hasCustomIllustration = Boolean(
    normalizeCustomIllustrationDataUrl(churchHeader.customIllustrationDataUrl),
  )

  const updateHeaderLayout = <K extends keyof ChurchHeaderLayout>(
    section: K,
    patch: Partial<ChurchHeaderLayout[K]>,
  ) => {
    onUpdateDoc((prev) => {
      const current = normalizeChurchHeaderLayout(
        prev.churchHeader.layout,
        effectiveHeaderLayoutDefault,
      )
      return {
        ...prev,
        churchHeader: {
          ...prev.churchHeader,
          layout: {
            ...current,
            [section]: {
              ...current[section],
              ...patch,
            },
          },
        },
      }
    })
  }

  const handleSaveHeaderLayoutAsDefault = () => {
    if (onSaveChurchHeaderLayoutDefault) {
      onSaveChurchHeaderLayoutDefault(headerLayout)
    } else {
      setLocalSavedHeaderDefault(saveChurchHeaderLayoutDefault(headerLayout))
    }
    setHeaderDefaultSavedFeedback(true)
    if (headerDefaultFeedbackTimerRef.current !== null) {
      window.clearTimeout(headerDefaultFeedbackTimerRef.current)
    }
    headerDefaultFeedbackTimerRef.current = window.setTimeout(() => {
      setHeaderDefaultSavedFeedback(false)
      headerDefaultFeedbackTimerRef.current = null
    }, 1500)
  }

  const handleResetHeaderLayoutToSavedDefault = () => {
    const latestSaved = loadSavedChurchHeaderLayoutDefault()
    if (savedChurchHeaderLayoutDefault === undefined) {
      setLocalSavedHeaderDefault(latestSaved)
    }
    const targetLayout = latestSaved
      ? cloneChurchHeaderLayout(latestSaved)
      : getEffectiveChurchHeaderLayoutDefault(resolvedSavedHeaderDefault)
    onUpdateDoc((prev) => ({
      ...prev,
      churchHeader: {
        ...prev.churchHeader,
        layout: cloneChurchHeaderLayout(targetLayout),
      },
    }))
  }

  const handleIllustrationUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setIllustrationError(null)
    try {
      const dataUrl = await resizeIllustrationFileToDataUrl(file, 600)
      onUpdateDoc((prev) => ({
        ...prev,
        churchHeader: {
          ...prev.churchHeader,
          showIllustration: true,
          customIllustrationDataUrl: dataUrl,
        },
      }))
    } catch (err) {
      setIllustrationError(
        err instanceof Error
          ? err.message
          : 'イラスト画像の読み込みに失敗しました。',
      )
    }
  }

  const updatePage1 = <K extends keyof Page1Data>(
    key: K,
    value: Page1Data[K],
  ) => {
    onUpdateDoc((prev) => ({
      ...prev,
      page1: { ...prev.page1, [key]: value },
    }))
  }

  const updateOrderItems = (
    updater: (prevItems: WorshipOrderItem[]) => WorshipOrderItem[],
    extraPatch?: (prev: Page1Data) => Partial<Page1Data>,
  ) => {
    onUpdateDoc((prev) => {
      const currentItems = getEffectiveOrderItems(prev.page1)
      const nextItems = updater(currentItems)
      const synced = syncPage1FromOrderItems(prev.page1, nextItems)
      return {
        ...prev,
        page1: extraPatch ? { ...synced, ...extraPatch(synced) } : synced,
      }
    })
  }

  const handleToggleAddForm = () => {
    if (!addFormOpen) {
      const respIdx = orderItems.findIndex((it) => it.id === 'response-hymn')
      setInsertIndex(respIdx !== -1 ? respIdx + 1 : orderItems.length)
      setAddFormOpen(true)
    } else {
      setAddFormOpen(false)
    }
  }

  const handleAddOrderItem = () => {
    const newItem: WorshipOrderItem = {
      id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label: draftLabel.trim() || '特別式順',
      content: draftContent,
      leader: draftLeader,
      stand: draftStand,
    }
    updateOrderItems((items) => insertOrderItemAt(items, insertIndex, newItem))
    setDraftLabel('')
    setDraftContent('')
    setDraftLeader('')
    setDraftStand(false)
    setAddFormOpen(false)
  }

  const serviceTitleStyle = page1.serviceTitleStyle ?? DEFAULT_SERVICE_TITLE_STYLE
  const scriptureStyle = page1.scriptureStyle ?? DEFAULT_SERVICE_TITLE_STYLE
  const serviceTitleDefault = getEffectiveServiceTitleDefault(
    'page1.serviceTitleStyle',
    customDefaults,
  )
  const scriptureDefault = getEffectiveServiceTitleDefault(
    'page1.scriptureStyle',
    customDefaults,
  )
  const leaderLineDefault = getEffectiveLeaderLineDefault(customDefaults)
  const longLabelItems = getLongOrderLabelItems(page1)
  const longLabelEntries: PerItemLongLabelEntry[] = longLabelItems.map(
    (item) => {
      const def = getEffectiveLongLabelDefault(
        item.key,
        item.charCount,
        customDefaults,
      )
      const eff = getEffectiveLongLabelStyle(
        page1.longLabelOverrides,
        item.key,
        item.charCount,
      )
      return {
        key: item.key,
        label: item.label,
        charCount: item.charCount,
        scaleX: eff.scaleX,
        letterSpacingEm: eff.letterSpacingEm,
        defaultScaleX: def.scaleX,
        defaultLetterSpacingEm: def.letterSpacingEm,
        hasCustomDefault: Boolean(customDefaults?.longLabelOverrides?.[item.key]),
      }
    },
  )

  const updateLongLabelOverride = (
    rowKey: string,
    patch: { scaleX?: number; letterSpacingEm?: number },
  ) => {
    const targetItem = longLabelItems.find((item) => item.key === rowKey)
    if (!targetItem) return
    onUpdateDoc((prev) => {
      const prevOverrides = prev.page1.longLabelOverrides ?? {}
      const current = getEffectiveLongLabelStyle(
        prevOverrides,
        rowKey,
        targetItem.charCount,
      )
      const nextStyle = {
        scaleX: patch.scaleX ?? current.scaleX,
        letterSpacingEm: patch.letterSpacingEm ?? current.letterSpacingEm,
      }
      const nextOverrides = { ...prevOverrides }
      if (!isLongLabelStyleModified(nextStyle, targetItem.charCount)) {
        delete nextOverrides[rowKey]
      } else {
        nextOverrides[rowKey] = nextStyle
      }
      return {
        ...prev,
        page1: {
          ...prev.page1,
          longLabelOverrides: nextOverrides,
        },
      }
    })
  }

  const resetLongLabelOverride = (rowKey: string) => {
    const targetItem = longLabelItems.find((item) => item.key === rowKey)
    onUpdateDoc((prev) => {
      const nextOverrides = { ...(prev.page1.longLabelOverrides ?? {}) }
      const saved = customDefaults?.longLabelOverrides?.[rowKey]
      if (
        saved &&
        targetItem &&
        isLongLabelStyleModified(saved, targetItem.charCount)
      ) {
        nextOverrides[rowKey] = { ...saved }
      } else {
        delete nextOverrides[rowKey]
      }
      return {
        ...prev,
        page1: {
          ...prev.page1,
          longLabelOverrides: nextOverrides,
        },
      }
    })
  }

  const resetAllLongLabelOverrides = () => {
    const nextOverrides: Record<string, LongLabelStyle> = {}
    for (const item of longLabelItems) {
      const saved = customDefaults?.longLabelOverrides?.[item.key]
      if (saved && isLongLabelStyleModified(saved, item.charCount)) {
        nextOverrides[item.key] = { ...saved }
      }
    }
    updatePage1('longLabelOverrides', nextOverrides)
  }

  const isOrderModified =
    isBlockLayoutModified('page1', 'orderOfWorship', density, customDefaults) ||
    longLabelEntries.some(
      (item) =>
        item.scaleX !== item.defaultScaleX ||
        Math.abs(item.letterSpacingEm - item.defaultLetterSpacingEm) > 1e-6,
    ) ||
    (page1.leaderLineStyle ?? 'none') !== leaderLineDefault ||
    isServiceTitleModifiedAgainstDefault(scriptureStyle, scriptureDefault)

  const highlightClass = (id: EditorSectionId) =>
    highlightedSection === id ? 'editor-section-highlight' : ''

  return (
    <div className="space-y-4">
      {/* 号数・日付・基本情報 */}
      <section
        id="editor-section-p1-issue"
        data-editor-section="p1-issue"
        className={`rounded-lg border border-slate-200 bg-white p-3.5 shadow-2xs ${highlightClass('p1-issue')}`}
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-800">
            号数・日付・礼拝名
          </h3>
          <CardTuningToggleButton
            open={issueTuningOpen}
            onToggle={() => setIssueTuningOpen((v) => !v)}
            isModified={isServiceTitleModifiedAgainstDefault(
              serviceTitleStyle,
              serviceTitleDefault,
            )}
            label="主日・節気名の横幅・字間・文字サイズを微調整"
          />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              週報 No.
            </label>
            <input
              type="text"
              inputMode="numeric"
              aria-label="週報 No."
              value={issueText}
              onChange={(e) => {
                const nextRaw = e.target.value
                setIssueText(nextRaw)
                if (/[0-9０-９]/.test(nextRaw)) {
                  onUpdateDoc((prev) => ({
                    ...prev,
                    issueNumber: parseIssueNumber(nextRaw, prev.issueNumber),
                  }))
                }
              }}
              onBlur={() => setIssueText(String(doc.issueNumber))}
              className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              主日日付
            </label>
            <input
              type="date"
              value={doc.date}
              onChange={(e) =>
                onUpdateDoc((prev) => ({ ...prev, date: e.target.value }))
              }
              className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              開始時刻
            </label>
            <PlainInput
              value={page1.startTime}
              onChange={(v) => updatePage1('startTime', v)}
            />
          </div>
        </div>

        <div className="mt-3">
          <label className="mb-1 block text-xs font-medium text-slate-600">
            教会暦・礼拝名
          </label>
          <PlainInput
            value={page1.serviceTitle}
            onChange={(v) => updatePage1('serviceTitle', v)}
            placeholder="例: 降誕前節第3主日礼拝"
          />
        </div>

        <CollapsibleTuningDrawer open={issueTuningOpen}>
          <ServiceTitleStyleEditor
            title="主日・節気名の調整（礼拝式順下）"
            style={serviceTitleStyle}
            defaultStyle={serviceTitleDefault}
            hasCustomDefault={Boolean(
              customDefaults?.serviceTitleStyles?.['page1.serviceTitleStyle'],
            )}
            onChange={(next) => updatePage1('serviceTitleStyle', next)}
            onSaveDefault={
              onSaveServiceTitleStyleDefault
                ? (next) =>
                    onSaveServiceTitleStyleDefault(
                      'page1.serviceTitleStyle',
                      next,
                    )
                : undefined
            }
          />
        </CollapsibleTuningDrawer>
      </section>

      {/* 礼拝式順項目 */}
      <section
        id="editor-section-p1-order"
        data-editor-section="p1-order"
        className={`rounded-lg border border-slate-200 bg-white px-3 py-3.5 shadow-2xs ${highlightClass('p1-order')}`}
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-baseline gap-2">
            <h3 className="text-sm font-bold text-slate-800">礼拝式順</h3>
            <span
              data-testid="order-item-count"
              className="text-xs font-medium text-slate-500 tabular-nums"
            >
              計 {orderItems.length}項目
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleToggleAddForm}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold transition ${
                addFormOpen
                  ? 'border-indigo-500 bg-indigo-600 text-white'
                  : 'border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
              }`}
            >
              <Plus className="h-3.5 w-3.5" />
              式順を追加
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateDoc((prev) => {
                  const formattedItems = getEffectiveOrderItems(prev.page1).map(
                    (item) => ({
                      ...item,
                      label: formatWorshipNumerals(item.label),
                      content: formatWorshipNumerals(item.content),
                      ...(item.subLine !== undefined
                        ? { subLine: formatWorshipNumerals(item.subLine) }
                        : {}),
                    }),
                  )
                  const synced = syncPage1FromOrderItems(
                    {
                      ...prev.page1,
                      startTime: formatWorshipNumerals(prev.page1.startTime),
                      serviceTitle: formatWorshipNumerals(
                        prev.page1.serviceTitle,
                      ),
                      communionDuty: formatWorshipNumerals(
                        prev.page1.communionDuty ?? '',
                      ),
                    },
                    formattedItems,
                  )
                  return {
                    ...prev,
                    page1: synced,
                  }
                })
              }
              title="数字・英字を全角（ｐ.XX のページ数字のみ半角）に整形"
              className="cursor-pointer rounded-md border border-slate-300 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              数字表記を整える
            </button>
            <CardTuningToggleButton
              open={orderTuningOpen}
              onToggle={() => setOrderTuningOpen((v) => !v)}
              isModified={isOrderModified}
              label="礼拝式順の間隔・5文字以上ラベル・聖書欄・リーダー線を微調整"
            />
          </div>
        </div>

        {addFormOpen && (
          <div className="mb-3 space-y-2.5 rounded-md border border-indigo-200 bg-indigo-50/50 p-3">
            <div>
              <p className="mb-1 text-[11px] font-semibold text-indigo-900">
                クイック入力（特別式順プリセット）
              </p>
              <div className="flex flex-wrap gap-1">
                {SPECIAL_ORDER_PRESETS.map((preset) => (
                  <button
                    key={preset.key}
                    type="button"
                    onClick={() => {
                      setDraftLabel(preset.label)
                      setDraftContent(preset.defaultContent)
                      setDraftLeader(preset.defaultLeader)
                      setDraftStand(preset.defaultStand)
                    }}
                    className="cursor-pointer rounded border border-indigo-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-indigo-700 transition hover:bg-indigo-100"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                挿入位置
              </label>
              <select
                aria-label="挿入位置"
                value={Math.min(insertIndex, orderItems.length)}
                onChange={(e) => setInsertIndex(Number(e.target.value))}
                className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:outline-none"
              >
                <option value={0}>先頭に追加</option>
                {orderItems.map((item, idx) => (
                  <option key={item.id} value={idx + 1}>
                    「{getOrderInsertOptionLabel(item, idx, orderItems)}」の直後
                    {idx === orderItems.length - 1 ? '（末尾）' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex w-full min-w-0 items-end gap-1.5">
              <div className="w-24 shrink-0">
                <label className="mb-0.5 block text-[10px] font-medium text-slate-600">
                  式順名
                </label>
                <PlainInput
                  aria-label="追加する式順名"
                  value={draftLabel}
                  onChange={setDraftLabel}
                  placeholder="例: 聖餐式"
                  className="px-2 py-1.5 text-xs font-medium"
                />
              </div>
              <div className="flex-1 min-w-0">
                <label className="mb-0.5 block text-[10px] font-medium text-slate-600">
                  内容・讃美歌等
                </label>
                <PlainInput
                  aria-label="追加する内容・讃美歌等"
                  value={draftContent}
                  onChange={setDraftContent}
                  placeholder="讃美歌や詳細（空欄可）"
                  className="min-w-0 px-2 py-1 text-sm"
                />
              </div>
              <div className="w-20 shrink-0">
                <label className="mb-0.5 block text-[10px] font-medium text-slate-600">
                  担当
                </label>
                <PlainInput
                  aria-label="追加する担当"
                  value={draftLeader}
                  onChange={setDraftLeader}
                  placeholder="一　同"
                  className="px-1.5 py-1.5 text-center text-xs"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <label className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  aria-label="追加する項目の起立マーク◎"
                  checked={draftStand}
                  onChange={(e) => setDraftStand(e.target.checked)}
                  className="accent-indigo-600"
                />
                ◎起立マークを付ける
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setAddFormOpen(false)}
                  className="cursor-pointer rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  キャンセル
                </button>
                <button
                  type="button"
                  onClick={handleAddOrderItem}
                  className="cursor-pointer rounded bg-indigo-600 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  追加する
                </button>
              </div>
            </div>
          </div>
        )}

        <CollapsibleTuningDrawer open={orderTuningOpen}>
          <div className="mb-3 space-y-2">
            <BlockOffsetsEditor
              title="礼拝式順ブロックの調整（基準値からの差）"
              pageKey="page1"
              density={density}
              blockKey="orderOfWorship"
              customDefaults={customDefaults}
              onChangeDensity={onChangeDensity}
              onSaveDefault={
                onSaveBlockDefault
                  ? (layout) =>
                      onSaveBlockDefault('page1', 'orderOfWorship', layout)
                  : undefined
              }
            />
            <PerItemLongLabelStyleEditor
              title="5文字以上の式順ラベル調整（項目別）"
              items={longLabelEntries}
              bounds={LONG_LABEL_BOUNDS}
              onChangeItem={updateLongLabelOverride}
              onResetItem={resetLongLabelOverride}
              onResetAll={resetAllLongLabelOverrides}
              onSaveDefaultItem={onSaveLongLabelDefault}
            />
            <LeaderLineStyleEditor
              style={page1.leaderLineStyle ?? 'none'}
              defaultStyle={leaderLineDefault}
              hasCustomDefault={customDefaults?.leaderLineStyle !== undefined}
              onChange={(style) => updatePage1('leaderLineStyle', style)}
              onSaveDefault={onSaveLeaderLineDefault}
            />
            <ServiceTitleStyleEditor
              title="礼拝式順『聖書』欄の調整（長い新約聖書名等）"
              style={scriptureStyle}
              defaultStyle={scriptureDefault}
              hasCustomDefault={Boolean(
                customDefaults?.serviceTitleStyles?.['page1.scriptureStyle'],
              )}
              onChange={(next) => updatePage1('scriptureStyle', next)}
              onSaveDefault={
                onSaveServiceTitleStyleDefault
                  ? (next) =>
                      onSaveServiceTitleStyleDefault(
                        'page1.scriptureStyle',
                        next,
                      )
                  : undefined
              }
            />
          </div>
        </CollapsibleTuningDrawer>

        <div className="space-y-1.5">
          {orderItems.map((item, idx) => (
            <div key={item.id} className="min-w-0 space-y-1">
              <div className="flex w-full min-w-0 items-center gap-[3px]">
                <span
                  data-testid="order-item-number"
                  aria-hidden="true"
                  className="w-6 shrink-0 select-none pr-0.5 text-right text-xs font-medium text-slate-500 tabular-nums"
                >
                  {idx + 1}
                </span>
                <button
                  type="button"
                  aria-pressed={item.stand}
                  aria-label={`${item.label || '式順'}の起立マーク◎`}
                  title="◎起立マークを切り替え"
                  onClick={() =>
                    updateOrderItems((items) =>
                      items.map((it) =>
                        it.id === item.id ? { ...it, stand: !it.stand } : it,
                      ),
                    )
                  }
                  className={`inline-flex h-7 w-[26px] shrink-0 cursor-pointer items-center justify-center rounded border text-xs font-bold transition ${
                    item.stand
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                      : 'border-slate-300 bg-white text-slate-400 hover:bg-slate-50 hover:text-slate-600'
                  }`}
                >
                  ◎
                </button>
                <PlainInput
                  aria-label={`式順名 ${idx + 1}`}
                  value={item.label}
                  onChange={(v) =>
                    updateOrderItems((items) =>
                      items.map((it) =>
                        it.id === item.id ? { ...it, label: v } : it,
                      ),
                    )
                  }
                  className="w-24 shrink-0 px-1.5 py-1.5 text-xs font-medium"
                />
                <PlainInput
                  aria-label={`${item.label || '式順'}の内容`}
                  value={item.content}
                  onChange={(v) =>
                    updateOrderItems((items) =>
                      items.map((it) =>
                        it.id === item.id ? { ...it, content: v } : it,
                      ),
                    )
                  }
                  placeholder="内容（空欄可）"
                  className="flex-1 min-w-0 px-1.5 py-1 text-sm"
                />
                <PlainInput
                  aria-label={`${item.label || '式順'}の担当`}
                  value={item.leader}
                  onChange={(v) =>
                    updateOrderItems((items) =>
                      items.map((it) =>
                        it.id === item.id ? { ...it, leader: v } : it,
                      ),
                    )
                  }
                  placeholder="担当"
                  className="w-20 shrink-0 px-1 py-1.5 text-center text-xs"
                />
                <div className="flex shrink-0 items-center gap-0.5">
                  <button
                    type="button"
                    disabled={idx === 0}
                    aria-label={`${item.label || '式順'}を上に移動`}
                    title="上へ移動"
                    onClick={() =>
                      updateOrderItems((items) => moveOrderItem(items, idx, -1))
                    }
                    className="inline-flex h-7 w-[22px] shrink-0 cursor-pointer items-center justify-center rounded border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === orderItems.length - 1}
                    aria-label={`${item.label || '式順'}を下に移動`}
                    title="下へ移動"
                    onClick={() =>
                      updateOrderItems((items) => moveOrderItem(items, idx, 1))
                    }
                    className="inline-flex h-7 w-[22px] shrink-0 cursor-pointer items-center justify-center rounded border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`${item.label || '式順'}を削除`}
                    title="削除"
                    onClick={() =>
                      updateOrderItems(
                        (items) => removeOrderItem(items, item.id),
                        (prev) => {
                          if (!prev.longLabelOverrides?.[item.id]) return {}
                          const nextOverrides = { ...prev.longLabelOverrides }
                          delete nextOverrides[item.id]
                          return { longLabelOverrides: nextOverrides }
                        },
                      )
                    }
                    className="inline-flex h-7 w-[22px] shrink-0 cursor-pointer items-center justify-center rounded border border-slate-200 bg-slate-50 text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              {getOrderItemPageKind(item) && (
                <PageNumberInputRow
                  item={item}
                  onPatch={(patch) =>
                    updateOrderItems((items) =>
                      items.map((it) =>
                        it.id === item.id ? { ...it, ...patch } : it,
                      ),
                    )
                  }
                />
              )}
              {isCommunionOrderItem(item) && (
                <div className="ml-14 rounded border border-indigo-200 bg-indigo-50/40 p-2">
                  <label className="mb-1 block text-[11px] font-medium text-indigo-700">
                    聖餐式 当番（讃美歌の下に表示・空欄で非表示）
                  </label>
                  <PlainInput
                    value={item.subLine ?? page1.communionDuty}
                    onChange={(v) =>
                      updateOrderItems(
                        (items) =>
                          items.map((it) =>
                            it.id === item.id ? { ...it, subLine: v } : it,
                          ),
                        () => ({ communionDuty: v }),
                      )
                    }
                    onBlur={() => {
                      const currentVal = item.subLine ?? page1.communionDuty
                      const normalized = normalizeCommunionDutyInput(currentVal)
                      if (normalized !== currentVal) {
                        updateOrderItems(
                          (items) =>
                            items.map((it) =>
                              it.id === item.id
                                ? { ...it, subLine: normalized }
                                : it,
                            ),
                          () => ({ communionDuty: normalized }),
                        )
                      }
                    }}
                    placeholder="例：鳥取太郎　鳥取太郎　鳥取太郎　鳥取太郎"
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* 奉仕者欄 */}
      <section
        id="editor-section-p1-ministers"
        data-editor-section="p1-ministers"
        className={`rounded-lg border border-slate-200 bg-white p-3.5 shadow-2xs ${highlightClass('p1-ministers')}`}
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-800">奉仕者欄</h3>
          <CardTuningToggleButton
            open={ministersTuningOpen}
            onToggle={() => setMinistersTuningOpen((v) => !v)}
            isModified={isBlockLayoutModified(
              'page1',
              'ministersAndNote',
              density,
              customDefaults,
            )}
            label="奉仕者欄・下部注記の文字サイズ・行間・間隔を微調整"
          />
        </div>
        <div className="space-y-2.5">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              説教
            </label>
            <PlainInput
              value={page1.preacher}
              onChange={(v) => updatePage1('preacher', v)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                司式者
              </label>
              <PlainInput
                value={page1.presider}
                onChange={(v) => updatePage1('presider', v)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                奏楽者
              </label>
              <PlainInput
                value={page1.organist}
                onChange={(v) => updatePage1('organist', v)}
              />
            </div>
          </div>

          {hasCommunion && (
            <div>
              <label className="mb-1 block text-xs font-medium text-indigo-700">
                配餐（聖餐式あり時表示）
              </label>
              <PlainInput
                value={page1.communionServers}
                onChange={(v) => updatePage1('communionServers', v)}
                placeholder="例: 〇〇　〇〇"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              当番（献金祈祷者の前に「◇」を付与）
            </label>
            <PlainInput
              value={page1.duties}
              onChange={(v) => updatePage1('duties', v)}
            />
          </div>
        </div>

        <CollapsibleTuningDrawer open={ministersTuningOpen}>
          <BlockOffsetsEditor
            title="奉仕者欄・注記の調整（基準値からの差）"
            pageKey="page1"
            density={density}
            blockKey="ministersAndNote"
            customDefaults={customDefaults}
            onChangeDensity={onChangeDensity}
            onSaveDefault={
              onSaveBlockDefault
                ? (layout) =>
                    onSaveBlockDefault('page1', 'ministersAndNote', layout)
                : undefined
            }
          />
        </CollapsibleTuningDrawer>
      </section>

      {/* 教会ヘッダー（折りたたみ） */}
      <section
        id="editor-section-p1-church-header"
        data-editor-section="p1-church-header"
        className={`rounded-lg border border-slate-200 bg-white shadow-2xs ${highlightClass('p1-church-header')}`}
      >
        <div className="flex items-center justify-between gap-2 px-3.5 py-2">
          <button
            type="button"
            onClick={() => setHeaderOpen((v) => !v)}
            className="flex flex-1 cursor-pointer items-center gap-1.5 py-0.5 text-left text-xs font-bold text-slate-700 hover:text-indigo-700"
          >
            {headerOpen ? (
              <ChevronDown className="h-4 w-4 shrink-0" />
            ) : (
              <ChevronRight className="h-4 w-4 shrink-0" />
            )}
            <span>教会ヘッダー設定（固定情報・イラスト）</span>
          </button>
          <CardTuningToggleButton
            open={headerTuningOpen}
            onToggle={() => setHeaderTuningOpen((v) => !v)}
            isModified={
              isBlockLayoutModified(
                'page1',
                'header',
                density,
                customDefaults,
              ) || isHeaderLayoutModifiedFromDefault
            }
            label="教会ヘッダーの文字サイズ・行間・サイズ・位置を微調整"
            compact
          />
        </div>
        {headerTuningOpen && (
          <div className="border-t border-slate-200 px-3.5 pb-3">
            <CollapsibleTuningDrawer open={headerTuningOpen}>
              <div className="space-y-2">
                <BlockOffsetsEditor
                  title="教会ヘッダーの調整（基準値からの差）"
                  pageKey="page1"
                  density={density}
                  blockKey="header"
                  customDefaults={customDefaults}
                  onChangeDensity={onChangeDensity}
                  onSaveDefault={
                    onSaveBlockDefault
                      ? (layout) =>
                          onSaveBlockDefault('page1', 'header', layout)
                      : undefined
                  }
                />
                <div className="space-y-2.5 rounded-md border border-slate-200 bg-slate-50/70 p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span className="text-[11px] font-bold text-slate-700">
                        サイズ・位置の独立調整
                      </span>
                      {hasSavedHeaderDefault && (
                        <span className="shrink-0 rounded bg-indigo-100 px-1.5 py-0.5 text-[9.5px] font-semibold text-indigo-700">
                          基準設定済
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={!isHeaderLayoutModifiedFromFactory}
                      title="初期定義値（工場出荷時）に戻す"
                      onClick={() =>
                        onUpdateDoc((prev) => ({
                          ...prev,
                          churchHeader: {
                            ...prev.churchHeader,
                            layout: cloneDefaultChurchHeaderLayout(),
                          },
                        }))
                      }
                      className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-medium text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <RotateCcw className="h-2.5 w-2.5" />
                      既定値に戻す
                    </button>
                  </div>

                  <div className="space-y-1">
                    <div className="text-[11px] font-semibold text-slate-700">
                      教会イラスト
                    </div>
                    <HeaderSliderRow
                      label="サイズ"
                      ariaLabel="教会イラストのサイズ"
                      value={headerLayout.illustration.scale}
                      min={HEADER_LAYOUT_BOUNDS.illustration.scale.min}
                      max={HEADER_LAYOUT_BOUNDS.illustration.scale.max}
                      step={HEADER_LAYOUT_BOUNDS.illustration.scale.step}
                      displayValue={`${headerLayout.illustration.scale}%`}
                      onChange={(v) =>
                        updateHeaderLayout('illustration', { scale: v })
                      }
                    />
                    <HeaderSliderRow
                      label="X軸(左右)"
                      ariaLabel="教会イラストのX軸位置"
                      value={headerLayout.illustration.offsetX}
                      min={HEADER_LAYOUT_BOUNDS.illustration.offsetX.min}
                      max={HEADER_LAYOUT_BOUNDS.illustration.offsetX.max}
                      step={HEADER_LAYOUT_BOUNDS.illustration.offsetX.step}
                      displayValue={`${headerLayout.illustration.offsetX > 0 ? '+' : ''}${headerLayout.illustration.offsetX.toFixed(1)}mm`}
                      onChange={(v) =>
                        updateHeaderLayout('illustration', { offsetX: v })
                      }
                    />
                    <HeaderSliderRow
                      label="Y軸(上下)"
                      ariaLabel="教会イラストのY軸位置"
                      value={headerLayout.illustration.offsetY}
                      min={HEADER_LAYOUT_BOUNDS.illustration.offsetY.min}
                      max={HEADER_LAYOUT_BOUNDS.illustration.offsetY.max}
                      step={HEADER_LAYOUT_BOUNDS.illustration.offsetY.step}
                      displayValue={`${headerLayout.illustration.offsetY > 0 ? '+' : ''}${headerLayout.illustration.offsetY.toFixed(1)}mm`}
                      onChange={(v) =>
                        updateHeaderLayout('illustration', { offsetY: v })
                      }
                    />
                  </div>

                  <div className="space-y-1 border-t border-slate-200 pt-2">
                    <div className="text-[11px] font-semibold text-slate-700">
                      「週報」タイトル
                    </div>
                    <HeaderSliderRow
                      label="サイズ"
                      ariaLabel="週報タイトルのサイズ"
                      value={headerLayout.bulletinTitle.scale}
                      min={HEADER_LAYOUT_BOUNDS.title.scale.min}
                      max={HEADER_LAYOUT_BOUNDS.title.scale.max}
                      step={HEADER_LAYOUT_BOUNDS.title.scale.step}
                      displayValue={`${headerLayout.bulletinTitle.scale}%`}
                      onChange={(v) =>
                        updateHeaderLayout('bulletinTitle', { scale: v })
                      }
                    />
                    <HeaderSliderRow
                      label="X軸(左右)"
                      ariaLabel="週報タイトルのX軸位置"
                      value={headerLayout.bulletinTitle.offsetX}
                      min={HEADER_LAYOUT_BOUNDS.title.offsetX.min}
                      max={HEADER_LAYOUT_BOUNDS.title.offsetX.max}
                      step={HEADER_LAYOUT_BOUNDS.title.offsetX.step}
                      displayValue={`${headerLayout.bulletinTitle.offsetX > 0 ? '+' : ''}${headerLayout.bulletinTitle.offsetX.toFixed(1)}mm`}
                      onChange={(v) =>
                        updateHeaderLayout('bulletinTitle', { offsetX: v })
                      }
                    />
                  </div>

                  <div className="space-y-1 border-t border-slate-200 pt-2">
                    <div className="text-[11px] font-semibold text-slate-700">
                      教団名
                    </div>
                    <HeaderSliderRow
                      label="サイズ"
                      ariaLabel="教団名のサイズ"
                      value={headerLayout.denomination.scale}
                      min={HEADER_LAYOUT_BOUNDS.title.scale.min}
                      max={HEADER_LAYOUT_BOUNDS.title.scale.max}
                      step={HEADER_LAYOUT_BOUNDS.title.scale.step}
                      displayValue={`${headerLayout.denomination.scale}%`}
                      onChange={(v) =>
                        updateHeaderLayout('denomination', { scale: v })
                      }
                    />
                    <HeaderSliderRow
                      label="X軸(左右)"
                      ariaLabel="教団名のX軸位置"
                      value={headerLayout.denomination.offsetX}
                      min={HEADER_LAYOUT_BOUNDS.title.offsetX.min}
                      max={HEADER_LAYOUT_BOUNDS.title.offsetX.max}
                      step={HEADER_LAYOUT_BOUNDS.title.offsetX.step}
                      displayValue={`${headerLayout.denomination.offsetX > 0 ? '+' : ''}${headerLayout.denomination.offsetX.toFixed(1)}mm`}
                      onChange={(v) =>
                        updateHeaderLayout('denomination', { offsetX: v })
                      }
                    />
                  </div>

                  <div className="space-y-1 border-t border-slate-200 pt-2">
                    <div className="text-[11px] font-semibold text-slate-700">
                      教会名
                    </div>
                    <HeaderSliderRow
                      label="サイズ"
                      ariaLabel="教会名のサイズ"
                      value={headerLayout.churchName.scale}
                      min={HEADER_LAYOUT_BOUNDS.title.scale.min}
                      max={HEADER_LAYOUT_BOUNDS.title.scale.max}
                      step={HEADER_LAYOUT_BOUNDS.title.scale.step}
                      displayValue={`${headerLayout.churchName.scale}%`}
                      onChange={(v) =>
                        updateHeaderLayout('churchName', { scale: v })
                      }
                    />
                    <HeaderSliderRow
                      label="X軸(左右)"
                      ariaLabel="教会名のX軸位置"
                      value={headerLayout.churchName.offsetX}
                      min={HEADER_LAYOUT_BOUNDS.title.offsetX.min}
                      max={HEADER_LAYOUT_BOUNDS.title.offsetX.max}
                      step={HEADER_LAYOUT_BOUNDS.title.offsetX.step}
                      displayValue={`${headerLayout.churchName.offsetX > 0 ? '+' : ''}${headerLayout.churchName.offsetX.toFixed(1)}mm`}
                      onChange={(v) =>
                        updateHeaderLayout('churchName', { offsetX: v })
                      }
                    />
                  </div>

                  <div className="space-y-1 border-t border-slate-200 pt-2">
                    <div className="text-[11px] font-semibold text-slate-700">
                      下部情報ブロック（創立・牧師・住所・連絡先）
                    </div>
                    <HeaderSliderRow
                      label="文字サイズ"
                      ariaLabel="下部情報ブロックの文字サイズ"
                      value={headerLayout.infoBlock.fontScale}
                      min={HEADER_LAYOUT_BOUNDS.infoBlock.fontScale.min}
                      max={HEADER_LAYOUT_BOUNDS.infoBlock.fontScale.max}
                      step={HEADER_LAYOUT_BOUNDS.infoBlock.fontScale.step}
                      displayValue={`${headerLayout.infoBlock.fontScale}%`}
                      onChange={(v) =>
                        updateHeaderLayout('infoBlock', { fontScale: v })
                      }
                    />
                    <HeaderSliderRow
                      label="行間"
                      ariaLabel="下部情報ブロックの行間"
                      value={headerLayout.infoBlock.lineHeight}
                      min={HEADER_LAYOUT_BOUNDS.infoBlock.lineHeight.min}
                      max={HEADER_LAYOUT_BOUNDS.infoBlock.lineHeight.max}
                      step={HEADER_LAYOUT_BOUNDS.infoBlock.lineHeight.step}
                      displayValue={headerLayout.infoBlock.lineHeight.toFixed(2)}
                      onChange={(v) =>
                        updateHeaderLayout('infoBlock', { lineHeight: v })
                      }
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-1.5 border-t border-slate-200 pt-2">
                    <button
                      type="button"
                      onClick={handleSaveHeaderLayoutAsDefault}
                      className={`inline-flex cursor-pointer items-center gap-1 rounded border px-2 py-1 text-[10.5px] font-semibold transition ${
                        headerDefaultSavedFeedback
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                          : 'border-indigo-200 bg-indigo-50/70 text-indigo-700 hover:bg-indigo-100'
                      }`}
                    >
                      {headerDefaultSavedFeedback ? (
                        <>
                          <Check className="h-3 w-3" />
                          <span>保存しました</span>
                        </>
                      ) : (
                        <>
                          <Save className="h-3 w-3" />
                          <span>現在の設定をデフォルトに保存</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={handleResetHeaderLayoutToSavedDefault}
                      className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[10.5px] font-medium text-slate-600 transition hover:bg-slate-100"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>デフォルト値に戻す</span>
                    </button>
                  </div>
                </div>
              </div>
            </CollapsibleTuningDrawer>
          </div>
        )}
        {headerOpen && (
          <div className="space-y-2.5 border-t border-slate-200 p-3.5">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={churchHeader.showIllustration}
                onChange={(e) =>
                  onUpdateDoc((prev) => ({
                    ...prev,
                    churchHeader: {
                      ...prev.churchHeader,
                      showIllustration: e.target.checked,
                    },
                  }))
                }
                className="accent-indigo-600"
              />
              会堂ペン画イラストを表示する
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={illustrationFileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif"
                aria-label="イラスト画像ファイルを選択"
                onChange={handleIllustrationUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => illustrationFileInputRef.current?.click()}
                className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
              >
                <ImageIcon className="h-3.5 w-3.5" />
                イラスト画像を変更
              </button>
              <button
                type="button"
                disabled={!hasCustomIllustration}
                onClick={() => {
                  setIllustrationError(null)
                  onUpdateDoc((prev) => ({
                    ...prev,
                    churchHeader: {
                      ...prev.churchHeader,
                      customIllustrationDataUrl: '',
                    },
                  }))
                }}
                className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <RotateCcw className="h-3 w-3" />
                初期イラストに戻す
              </button>
              {hasCustomIllustration && (
                <span className="text-[11px] font-medium text-emerald-700">
                  カスタム画像適用中
                </span>
              )}
            </div>
            {illustrationError && (
              <p className="rounded border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] text-red-700">
                {illustrationError}
              </p>
            )}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  教団名
                </label>
                <PlainInput
                  value={churchHeader.denomination}
                  onChange={(v) =>
                    onUpdateDoc((prev) => ({
                      ...prev,
                      churchHeader: { ...prev.churchHeader, denomination: v },
                    }))
                  }
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  教会名
                </label>
                <PlainInput
                  value={churchHeader.churchName}
                  onChange={(v) =>
                    onUpdateDoc((prev) => ({
                      ...prev,
                      churchHeader: { ...prev.churchHeader, churchName: v },
                    }))
                  }
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  創立表記
                </label>
                <PlainInput
                  value={churchHeader.founded}
                  onChange={(v) =>
                    onUpdateDoc((prev) => ({
                      ...prev,
                      churchHeader: { ...prev.churchHeader, founded: v },
                    }))
                  }
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  牧師
                </label>
                <PlainInput
                  value={churchHeader.pastors}
                  onChange={(v) =>
                    onUpdateDoc((prev) => ({
                      ...prev,
                      churchHeader: { ...prev.churchHeader, pastors: v },
                    }))
                  }
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">
                住所
              </label>
              <PlainInput
                value={churchHeader.address}
                onChange={(v) =>
                  onUpdateDoc((prev) => ({
                    ...prev,
                    churchHeader: { ...prev.churchHeader, address: v },
                  }))
                }
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  TEL / FAX
                </label>
                <PlainInput
                  value={churchHeader.contact}
                  onChange={(v) =>
                    onUpdateDoc((prev) => ({
                      ...prev,
                      churchHeader: { ...prev.churchHeader, contact: v },
                    }))
                  }
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  Homepage
                </label>
                <PlainInput
                  value={churchHeader.homepage}
                  onChange={(v) =>
                    onUpdateDoc((prev) => ({
                      ...prev,
                      churchHeader: { ...prev.churchHeader, homepage: v },
                    }))
                  }
                />
              </div>
            </div>
          </div>
        )}
      </section>

      {/* 下部注記（折りたたみ） */}
      <section
        id="editor-section-p1-note"
        data-editor-section="p1-note"
        className={`rounded-lg border border-slate-200 bg-white shadow-2xs ${highlightClass('p1-note')}`}
      >
        <button
          type="button"
          onClick={() => setNoteOpen((v) => !v)}
          className="flex w-full cursor-pointer items-center justify-between px-3.5 py-2.5 text-left text-xs font-bold text-slate-700 hover:bg-slate-50"
        >
          <span className="flex items-center gap-1.5">
            <span>下部注記（起立案内）</span>
            {isBottomNoteOffsetModified && (
              <span
                data-testid="bottom-note-offset-modified-dot"
                className="h-2 w-2 shrink-0 rounded-full bg-indigo-600"
                title="Y軸位置を既定値から変更中"
              />
            )}
          </span>
          {noteOpen ? (
            <ChevronDown className="h-4 w-4" />
          ) : (
            <ChevronRight className="h-4 w-4" />
          )}
        </button>
        {noteOpen && (
          <div className="space-y-2.5 border-t border-slate-200 p-3.5">
            <PlainTextarea
              rows={2}
              value={page1.bottomNote}
              onChange={(v) => updatePage1('bottomNote', v)}
            />
            <div className="space-y-1.5 rounded-md border border-slate-200 bg-slate-50/70 p-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-slate-700">
                  表示位置の微調整
                </span>
                <button
                  type="button"
                  disabled={!isBottomNoteOffsetModified}
                  onClick={() =>
                    updatePage1('bottomNoteOffsetY', DEFAULT_BOTTOM_NOTE_OFFSET_Y)
                  }
                  className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-medium text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <RotateCcw className="h-2.5 w-2.5" />
                  既定値に戻す
                </button>
              </div>
              <HeaderSliderRow
                label="Y軸(上下)"
                ariaLabel="下部注記のY軸位置"
                value={bottomNoteOffsetY}
                min={BOTTOM_NOTE_OFFSET_Y_BOUNDS.min}
                max={BOTTOM_NOTE_OFFSET_Y_BOUNDS.max}
                step={BOTTOM_NOTE_OFFSET_Y_BOUNDS.step}
                displayValue={`${bottomNoteOffsetY > 0 ? '+' : ''}${bottomNoteOffsetY.toFixed(1)}mm`}
                onChange={(v) => updatePage1('bottomNoteOffsetY', v)}
              />
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
