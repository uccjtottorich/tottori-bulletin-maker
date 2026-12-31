import { confirmMeetingDelete } from './meetingActions'
import { useState } from 'react'
import {
  ArrowDown,
  ArrowDownAZ,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  Plus,
  Trash2,
} from 'lucide-react'
import type {
  AnniversaryEntry,
  BulletinDocument,
  CustomDefaultsStore,
  CustomLayoutDefault,
  EditorSectionId,
  LongLabelStyle,
  MeetingReportItem,
  OfferingAmountItem,
  OfferingAmountPosition,
  OfferingData,
  PageDensitySettings,
  PageKey,
  SpecialOfferingEntry,
} from '../../types/bulletin'
import {
  DEFAULT_OFFERING_LONG_LABEL_LETTER_SPACING_EM,
  DEFAULT_OFFERING_LONG_LABEL_SCALE_X,
  isOfferingLabelStyleModified,
  OFFERING_LONG_LABEL_BOUNDS,
} from '../../utils/autoFit'
import {
  getEffectiveOfferingLongLabelDefault,
  isBlockLayoutModified,
} from '../../utils/customDefaults'
import {
  buildOfferingPositionOptions,
  DEFAULT_OFFERING_AMOUNT_POSITION,
  makeSpecialOfferingPosition,
  resolveOfferingAmountPosition,
} from '../../utils/offeringPositions'
import {
  formatOfferingAmount,
  normalizeMeetingReportCount,
} from '../../utils/textSanitize'
import {
  findUnregisteredOfferingNames,
  getOfferingTextsForTarget,
  loadYomiganaDict,
  mergeYomiganaDict,
  type OfferingSortTarget,
  saveYomiganaDict,
  sortOfferingsData,
  type UnregisteredOfferingName,
  type YomiganaDict,
} from '../../utils/yomiganaDict'
import { PlainInput, PlainTextarea } from '../PlainInputs'
import { YomiganaDictModal } from '../YomiganaDictModal'
import { YomiganaPromptModal } from '../YomiganaPromptModal'
import {
  BlockOffsetsEditor,
  CardTuningToggleButton,
  CollapsibleTuningDrawer,
  LongLabelStyleEditor,
  OfferingItemLabelTuningPanel,
} from './CardTuningPanel'
import { EditorMenu, EditorSection } from './EditorMenu'
import { PageImagesSection } from './PageImagesSection'

interface Page3EditorProps {
  children?: React.ReactNode
  doc: BulletinDocument
  customDefaults?: CustomDefaultsStore
  onUpdateDoc: (updater: (prev: BulletinDocument) => BulletinDocument) => void
  onChangeDensity: (next: PageDensitySettings) => void
  onSaveBlockDefault?: (
    pageKey: PageKey,
    blockKey: string,
    layout: CustomLayoutDefault,
  ) => void
  onSaveOfferingLongLabelDefault?: (style: LongLabelStyle) => void
  onJumpToPage2Notices: () => void
  yomiganaDict?: YomiganaDict
  onChangeYomiganaDict?: (next: YomiganaDict) => void
  onOpenYomiganaDictModal?: () => void
  onBeforeBulkChange?: (undoLabel: string, toastMessage?: string) => void
  onToast?: (message: string, tone?: 'info' | 'error') => void
  highlightedSection?: EditorSectionId | null
  expandRequest?: { sectionId: EditorSectionId; seq: number } | null
  selectedImageId?: string | null
  onSelectImage?: (imageId: string | null) => void
}

