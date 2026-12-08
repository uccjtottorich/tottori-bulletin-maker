import { useEffect, useState } from 'react'
import { ChevronDown, ChevronRight, Plus, Trash2 } from 'lucide-react'
import type {
  BulletinDocument,
  CustomDefaultsStore,
  CustomLayoutDefault,
  CustomItemPosition,
  CustomWorshipItem,
  EditorSectionId,
  LeaderLineStyle,
  LongLabelStyle,
  Page1Data,
  PageDensitySettings,
  PageKey,
  ServiceTitleStyle,
  ServiceTitleStyleKey,
  SpecialOrderToggles,
} from '../../types/bulletin'
import {
  DEFAULT_SERVICE_TITLE_STYLE,
  getEffectiveLongLabelStyle,
  isLongLabelStyleModified,
  LONG_LABEL_BOUNDS,
} from '../../utils/autoFit'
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
} from '../../utils/textSanitize'
import { getLongOrderLabelItems } from '../../utils/worshipOrder'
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
  highlightedSection?: EditorSectionId | null
  expandRequest?: { sectionId: EditorSectionId; seq: number } | null
}

const SPECIAL_TOGGLE_META: Array<{
  key: keyof SpecialOrderToggles
  label: string
  hint: string
}> = [
  { key: 'anthem', label: '讃美奉唱', hint: '聖歌隊などの特別賛美' },
  { key: 'communion', label: '聖餐式', hint: 'ON時に「配餐」「当番」欄も表示' },
  { key: 'birthdayBlessing', label: '誕生者祝福', hint: '讃547「生まれるまえから」' },
  { key: 'elderBlessing', label: '敬老祝福祈祷', hint: '敬老の日など' },
  { key: 'childBlessing', label: '子ども祝福', hint: '子どもの日など' },
  { key: 'bereavedIntro', label: '遺族紹介', hint: '召天者記念礼拝など' },
]

