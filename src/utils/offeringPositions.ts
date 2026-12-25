import type {
  OfferingAmountItem,
  OfferingAmountPosition,
  SpecialOfferingEntry,
} from '../types/bulletin'

export const DEFAULT_OFFERING_AMOUNT_POSITION: OfferingAmountPosition =
  'afterHeader'

export const SPECIAL_OFFERING_POSITION_PREFIX = 'afterSpecial:' as const

export function makeSpecialOfferingPosition(
  specialId: string,
): `afterSpecial:${string}` {
  return `${SPECIAL_OFFERING_POSITION_PREFIX}${specialId}`
}

export function getSpecialOfferingIdFromPosition(
  position?: OfferingAmountPosition,
): string | null {
  if (!position || !position.startsWith(SPECIAL_OFFERING_POSITION_PREFIX)) {
    return null
  }
  const id = position.slice(SPECIAL_OFFERING_POSITION_PREFIX.length)
  return id.length > 0 ? id : null
}

export function normalizeOfferingAmountPosition(
  raw: unknown,
): OfferingAmountPosition | undefined {
  if (typeof raw !== 'string') return undefined
  if (raw === 'afterHeader' || raw === 'afterStandard' || raw === 'bottom') {
    return raw
  }
  if (
    raw.startsWith(SPECIAL_OFFERING_POSITION_PREFIX) &&
    raw.length > SPECIAL_OFFERING_POSITION_PREFIX.length
  ) {
    return raw as `afterSpecial:${string}`
  }
  return undefined
}

export function resolveOfferingAmountPosition(
  position: OfferingAmountPosition | undefined,
  specialOfferings: ReadonlyArray<Pick<SpecialOfferingEntry, 'id'>>,
): OfferingAmountPosition {
  if (!position) return DEFAULT_OFFERING_AMOUNT_POSITION
  const specialId = getSpecialOfferingIdFromPosition(position)
  if (specialId !== null) {
    return specialOfferings.some((sp) => sp.id === specialId)
      ? position
      : 'bottom'
  }
  return position
}

export interface GroupedExtraAmounts {
  afterHeader: OfferingAmountItem[]
  afterStandard: OfferingAmountItem[]
  afterSpecialById: Map<string, OfferingAmountItem[]>
  bottom: OfferingAmountItem[]
}

export function groupExtraAmountsByPosition(
  extraAmounts: ReadonlyArray<OfferingAmountItem> | undefined,
  specialOfferings: ReadonlyArray<Pick<SpecialOfferingEntry, 'id'>> = [],
): GroupedExtraAmounts {
  const afterHeader: OfferingAmountItem[] = []
  const afterStandard: OfferingAmountItem[] = []
  const afterSpecialById = new Map<string, OfferingAmountItem[]>()
  const bottom: OfferingAmountItem[] = []

  for (const item of extraAmounts ?? []) {
    if (!item.label.trim() && !item.amount.trim()) continue
    const resolved = resolveOfferingAmountPosition(
      item.position,
      specialOfferings,
    )
    if (resolved === 'afterHeader') {
      afterHeader.push(item)
    } else if (resolved === 'afterStandard') {
      afterStandard.push(item)
    } else if (resolved === 'bottom') {
      bottom.push(item)
    } else {
      const specialId = getSpecialOfferingIdFromPosition(resolved)
      if (specialId !== null) {
        const list = afterSpecialById.get(specialId)
        if (list) {
          list.push(item)
        } else {
          afterSpecialById.set(specialId, [item])
        }
      } else {
        bottom.push(item)
      }
    }
  }

  return { afterHeader, afterStandard, afterSpecialById, bottom }
}

export interface OfferingPositionOption {
  value: OfferingAmountPosition
  label: string
}

export function buildOfferingPositionOptions(
  specialOfferings: ReadonlyArray<Pick<SpecialOfferingEntry, 'id' | 'label'>>,
): OfferingPositionOption[] {
  return [
    { value: 'afterHeader', label: '礼拝・月定の下' },
    { value: 'afterStandard', label: '献金者名簿の下' },
    ...specialOfferings.map((sp, idx) => ({
      value: makeSpecialOfferingPosition(sp.id),
      label: `「${sp.label.trim() || `特別献金 #${idx + 1}`}」の下`,
    })),
    { value: 'bottom', label: '一番下（献金報告の末尾）' },
  ]
}