export function Page3Editor({
  children,
  doc,
  customDefaults,
  onUpdateDoc,
  onChangeDensity,
  onSaveBlockDefault,
  onSaveOfferingLongLabelDefault,
  onJumpToPage2Notices,
  yomiganaDict,
  onChangeYomiganaDict,
  onOpenYomiganaDictModal,
  onBeforeBulkChange,
  onToast,
  highlightedSection,
  expandRequest,
  selectedImageId,
  onSelectImage,
}: Page3EditorProps) {
  const [noticesTuningOpen, setNoticesTuningOpen] = useState(false)
  const [anniversariesTuningOpen, setAnniversariesTuningOpen] = useState(false)
  const [offeringsTuningOpen, setOfferingsTuningOpen] = useState(false)
  const [reportsTuningOpen, setReportsTuningOpen] = useState(false)
  const [openSpecialTuningIds, setOpenSpecialTuningIds] = useState<
    Record<string, boolean>
  >({})
  const [localYomiganaDict, setLocalYomiganaDict] = useState<YomiganaDict>(
    () => (yomiganaDict !== undefined ? {} : loadYomiganaDict()),
  )
  const [localDictModalOpen, setLocalDictModalOpen] = useState(false)
  const [pendingSort, setPendingSort] = useState<{
    target: OfferingSortTarget
    missingNames: UnregisteredOfferingName[]
  } | null>(null)

  const activeYomiganaDict = yomiganaDict ?? localYomiganaDict
  const setActiveYomiganaDict = (next: YomiganaDict) => {
    if (onChangeYomiganaDict) {
      onChangeYomiganaDict(next)
    } else {
      setLocalYomiganaDict(next)
      saveYomiganaDict(next)
    }
  }

  const executeSortWithDict = (
    target: OfferingSortTarget,
    dictToUse: YomiganaDict,
  ) => {
    const { next, changed } = sortOfferingsData(
      page3.offerings,
      dictToUse,
      target,
    )
    if (!changed) {
      onToast?.('すでに50音順になっています')
      return
    }
    onBeforeBulkChange?.(
      '献金者名簿の50音順並べ替え前の状態',
      '献金者名簿を50音順に並べ替えました',
    )
    onUpdateDoc((prev) => ({
      ...prev,
      page3: {
        ...prev.page3,
        offerings: next,
      },
    }))
  }

  const requestOfferingSort = (target: OfferingSortTarget) => {
    const texts = getOfferingTextsForTarget(page3.offerings, target)
    const missingNames = findUnregisteredOfferingNames(
      texts,
      activeYomiganaDict,
    )
    if (missingNames.length > 0) {
      setPendingSort({ target, missingNames })
      return
    }
    executeSortWithDict(target, activeYomiganaDict)
  }

  const handleConfirmPromptSort = (entries: Record<string, string>) => {
    if (!pendingSort) return
    const merged =
      Object.keys(entries).length > 0
        ? mergeYomiganaDict(activeYomiganaDict, entries)
        : activeYomiganaDict
    if (Object.keys(entries).length > 0) {
      setActiveYomiganaDict(merged)
    }
    const target = pendingSort.target
    setPendingSort(null)
    executeSortWithDict(target, merged)
  }

  const { page3, notices } = doc
  const page3Images = page3.pageImages ?? []
  const density = doc.density.page3
  const page3Notices = notices.filter((n) => n.page === 3)

  const updateAnniversaries = (
    category: 'birth' | 'baptism' | 'memorial',
    next: AnniversaryEntry[],
  ) => {
    onUpdateDoc((prev) => ({
      ...prev,
      page3: {
        ...prev.page3,
        anniversaries: {
          ...prev.page3.anniversaries,
          [category]: next,
        },
      },
    }))
  }

  const updateOffering = <K extends keyof OfferingData>(
    key: K,
    value: OfferingData[K],
  ) => {
    onUpdateDoc((prev) => ({
      ...prev,
      page3: {
        ...prev.page3,
        offerings: { ...prev.page3.offerings, [key]: value },
      },
    }))
  }

  const extraAmounts = page3.offerings.extraAmounts ?? []

  const updateExtraAmounts = (next: OfferingAmountItem[]) => {
    updateOffering('extraAmounts', next)
  }

  const addExtraAmount = () => {
    updateExtraAmounts([
      ...extraAmounts,
      {
        id: `amt-${Date.now()}-${extraAmounts.length}`,
        label: '',
        amount: '',
        position: DEFAULT_OFFERING_AMOUNT_POSITION,
      },
    ])
  }

  const updateExtraAmountItem = (
    id: string,
    patch: Partial<OfferingAmountItem>,
  ) => {
    updateExtraAmounts(
      extraAmounts.map((item) =>
        item.id === id ? { ...item, ...patch } : item,
      ),
    )
  }

  const moveExtraAmount = (idx: number, delta: -1 | 1) => {
    const target = idx + delta
    if (target < 0 || target >= extraAmounts.length) return
    const copy = [...extraAmounts]
    const [removed] = copy.splice(idx, 1)
    copy.splice(target, 0, removed)
    updateExtraAmounts(copy)
  }

  const removeExtraAmount = (id: string) => {
    updateExtraAmounts(extraAmounts.filter((item) => item.id !== id))
  }

  const specialOfferings = page3.offerings.specialOfferings ?? []

  const updateSpecialOfferings = (next: SpecialOfferingEntry[]) => {
    updateOffering('specialOfferings', next)
  }

  const addSpecialOffering = () => {
    updateSpecialOfferings([
      ...specialOfferings,
      {
        id: `sp-${Date.now()}-${specialOfferings.length}`,
        label: '',
        names: '',
        cumulative: '',
      },
    ])
  }

  const updateSpecialOfferingItem = (
    id: string,
    patch: Partial<SpecialOfferingEntry>,
  ) => {
    updateSpecialOfferings(
      specialOfferings.map((item) =>
        item.id === id ? { ...item, ...patch } : item,
      ),
    )
  }

  const moveSpecialOffering = (idx: number, delta: -1 | 1) => {
    const target = idx + delta
    if (target < 0 || target >= specialOfferings.length) return
    const copy = [...specialOfferings]
    const [removed] = copy.splice(idx, 1)
    copy.splice(target, 0, removed)
    updateSpecialOfferings(copy)
  }

  const removeSpecialOffering = (id: string) => {
    const targetPosition = makeSpecialOfferingPosition(id)
    onUpdateDoc((prev) => {
      const prevOff = prev.page3.offerings
      const nextSpecials = (prevOff.specialOfferings ?? []).filter(
        (item) => item.id !== id,
      )
      const prevExtras = prevOff.extraAmounts ?? []
      const hasLinkedExtras = prevExtras.some(
        (item) => item.position === targetPosition,
      )
      return {
        ...prev,
        page3: {
          ...prev.page3,
          offerings: {
            ...prevOff,
            specialOfferings: nextSpecials,
            ...(hasLinkedExtras
              ? {
                  extraAmounts: prevExtras.map((item) =>
                    item.position === targetPosition
                      ? { ...item, position: 'bottom' }
                      : item,
                  ),
                }
              : {}),
          },
        },
      }
    })
  }

  const updateReports = (next: MeetingReportItem[]) => {
    onUpdateDoc((prev) => ({
      ...prev,
      page3: { ...prev.page3, meetingReports: next },
    }))
  }

  const offeringLongScaleX =
    page3.offeringLongLabelScaleX ?? DEFAULT_OFFERING_LONG_LABEL_SCALE_X
  const offeringLongLetterSpacingEm =
    page3.offeringLongLabelLetterSpacingEm ??
    DEFAULT_OFFERING_LONG_LABEL_LETTER_SPACING_EM
  const sectionOfferingLongStyle: LongLabelStyle = {
    scaleX: offeringLongScaleX,
    letterSpacingEm: offeringLongLetterSpacingEm,
  }
  const offeringDefault = getEffectiveOfferingLongLabelDefault(customDefaults)

  const isOfferingsModified =
    isBlockLayoutModified('page3', 'offerings', density, customDefaults) ||
    offeringLongScaleX !== offeringDefault.scaleX ||
    Math.abs(offeringLongLetterSpacingEm - offeringDefault.letterSpacingEm) >
      1e-6

  const highlightClass = (id: EditorSectionId) =>
    highlightedSection === id ? 'editor-section-highlight' : ''

  return (
    <EditorMenu
      initial="p3-anniversaries"
      expandRequest={expandRequest}
      pageControls={children}
      items={[
        {
          id: 'p3-anniversaries',
          title: '今週の記念日',
          help: '誕生・受洗・就眠の日付と氏名',
          summary: `${page3.anniversariesPage ?? 3}面`,
        },
        {
          id: 'p3-offerings',
          title: '献金報告',
          help: '礼拝献金・月定献金・特別献金',
          summary: `${page3.offeringsPage ?? 3}面`,
        },
        {
          id: 'p3-meeting-reports',
          title: '集会報告',
          help: '集会名・開催日・出席人数',
          summary: `${page3.meetingReports.length}件・${page3.meetingReportsPage ?? 3}面`,
        },
        {
          id: 'p3-notices',
          title: 'お知らせ（後半）',
          help: '案内の本文・2面への移動',
          summary: `${page3Notices.length}件`,
        },
        {
          id: 'p3-images',
          title: '挿入画像（フリー配置）',
          help: '余白のイラスト・写真・QR',
          summary: page3Images.length > 0 ? `${page3Images.length}枚` : 'なし',
        },
      ]}
    >
      {/* 3面配置のお知らせサマリ＋クイック編集 */}
      <EditorSection
        sectionId="p3-notices"
        className={`rounded-lg border border-amber-200 bg-amber-50/40 p-3.5 shadow-2xs ${highlightClass('p3-notices')}`}
      >
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-800">
            【お知らせ（後半）】<span className="text-xs font-medium">3面配置（{page3Notices.length}件）</span>
          </h3>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onJumpToPage2Notices}
              className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="h-3 w-3" />
              全お知らせ一覧へ
            </button>
            <CardTuningToggleButton
              open={noticesTuningOpen}
              onToggle={() => setNoticesTuningOpen((v) => !v)}
              isModified={isBlockLayoutModified(
                'page3',
                'notices',
                density,
                customDefaults,
              )}
              label="3面お知らせの文字サイズ・行間・間隔を微調整"
            />
          </div>
        </div>

        <CollapsibleTuningDrawer open={noticesTuningOpen}>
          <div className="mb-2.5">
            <BlockOffsetsEditor
              title="3面お知らせの調整（基準値からの差）"
              pageKey="page3"
              density={density}
              blockKey="notices"
              customDefaults={customDefaults}
              onChangeDensity={onChangeDensity}
              onSaveDefault={
                onSaveBlockDefault
                  ? (layout) => onSaveBlockDefault('page3', 'notices', layout)
                  : undefined
              }
            />
          </div>
        </CollapsibleTuningDrawer>

        {page3Notices.length === 0 ? (
          <p className="text-xs text-slate-500">
            3面に配置されたお知らせはありません（2面編集画面から3面へ移動できます）。
          </p>
        ) : (
          <div className="space-y-2.5">
            {page3Notices.map((notice) => (
              <div
                key={notice.id}
                className="rounded-md border border-amber-200 bg-white p-2.5"
              >
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-800">
                    {notice.title || '（無題のお知らせ）'}{' '}
                    <span className="font-normal text-slate-500">
                      {notice.tag}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateDoc((prev) => ({
                        ...prev,
                        notices: prev.notices.map((n) =>
                          n.id === notice.id ? { ...n, page: 2 } : n,
                        ),
                      }))
                    }
                    className="cursor-pointer rounded border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
                  >
                    2面へ移動
                  </button>
                </div>
                <PlainTextarea
                  rows={2}
                  value={notice.body}
                  onChange={(v) =>
                    onUpdateDoc((prev) => ({
                      ...prev,
                      notices: prev.notices.map((n) =>
                        n.id === notice.id ? { ...n, body: v } : n,
                      ),
                    }))
                  }
                />
              </div>
            ))}
          </div>
        )}
      </EditorSection>

      {/* 今週の記念日 */}
      <EditorSection
        sectionId="p3-anniversaries"
        className={`rounded-lg border border-slate-200 bg-white p-3.5 shadow-2xs ${highlightClass('p3-anniversaries')}`}
      >
        <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-800">【今週の記念日】</h3>
            <p className="text-[11px] text-slate-500">
              該当者が0件の区分はプレビュー・印刷時に自動で非表示になります
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <div
              role="group"
              aria-label="今週の記念日の出力ページ"
              className="inline-flex rounded-md border border-slate-300 bg-white p-0.5 text-[11px]"
            >
              <button
                type="button"
                aria-pressed={(page3.anniversariesPage ?? 3) === 2}
                onClick={() =>
                  onUpdateDoc((prev) => ({
                    ...prev,
                    page3: { ...prev.page3, anniversariesPage: 2 },
                  }))
                }
                className={`cursor-pointer rounded px-2 py-0.5 font-semibold transition ${
                  (page3.anniversariesPage ?? 3) === 2
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                2面
              </button>
              <button
                type="button"
                aria-pressed={(page3.anniversariesPage ?? 3) === 3}
                onClick={() =>
                  onUpdateDoc((prev) => ({
                    ...prev,
                    page3: { ...prev.page3, anniversariesPage: 3 },
                  }))
                }
                className={`cursor-pointer rounded px-2 py-0.5 font-semibold transition ${
                  (page3.anniversariesPage ?? 3) === 3
                    ? 'bg-amber-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                3面
              </button>
            </div>
            <CardTuningToggleButton
              open={anniversariesTuningOpen}
              onToggle={() => setAnniversariesTuningOpen((v) => !v)}
              isModified={isBlockLayoutModified(
                'page3',
                'anniversaries',
                density,
                customDefaults,
              )}
              label="今週の記念日の文字サイズ・行間・間隔を微調整"
            />
          </div>
        </div>

        <CollapsibleTuningDrawer open={anniversariesTuningOpen}>
          <div className="mb-3">
            <BlockOffsetsEditor
              title="今週の記念日の調整（基準値からの差）"
              pageKey="page3"
              density={density}
              blockKey="anniversaries"
              customDefaults={customDefaults}
              onChangeDensity={onChangeDensity}
              onSaveDefault={
                onSaveBlockDefault
                  ? (layout) =>
                      onSaveBlockDefault('page3', 'anniversaries', layout)
                  : undefined
              }
            />
          </div>
        </CollapsibleTuningDrawer>

        <div className="space-y-4">
          <AnniversaryEditorGroup
            label="誕生"
            entries={page3.anniversaries.birth}
            onChange={(next) => updateAnniversaries('birth', next)}
          />
          <AnniversaryEditorGroup
            label="受洗"
            entries={page3.anniversaries.baptism}
            onChange={(next) => updateAnniversaries('baptism', next)}
          />
          <AnniversaryEditorGroup
            label="就眠"
            entries={page3.anniversaries.memorial}
            onChange={(next) => updateAnniversaries('memorial', next)}
          />
        </div>
      </EditorSection>

      {/* 献金報告 */}
      <EditorSection
        sectionId="p3-offerings"
        className={`rounded-lg border border-slate-200 bg-white p-3.5 shadow-2xs ${highlightClass('p3-offerings')}`}
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-800">【献金報告】</h3>
          <div className="flex items-center gap-1.5">
            <div
              role="group"
              aria-label="献金報告の出力ページ"
              className="inline-flex rounded-md border border-slate-300 bg-white p-0.5 text-[11px]"
            >
              <button
                type="button"
                aria-pressed={(page3.offeringsPage ?? 3) === 2}
                onClick={() =>
                  onUpdateDoc((prev) => ({
                    ...prev,
                    page3: { ...prev.page3, offeringsPage: 2 },
                  }))
                }
                className={`cursor-pointer rounded px-2 py-0.5 font-semibold transition ${
                  (page3.offeringsPage ?? 3) === 2
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                2面
              </button>
              <button
                type="button"
                aria-pressed={(page3.offeringsPage ?? 3) === 3}
                onClick={() =>
                  onUpdateDoc((prev) => ({
                    ...prev,
                    page3: { ...prev.page3, offeringsPage: 3 },
                  }))
                }
                className={`cursor-pointer rounded px-2 py-0.5 font-semibold transition ${
                  (page3.offeringsPage ?? 3) === 3
                    ? 'bg-amber-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                3面
              </button>
            </div>
            <CardTuningToggleButton
              open={offeringsTuningOpen}
              onToggle={() => setOfferingsTuningOpen((v) => !v)}
              isModified={isOfferingsModified}
              label="献金報告の間隔・長めラベル幅を微調整"
            />
          </div>
        </div>

        <CollapsibleTuningDrawer open={offeringsTuningOpen}>
          <div className="mb-3 space-y-2">
            <BlockOffsetsEditor
              title="献金報告の調整（基準値からの差）"
              pageKey="page3"
              density={density}
              blockKey="offerings"
              customDefaults={customDefaults}
              onChangeDensity={onChangeDensity}
              onSaveDefault={
                onSaveBlockDefault
                  ? (layout) => onSaveBlockDefault('page3', 'offerings', layout)
                  : undefined
              }
            />
            <LongLabelStyleEditor
              title="献金報告の長めラベル調整（（クリスマス）等）"
              scaleX={offeringLongScaleX}
              letterSpacingEm={offeringLongLetterSpacingEm}
              defaultScaleX={offeringDefault.scaleX}
              defaultLetterSpacingEm={offeringDefault.letterSpacingEm}
              hasCustomDefault={Boolean(customDefaults?.offeringLongLabel)}
              bounds={OFFERING_LONG_LABEL_BOUNDS}
              onSaveDefault={onSaveOfferingLongLabelDefault}
              onChange={(patch) =>
                onUpdateDoc((prev) => ({
                  ...prev,
                  page3: {
                    ...prev.page3,
                    ...(patch.scaleX !== undefined
                      ? { offeringLongLabelScaleX: patch.scaleX }
                      : {}),
                    ...(patch.letterSpacingEm !== undefined
                      ? {
                          offeringLongLabelLetterSpacingEm:
                            patch.letterSpacingEm,
                        }
                      : {}),
                  },
                }))
              }
            />
          </div>
        </CollapsibleTuningDrawer>

        <div className="space-y-2.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                礼拝献金
              </label>
              <PlainInput
                value={page3.offerings.worshipAmount}
                onChange={(v) => updateOffering('worshipAmount', v)}
                onBlur={() => {
                  const formatted = formatOfferingAmount(
                    page3.offerings.worshipAmount,
                  )
                  if (formatted !== page3.offerings.worshipAmount) {
                    updateOffering('worshipAmount', formatted)
                  }
                }}
                placeholder="例: 20,000円"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                月定献金
              </label>
              <PlainInput
                value={page3.offerings.monthlyAmount}
                onChange={(v) => updateOffering('monthlyAmount', v)}
                onBlur={() => {
                  const formatted = formatOfferingAmount(
                    page3.offerings.monthlyAmount,
                  )
                  if (formatted !== page3.offerings.monthlyAmount) {
                    updateOffering('monthlyAmount', formatted)
                  }
                }}
                placeholder="例: 100,000円"
              />
            </div>
          </div>

          <div className="space-y-1.5 pt-0.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-slate-600">
                金額のみの追加項目
                {extraAmounts.length > 0 ? `（${extraAmounts.length}件）` : ''}
              </span>
              <button
                type="button"
                onClick={addExtraAmount}
                className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
              >
                <Plus className="h-3.5 w-3.5" />
                金額項目を追加
              </button>
            </div>

            {extraAmounts.length > 0 && (() => {
              const positionOptions =
                buildOfferingPositionOptions(specialOfferings)
              return (
                <div className="space-y-1.5">
                  {extraAmounts.map((item, idx) => (
                    <div
                      key={item.id}
                      className="offering-amount-row grid grid-cols-[1fr_7.5rem_auto] items-center gap-1.5 rounded-md border border-slate-200/80 bg-slate-50/50 p-1.5"
                    >
                      <PlainInput
                        aria-label="金額項目名"
                        value={item.label}
                        onChange={(v) =>
                          updateExtraAmountItem(item.id, { label: v })
                        }
                        placeholder="例: キャンドルサービス席上献金"
                      />
                      <PlainInput
                        aria-label="金額"
                        value={item.amount}
                        onChange={(v) =>
                          updateExtraAmountItem(item.id, { amount: v })
                        }
                        onBlur={() => {
                          const formatted = formatOfferingAmount(item.amount)
                          if (formatted !== item.amount) {
                            updateExtraAmountItem(item.id, {
                              amount: formatted,
                            })
                          }
                        }}
                        placeholder="例: 12,345円"
                        className="text-right"
                      />
                      <div className="meeting-actions flex items-center">
                        <button
                          type="button"
                          aria-label="上へ移動"
                          disabled={idx === 0}
                          onClick={() => moveExtraAmount(idx, -1)}
                          className="cursor-pointer rounded p-1 text-slate-400 hover:bg-slate-100 disabled:opacity-30"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          aria-label="下へ移動"
                          disabled={idx === extraAmounts.length - 1}
                          onClick={() => moveExtraAmount(idx, 1)}
                          className="cursor-pointer rounded p-1 text-slate-400 hover:bg-slate-100 disabled:opacity-30"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          aria-label="行を削除"
                          onClick={() => removeExtraAmount(item.id)}
                          className="cursor-pointer rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                      <div className="col-span-full grid grid-cols-[auto_minmax(0,1fr)] items-center gap-1.5">
                        <span className="text-[11px] font-medium whitespace-nowrap text-slate-500">
                          表示位置
                        </span>
                        <select
                          aria-label="表示位置"
                          value={resolveOfferingAmountPosition(
                            item.position,
                            specialOfferings,
                          )}
                          onChange={(e) =>
                            updateExtraAmountItem(item.id, {
                              position: e.target
                                .value as OfferingAmountPosition,
                            })
                          }
                          className="w-full max-w-[18rem] cursor-pointer rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-800 shadow-2xs transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
                        >
                          {positionOptions.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              )
            })()}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-2">
            <span className="text-[11px] font-medium text-slate-600">
              献金者名簿（50音順）
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => requestOfferingSort({ kind: 'all' })}
                className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
              >
                <ArrowDownAZ className="h-3.5 w-3.5" />
                50音順に並べる
              </button>
              <button
                type="button"
                onClick={() =>
                  onOpenYomiganaDictModal
                    ? onOpenYomiganaDictModal()
                    : setLocalDictModalOpen(true)
                }
                className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <BookOpen className="h-3.5 w-3.5 text-slate-500" />
                ふりがな辞書管理（{Object.keys(activeYomiganaDict).length}件）
              </button>
            </div>
          </div>

          <OfferingInputRow
            label="（誕　生）"
            value={page3.offerings.birth}
            onChange={(v) => updateOffering('birth', v)}
            onSort={() => requestOfferingSort({ kind: 'standard', key: 'birth' })}
          />
          <OfferingInputRow
            label="（受　洗）"
            value={page3.offerings.baptism}
            onChange={(v) => updateOffering('baptism', v)}
            onSort={() =>
              requestOfferingSort({ kind: 'standard', key: 'baptism' })
            }
          />
          <OfferingInputRow
            label="（結　婚）"
            value={page3.offerings.marriage}
            onChange={(v) => updateOffering('marriage', v)}
            onSort={() =>
              requestOfferingSort({ kind: 'standard', key: 'marriage' })
            }
          />
          <OfferingInputRow
            label="（就　眠）"
            value={page3.offerings.memorial}
            onChange={(v) => updateOffering('memorial', v)}
            onSort={() =>
              requestOfferingSort({ kind: 'standard', key: 'memorial' })
            }
          />
          <OfferingInputRow
            label="（感　謝）"
            value={page3.offerings.thanksgiving}
            onChange={(v) => updateOffering('thanksgiving', v)}
            onSort={() =>
              requestOfferingSort({ kind: 'standard', key: 'thanksgiving' })
            }
          />
          <OfferingInputRow
            label="（指　定）"
            value={page3.offerings.designated}
            onChange={(v) => updateOffering('designated', v)}
            onSort={() =>
              requestOfferingSort({ kind: 'standard', key: 'designated' })
            }
          />

          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-700">
                特別献金（{specialOfferings.length}件）
              </span>
              <button
                type="button"
                onClick={addSpecialOffering}
                className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
              >
                <Plus className="h-3.5 w-3.5" />
                特別献金を追加
              </button>
            </div>

            {specialOfferings.length > 0 && (
              <div className="space-y-2">
                {specialOfferings.map((sp, idx) => {
                  const effectiveLabel = sp.label.trim() || '特別'
                  const tuningOpen = Boolean(openSpecialTuningIds[sp.id])
                  const labelModified = isOfferingLabelStyleModified(
                    effectiveLabel,
                    sp.labelStyle,
                    sectionOfferingLongStyle,
                  )
                  return (
                    <div
                      key={sp.id}
                      className="rounded-md border border-slate-200 bg-slate-50 p-2.5"
                    >
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-slate-600">
                          特別献金 #{idx + 1}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={!sp.names.trim()}
                            onClick={() =>
                              requestOfferingSort({
                                kind: 'special',
                                id: sp.id,
                              })
                            }
                            aria-label={`${sp.label.trim() || `特別献金 #${idx + 1}`}を50音順に並べる`}
                            title="50音順に並べる"
                            className="inline-flex cursor-pointer items-center gap-0.5 rounded-md border border-indigo-200 bg-white px-1.5 py-1 text-[11px] font-medium text-indigo-700 hover:bg-indigo-50 disabled:cursor-default disabled:opacity-35"
                          >
                            <ArrowDownAZ className="h-3.5 w-3.5" />
                          </button>
                          <CardTuningToggleButton
                            open={tuningOpen}
                            onToggle={() =>
                              setOpenSpecialTuningIds((prev) => ({
                                ...prev,
                                [sp.id]: !prev[sp.id],
                              }))
                            }
                            isModified={labelModified}
                            label={`${sp.label.trim() || `特別献金 #${idx + 1}`}のラベル表示を微調整`}
                          />
                          <div className="flex items-center gap-0.5">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => moveSpecialOffering(idx, -1)}
                              className="cursor-pointer rounded p-1 text-slate-400 hover:bg-slate-200 disabled:opacity-30"
                              title="上へ"
                            >
                              <ArrowUp className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === specialOfferings.length - 1}
                              onClick={() => moveSpecialOffering(idx, 1)}
                              className="cursor-pointer rounded p-1 text-slate-400 hover:bg-slate-200 disabled:opacity-30"
                              title="下へ"
                            >
                              <ArrowDown className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeSpecialOffering(sp.id)}
                              className="cursor-pointer rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                              title="削除"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      </div>

                      <CollapsibleTuningDrawer open={tuningOpen}>
                        <div className="mb-2">
                          <OfferingItemLabelTuningPanel
                            label={sp.label}
                            style={sp.labelStyle}
                            sectionLongStyle={sectionOfferingLongStyle}
                            onChange={(nextStyle) =>
                              updateSpecialOfferingItem(sp.id, {
                                labelStyle: nextStyle,
                              })
                            }
                          />
                        </div>
                      </CollapsibleTuningDrawer>

                      <div className="mb-2 grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="mb-1 block text-[11px] font-medium text-slate-600">
                            特別献金名（イースター/総員/クリスマス等）
                          </label>
                          <PlainInput
                            value={sp.label}
                            onChange={(v) =>
                              updateSpecialOfferingItem(sp.id, { label: v })
                            }
                            placeholder="例: クリスマス / 社会事業"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-medium text-slate-600">
                            累計額
                          </label>
                          <PlainInput
                            value={sp.cumulative}
                            onChange={(v) =>
                              updateSpecialOfferingItem(sp.id, { cumulative: v })
                            }
                            onBlur={() => {
                              const formatted = formatOfferingAmount(
                                sp.cumulative,
                              )
                              if (formatted !== sp.cumulative) {
                                updateSpecialOfferingItem(sp.id, {
                                  cumulative: formatted,
                                })
                              }
                            }}
                            placeholder="例: 120,000円"
                          />
                        </div>
                      </div>
                      <label className="mb-1 block text-[11px] font-medium text-slate-600">
                        特別献金者氏名
                      </label>
                      <PlainTextarea
                        rows={2}
                        value={sp.names}
                        onChange={(v) =>
                          updateSpecialOfferingItem(sp.id, { names: v })
                        }
                        placeholder="氏名（全角スペース区切り）"
                      />
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </EditorSection>

      {/* 集会報告 */}
      <EditorSection
        sectionId="p3-meeting-reports"
        className={`rounded-lg border border-slate-200 bg-white p-3.5 shadow-2xs ${highlightClass('p3-meeting-reports')}`}
      >
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-800">【集会報告】</h3>
          <div className="flex items-center gap-1.5">
            <div
              role="group"
              aria-label="集会報告の出力ページ"
              className="inline-flex rounded-md border border-slate-300 bg-white p-0.5 text-[11px]"
            >
              <button
                type="button"
                aria-pressed={(page3.meetingReportsPage ?? 3) === 3}
                onClick={() =>
                  onUpdateDoc((prev) => ({
                    ...prev,
                    page3: { ...prev.page3, meetingReportsPage: 3 },
                  }))
                }
                className={`cursor-pointer rounded px-2 py-0.5 font-semibold transition ${
                  (page3.meetingReportsPage ?? 3) === 3
                    ? 'bg-amber-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                3面
              </button>
              <button
                type="button"
                aria-pressed={page3.meetingReportsPage === 4}
                onClick={() =>
                  onUpdateDoc((prev) => ({
                    ...prev,
                    page3: { ...prev.page3, meetingReportsPage: 4 },
                  }))
                }
                className={`cursor-pointer rounded px-2 py-0.5 font-semibold transition ${
                  page3.meetingReportsPage === 4
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                4面
              </button>
            </div>
            <button
              type="button"
              onClick={() =>
                onUpdateDoc((prev) => ({
                  ...prev,
                  page3: {
                    ...prev.page3,
                    meetingReports: [
                      {
                        id: `mr-${Date.now()}-${prev.page3.meetingReports.length}`,
                        dateText: '',
                        sameAsAbove: false,
                        title: '',
                        count: '',
                      },
                      ...prev.page3.meetingReports,
                    ],
                  },
                }))
              }
              className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
            >
              <Plus className="h-3.5 w-3.5" />
              行追加
            </button>
            <CardTuningToggleButton
              open={reportsTuningOpen}
              onToggle={() => setReportsTuningOpen((v) => !v)}
              isModified={isBlockLayoutModified(
                'page3',
                'meetingReports',
                density,
                customDefaults,
              )}
              label="集会報告の文字サイズ・行間・間隔を微調整"
            />
          </div>
        </div>

        <CollapsibleTuningDrawer open={reportsTuningOpen}>
          <div className="mb-2.5">
            <BlockOffsetsEditor
              title="集会報告の調整（基準値からの差）"
              pageKey="page3"
              density={density}
              blockKey="meetingReports"
              customDefaults={customDefaults}
              onChangeDensity={onChangeDensity}
              onSaveDefault={
                onSaveBlockDefault
                  ? (layout) =>
                      onSaveBlockDefault('page3', 'meetingReports', layout)
                  : undefined
              }
            />
          </div>
        </CollapsibleTuningDrawer>

        <div className="space-y-1.5">
          {page3.meetingReports.map((rep, idx) => {
            const move = (delta: -1 | 1) => {
              const target = idx + delta
              if (target < 0 || target >= page3.meetingReports.length) return
              const copy = [...page3.meetingReports]
              const [removed] = copy.splice(idx, 1)
              copy.splice(target, 0, removed)
              updateReports(copy)
            }

            return (
              <div
                key={rep.id}
                className="meeting-row grid grid-cols-[6.6rem_2.6rem_1fr_4.5rem_auto] items-center gap-1.5"
              >
                <PlainInput
                  value={rep.sameAsAbove ? '' : rep.dateText}
                  disabled={rep.sameAsAbove}
                  onChange={(v) =>
                    updateReports(
                      page3.meetingReports.map((r) =>
                        r.id === rep.id ? { ...r, dateText: v } : r,
                      ),
                    )
                  }
                  placeholder={rep.sameAsAbove ? '〃' : '11月29日(日)'}
                  className={rep.sameAsAbove ? 'bg-slate-100 text-center' : ''}
                />
                <label className="flex cursor-pointer items-center justify-center gap-0.5 text-[11px] text-slate-600">
                  <input
                    type="checkbox"
                    checked={rep.sameAsAbove}
                    onChange={(e) =>
                      updateReports(
                        page3.meetingReports.map((r) =>
                          r.id === rep.id
                            ? { ...r, sameAsAbove: e.target.checked }
                            : r,
                        ),
                      )
                    }
                    className="accent-indigo-600"
                  />
                  〃
                </label>
                <PlainInput
                  value={rep.title}
                  onChange={(v) =>
                    updateReports(
                      page3.meetingReports.map((r) =>
                        r.id === rep.id ? { ...r, title: v } : r,
                      ),
                    )
                  }
                  placeholder="集会名・内訳"
                />
                <PlainInput
                  value={rep.count}
                  onChange={(v) =>
                    updateReports(
                      page3.meetingReports.map((r) =>
                        r.id === rep.id ? { ...r, count: v } : r,
                      ),
                    )
                  }
                  onBlur={() => {
                    const formatted = normalizeMeetingReportCount(rep.count)
                    if (formatted !== rep.count) {
                      onUpdateDoc((prev) => ({
                        ...prev,
                        page3: {
                          ...prev.page3,
                          meetingReports: prev.page3.meetingReports.map((r) =>
                            r.id === rep.id ? { ...r, count: formatted } : r,
                          ),
                        },
                      }))
                    }
                  }}
                  placeholder="10名"
                  className="text-right"
                />
                <div className="meeting-actions flex items-center">
                  <button
                    type="button" aria-label="上へ移動"
                    disabled={idx === 0}
                    onClick={() => move(-1)}
                    className="cursor-pointer rounded p-1 text-slate-400 hover:bg-slate-100 disabled:opacity-30"
                  >
                    <ArrowUp className="h-3 w-3" />
                  </button>
                  <button
                    type="button" aria-label="下へ移動"
                    disabled={idx === page3.meetingReports.length - 1}
                    onClick={() => move(1)}
                    className="cursor-pointer rounded p-1 text-slate-400 hover:bg-slate-100 disabled:opacity-30"
                  >
                    <ArrowDown className="h-3 w-3" />
                  </button>
                  <button
                    type="button" aria-label="行を削除"
                    onClick={() => confirmMeetingDelete() &&
                      updateReports(
                        page3.meetingReports.filter((r) => r.id !== rep.id),
                      )
                    }
                    className="cursor-pointer rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      </EditorSection>

      {/* 挿入画像（フリー配置） */}
      <PageImagesSection
        pageKey="page3"
        sectionId="p3-images"
        images={page3Images}
        selectedImageId={selectedImageId}
        onSelectImage={onSelectImage}
        onChangeImages={(next) =>
          onUpdateDoc((prev) => ({
            ...prev,
            page3: { ...prev.page3, pageImages: next },
          }))
        }
        highlighted={highlightedSection === 'p3-images'}
        onToast={onToast}
      />

      {pendingSort && (
        <YomiganaPromptModal
          missingNames={pendingSort.missingNames}
          onCancel={() => setPendingSort(null)}
          onSkip={handleConfirmPromptSort}
          onConfirm={handleConfirmPromptSort}
        />
      )}

      {!onOpenYomiganaDictModal && localDictModalOpen && (
        <YomiganaDictModal
          dict={activeYomiganaDict}
          onChangeDict={setActiveYomiganaDict}
          onClose={() => setLocalDictModalOpen(false)}
          onToast={(msg, tone) => onToast?.(msg, tone)}
        />
      )}
    </EditorMenu>
  )
}

function AnniversaryEditorGroup({
  label,
  entries,
  onChange,
}: {
  label: string
  entries: AnniversaryEntry[]
  onChange: (next: AnniversaryEntry[]) => void
}) {
  return (
    <div className="rounded-md border border-slate-200 bg-slate-50/70 p-2.5">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-xs font-bold text-slate-700">（{label}）</span>
        <button
          type="button"
          onClick={() =>
            onChange([
              ...entries,
              { id: `ann-${Date.now()}`, day: '', names: '' },
            ])
          }
          className="inline-flex cursor-pointer items-center gap-1 rounded border border-indigo-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-50"
        >
          <Plus className="h-3 w-3" />
          追加
        </button>
      </div>
      {entries.length === 0 ? (
        <p className="text-[11px] text-slate-400">該当者なし（非表示）</p>
      ) : (
        <div className="space-y-1.5">
          {entries.map((entry) => (
            <div
              key={entry.id}
              className="grid grid-cols-[4.5rem_1fr_auto] items-center gap-1.5"
            >
              <PlainInput
                value={entry.day}
                onChange={(v) =>
                  onChange(
                    entries.map((e) =>
                      e.id === entry.id ? { ...e, day: v } : e,
                    ),
                  )
                }
                placeholder="10日"
              />
              <PlainInput
                value={entry.names}
                onChange={(v) =>
                  onChange(
                    entries.map((e) =>
                      e.id === entry.id ? { ...e, names: v } : e,
                    ),
                  )
                }
                placeholder="氏名（全角スペース区切り）"
              />
              <button
                type="button"
                onClick={() =>
                  onChange(entries.filter((e) => e.id !== entry.id))
                }
                className="cursor-pointer rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function OfferingInputRow({
  label,
  value,
  onChange,
  onSort,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  onSort?: () => void
}) {
  return (
    <div className="grid grid-cols-[5.5rem_1fr_auto] items-center gap-1.5">
      <span className="text-xs font-medium text-slate-600">{label}</span>
      <PlainInput value={value} onChange={onChange} placeholder="氏名（空欄で非表示）" />
      {onSort && (
        <button
          type="button"
          disabled={!value.trim()}
          onClick={onSort}
          aria-label={`${label}を50音順に並べる`}
          title="50音順に並べる"
          className="inline-flex cursor-pointer items-center justify-center rounded-md border border-slate-200 bg-white p-1.5 text-slate-500 hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 disabled:cursor-default disabled:opacity-30"
        >
          <ArrowDownAZ className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  )
}