const POSITION_LABELS: Record<CustomItemPosition, string> = {
  beforeSermon: '説教の前',
  afterSermon: '祈祷の後（説教後）',
  beforeOffering: '献金の前',
  afterOffering: '感謝祈祷の後',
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
  highlightedSection,
  expandRequest,
}: Page1EditorProps) {
  const [headerOpen, setHeaderOpen] = useState(false)
  const [noteOpen, setNoteOpen] = useState(false)

  const [issueTuningOpen, setIssueTuningOpen] = useState(false)
  const [orderTuningOpen, setOrderTuningOpen] = useState(false)
  const [ministersTuningOpen, setMinistersTuningOpen] = useState(false)
  const [headerTuningOpen, setHeaderTuningOpen] = useState(false)

  useEffect(() => {
    if (!expandRequest) return
    if (expandRequest.sectionId === 'p1-church-header') setHeaderOpen(true)
    if (expandRequest.sectionId === 'p1-note') setNoteOpen(true)
  }, [expandRequest])

  const { page1, churchHeader } = doc
  const density = doc.density.page1

  const updatePage1 = <K extends keyof Page1Data>(
    key: K,
    value: Page1Data[K],
  ) => {
    onUpdateDoc((prev) => ({
      ...prev,
      page1: { ...prev.page1, [key]: value },
    }))
  }

  const updateSpecial = (
    key: keyof SpecialOrderToggles,
    patch: Partial<SpecialOrderToggles[keyof SpecialOrderToggles]>,
  ) => {
    onUpdateDoc((prev) => ({
      ...prev,
      page1: {
        ...prev.page1,
        specialToggles: {
          ...prev.page1.specialToggles,
          [key]: { ...prev.page1.specialToggles[key], ...patch },
        },
      },
    }))
  }

  const addCustomItem = () => {
    const newItem: CustomWorshipItem = {
      id: `custom-${Date.now()}`,
      position: 'beforeOffering',
      label: '特別式順',
      content: '',
      leader: '一　同',
      stand: false,
    }
    updatePage1('customItems', [...page1.customItems, newItem])
  }

  const updateCustomItem = (
    id: string,
    patch: Partial<CustomWorshipItem>,
  ) => {
    updatePage1(
      'customItems',
      page1.customItems.map((item) =>
        item.id === id ? { ...item, ...patch } : item,
      ),
    )
  }

  const removeCustomItem = (id: string) => {
    onUpdateDoc((prev) => {
      const nextOverrides = { ...(prev.page1.longLabelOverrides ?? {}) }
      delete nextOverrides[`custom-${id}`]
      return {
        ...prev,
        page1: {
          ...prev.page1,
          customItems: prev.page1.customItems.filter((item) => item.id !== id),
          longLabelOverrides: nextOverrides,
        },
      }
    })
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
              type="number"
              min={1}
              value={doc.issueNumber}
              onChange={(e) =>
                onUpdateDoc((prev) => ({
                  ...prev,
                  issueNumber: Math.max(1, Number(e.target.value) || 1),
                }))
              }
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

      {/* 特別項目トグル */}
      <section className="rounded-lg border border-slate-200 bg-white p-3.5 shadow-2xs">
        <div className="mb-2.5 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-800">
            特別式順トグル（ON時のみ挿入）
          </h3>
          <button
            type="button"
            onClick={addCustomItem}
            className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
          >
            <Plus className="h-3.5 w-3.5" />
            臨時式順を追加
          </button>
        </div>

        <div className="space-y-2">
          {SPECIAL_TOGGLE_META.map(({ key, label, hint }) => {
            const entry = page1.specialToggles[key]
            return (
              <div
                key={key}
                className={`rounded-md border p-2 transition ${
                  entry.enabled
                    ? 'border-indigo-300 bg-indigo-50/40'
                    : 'border-slate-200 bg-slate-50/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={entry.enabled}
                      onChange={(e) =>
                        updateSpecial(key, { enabled: e.target.checked })
                      }
                      className="h-4 w-4 rounded accent-indigo-600"
                    />
                    <span className="text-xs font-bold text-slate-800">
                      {label}
                    </span>
                    <span className="text-[11px] text-slate-500">{hint}</span>
                  </label>
                  {entry.enabled && (
                    <label className="flex cursor-pointer items-center gap-1 text-[11px] text-slate-600">
                      <input
                        type="checkbox"
                        checked={entry.stand}
                        onChange={(e) =>
                          updateSpecial(key, { stand: e.target.checked })
                        }
                        className="accent-indigo-600"
                      />
                      ◎起立
                    </label>
                  )}
                </div>

                {entry.enabled && (
                  <>
                    <div className="mt-2 grid grid-cols-[1fr_5.5rem] gap-2">
                      <PlainInput
                        value={entry.content}
                        onChange={(v) => updateSpecial(key, { content: v })}
                        placeholder="讃美歌・内容"
                      />
                      <PlainInput
                        value={entry.leader}
                        onChange={(v) => updateSpecial(key, { leader: v })}
                        placeholder="担当"
                      />
                    </div>
                    {key === 'communion' && (
                      <div className="mt-2">
                        <label className="mb-1 block text-[11px] font-medium text-indigo-700">
                          聖餐式 当番（讃美歌の下に表示・空欄で非表示）
                        </label>
                        <PlainInput
                          value={page1.communionDuty}
                          onChange={(v) => updatePage1('communionDuty', v)}
                          onBlur={() => {
                            const normalized = normalizeCommunionDutyInput(
                              page1.communionDuty,
                            )
                            if (normalized !== page1.communionDuty) {
                              updatePage1('communionDuty', normalized)
                            }
                          }}
                          placeholder="例：鳥取太郎　鳥取太郎　鳥取太郎　鳥取太郎"
                        />
                      </div>
                    )}
                  </>
                )}
              </div>
            )
          })}
        </div>

        {page1.customItems.length > 0 && (
          <div className="mt-3 space-y-2 border-t border-slate-200 pt-3">
            <p className="text-xs font-semibold text-slate-600">
              臨時式順（自由追加行）
            </p>
            {page1.customItems.map((item) => (
              <div
                key={item.id}
                className="space-y-2 rounded-md border border-slate-200 bg-slate-50 p-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <select
                    value={item.position}
                    onChange={(e) =>
                      updateCustomItem(item.id, {
                        position: e.target.value as CustomItemPosition,
                      })
                    }
                    className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700"
                  >
                    {Object.entries(POSITION_LABELS).map(([k, text]) => (
                      <option key={k} value={k}>
                        挿入位置: {text}
                      </option>
                    ))}
                  </select>
                  <div className="flex items-center gap-2">
                    <label className="flex cursor-pointer items-center gap-1 text-xs text-slate-600">
                      <input
                        type="checkbox"
                        checked={item.stand}
                        onChange={(e) =>
                          updateCustomItem(item.id, { stand: e.target.checked })
                        }
                        className="accent-indigo-600"
                      />
                      ◎起立
                    </label>
                    <button
                      type="button"
                      onClick={() => removeCustomItem(item.id)}
                      className="cursor-pointer rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-[7rem_1fr_5rem] gap-2">
                  <PlainInput
                    value={item.label}
                    onChange={(v) => updateCustomItem(item.id, { label: v })}
                    placeholder="項目名"
                  />
                  <PlainInput
                    value={item.content}
                    onChange={(v) => updateCustomItem(item.id, { content: v })}
                    placeholder="内容（讃美歌など）"
                  />
                  <PlainInput
                    value={item.leader}
                    onChange={(v) => updateCustomItem(item.id, { leader: v })}
                    placeholder="担当"
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 礼拝式順項目 */}
      <section
        id="editor-section-p1-order"
        data-editor-section="p1-order"
        className={`rounded-lg border border-slate-200 bg-white p-3.5 shadow-2xs ${highlightClass('p1-order')}`}
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-800">礼拝式順</h3>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                onUpdateDoc((prev) => ({
                  ...prev,
                  page1: {
                    ...prev.page1,
                    startTime: formatWorshipNumerals(prev.page1.startTime),
                    serviceTitle: formatWorshipNumerals(
                      prev.page1.serviceTitle,
                    ),
                    callToWorship: formatWorshipNumerals(
                      prev.page1.callToWorship,
                    ),
                    openingHymn: formatWorshipNumerals(prev.page1.openingHymn),
                    lordsPrayer: formatWorshipNumerals(prev.page1.lordsPrayer),
                    responsivePsalm: formatWorshipNumerals(
                      prev.page1.responsivePsalm,
                    ),
                    apostlesCreed: formatWorshipNumerals(
                      prev.page1.apostlesCreed,
                    ),
                    scripture: formatWorshipNumerals(prev.page1.scripture),
                    sermonHymn: formatWorshipNumerals(prev.page1.sermonHymn),
                    sermonTitle: formatWorshipNumerals(prev.page1.sermonTitle),
                    responseHymn: formatWorshipNumerals(
                      prev.page1.responseHymn,
                    ),
                    offeringContent: formatWorshipNumerals(
                      prev.page1.offeringContent,
                    ),
                    sendingHymn: formatWorshipNumerals(prev.page1.sendingHymn),
                    specialToggles: {
                      anthem: {
                        ...prev.page1.specialToggles.anthem,
                        content: formatWorshipNumerals(
                          prev.page1.specialToggles.anthem.content,
                        ),
                      },
                      communion: {
                        ...prev.page1.specialToggles.communion,
                        content: formatWorshipNumerals(
                          prev.page1.specialToggles.communion.content,
                        ),
                      },
                      birthdayBlessing: {
                        ...prev.page1.specialToggles.birthdayBlessing,
                        content: formatWorshipNumerals(
                          prev.page1.specialToggles.birthdayBlessing.content,
                        ),
                      },
                      elderBlessing: {
                        ...prev.page1.specialToggles.elderBlessing,
                        content: formatWorshipNumerals(
                          prev.page1.specialToggles.elderBlessing.content,
                        ),
                      },
                      childBlessing: {
                        ...prev.page1.specialToggles.childBlessing,
                        content: formatWorshipNumerals(
                          prev.page1.specialToggles.childBlessing.content,
                        ),
                      },
                      bereavedIntro: {
                        ...prev.page1.specialToggles.bereavedIntro,
                        content: formatWorshipNumerals(
                          prev.page1.specialToggles.bereavedIntro.content,
                        ),
                      },
                    },
                    customItems: prev.page1.customItems.map((item) => ({
                      ...item,
                      label: formatWorshipNumerals(item.label),
                      content: formatWorshipNumerals(item.content),
                    })),
                  },
                }))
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

        <div className="space-y-2.5">
          <WorshipFieldRow
            label="招詞"
            value={page1.callToWorship}
            onChange={(v) => updatePage1('callToWorship', v)}
            leader={page1.callToWorshipLeader}
            onLeaderChange={(v) => updatePage1('callToWorshipLeader', v)}
          />
          <WorshipFieldRow
            label="讃美歌 (開会)"
            value={page1.openingHymn}
            onChange={(v) => updatePage1('openingHymn', v)}
            leader={page1.openingHymnLeader}
            onLeaderChange={(v) => updatePage1('openingHymnLeader', v)}
            stand={page1.openingHymnStand}
            onStandChange={(v) => updatePage1('openingHymnStand', v)}
          />
          <WorshipFieldRow
            label="主の祈り"
            value={page1.lordsPrayer}
            onChange={(v) => updatePage1('lordsPrayer', v)}
            leader={page1.lordsPrayerLeader}
            onLeaderChange={(v) => updatePage1('lordsPrayerLeader', v)}
            stand={page1.lordsPrayerStand}
            onStandChange={(v) => updatePage1('lordsPrayerStand', v)}
          />
          <WorshipFieldRow
            label="交読詩編"
            value={page1.responsivePsalm}
            onChange={(v) => updatePage1('responsivePsalm', v)}
            leader={page1.responsivePsalmLeader}
            onLeaderChange={(v) => updatePage1('responsivePsalmLeader', v)}
          />
          <WorshipFieldRow
            label="使徒信条"
            value={page1.apostlesCreed}
            onChange={(v) => updatePage1('apostlesCreed', v)}
            leader={page1.apostlesCreedLeader}
            onLeaderChange={(v) => updatePage1('apostlesCreedLeader', v)}
          />
          <WorshipFieldRow
            label="聖書"
            value={page1.scripture}
            onChange={(v) => updatePage1('scripture', v)}
            leader={page1.scriptureLeader}
            onLeaderChange={(v) => updatePage1('scriptureLeader', v)}
          />
          <WorshipFieldRow
            label="讃美歌 (説教前)"
            value={page1.sermonHymn}
            onChange={(v) => updatePage1('sermonHymn', v)}
            leader={page1.sermonHymnLeader}
            onLeaderChange={(v) => updatePage1('sermonHymnLeader', v)}
            stand={page1.sermonHymnStand}
            onStandChange={(v) => updatePage1('sermonHymnStand', v)}
          />
          <WorshipFieldRow
            label="説教題"
            value={page1.sermonTitle}
            onChange={(v) => updatePage1('sermonTitle', v)}
            leader={page1.sermonLeader}
            onLeaderChange={(v) => updatePage1('sermonLeader', v)}
          />
          <WorshipFieldRow
            label="讃美歌 (応答)"
            value={page1.responseHymn}
            onChange={(v) => updatePage1('responseHymn', v)}
            leader={page1.responseHymnLeader}
            onLeaderChange={(v) => updatePage1('responseHymnLeader', v)}
            stand={page1.responseHymnStand}
            onStandChange={(v) => updatePage1('responseHymnStand', v)}
          />
          <WorshipFieldRow
            label="派遣"
            value={page1.sendingHymn}
            onChange={(v) => updatePage1('sendingHymn', v)}
            leader={page1.sendingHymnLeader}
            onLeaderChange={(v) => updatePage1('sendingHymnLeader', v)}
            stand={page1.sendingHymnStand}
            onStandChange={(v) => updatePage1('sendingHymnStand', v)}
          />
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

          {page1.specialToggles.communion.enabled && (
            <div>
              <label className="mb-1 block text-xs font-medium text-indigo-700">
                配餐（聖餐式ON時表示）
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
            isModified={isBlockLayoutModified(
              'page1',
              'header',
              density,
              customDefaults,
            )}
            label="教会ヘッダーの文字サイズ・行間・間隔を微調整"
            compact
          />
        </div>
        {headerTuningOpen && (
          <div className="border-t border-slate-200 px-3.5 pb-3">
            <CollapsibleTuningDrawer open={headerTuningOpen}>
              <BlockOffsetsEditor
                title="教会ヘッダーの調整（基準値からの差）"
                pageKey="page1"
                density={density}
                blockKey="header"
                customDefaults={customDefaults}
                onChangeDensity={onChangeDensity}
                onSaveDefault={
                  onSaveBlockDefault
                    ? (layout) => onSaveBlockDefault('page1', 'header', layout)
                    : undefined
                }
              />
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
          <span>下部注記（起立案内）</span>
          {noteOpen ? (
            <ChevronDown className="h-4 w-4" />
          ) : (
            <ChevronRight className="h-4 w-4" />
          )}
        </button>
        {noteOpen && (
          <div className="border-t border-slate-200 p-3.5">
            <PlainTextarea
              rows={2}
              value={page1.bottomNote}
              onChange={(v) => updatePage1('bottomNote', v)}
            />
          </div>
        )}
      </section>
    </div>
  )
}

function WorshipFieldRow({
  label,
  value,
  onChange,
  leader,
  onLeaderChange,
  stand,
  onStandChange,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  leader: string
  onLeaderChange: (v: string) => void
  stand?: boolean
  onStandChange?: (v: boolean) => void
}) {
  return (
    <div className="grid grid-cols-[6.5rem_1fr_4.8rem] items-center gap-2">
      <div className="flex items-center justify-between gap-1">
        <span className="text-xs font-medium text-slate-700">{label}</span>
        {onStandChange !== undefined && (
          <label
            title="◎起立マーク"
            className="flex cursor-pointer items-center gap-0.5 text-[11px] text-slate-500"
          >
            <input
              type="checkbox"
              checked={Boolean(stand)}
              onChange={(e) => onStandChange(e.target.checked)}
              className="accent-indigo-600"
            />
            ◎
          </label>
        )}
      </div>
      <PlainInput value={value} onChange={onChange} />
      <PlainInput
        value={leader}
        onChange={onLeaderChange}
        className="text-center text-xs"
      />
    </div>
  )
}
