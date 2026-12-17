import type { WorshipOrderItem } from '../../types/bulletin'
import {
  formatOrderItemPageLabel,
  getOrderItemPageKind,
} from '../../utils/scripturePage'
import { PsalmPageField, ScripturePageField } from '../PageNumberInputs'

interface PageNumberInputRowProps {
  item: WorshipOrderItem
  onPatch: (patch: Pick<WorshipOrderItem, 'page' | 'testament'>) => void
}

/**
 * 1面 礼拝式順「交読詩編」「聖書」行の直下に表示するページ入力サブ行。
 * 印刷時の表記（`讃美歌後部 p.21` / `旧約 p.1152`）をその場で確認できる。
 */
export function PageNumberInputRow({ item, onPatch }: PageNumberInputRowProps) {
  const kind = getOrderItemPageKind(item)
  if (!kind) return null
  const label = item.label.trim() || (kind === 'psalm' ? '交読詩編' : '聖書')
  const outputLabel = formatOrderItemPageLabel(item)

  return (
    <div
      data-testid={`order-item-page-row-${item.id}`}
      className="ml-14 flex flex-wrap items-center gap-x-2 gap-y-1"
    >
      {kind === 'scripture' ? (
        <ScripturePageField
          ariaLabelBase={label}
          testament={item.testament}
          page={item.page}
          onChangeTestament={(testament) =>
            onPatch({ page: item.page ?? '', testament })
          }
          onChangePage={(page) =>
            onPatch({ page, testament: item.testament ?? '旧約' })
          }
        />
      ) : (
        <PsalmPageField
          ariaLabelBase={label}
          page={item.page}
          onChangePage={(page) => onPatch({ page })}
        />
      )}
      <span className="text-[11px] text-slate-400">
        {outputLabel ? `印刷：（${outputLabel}）` : 'ページ空欄時は非表示'}
      </span>
    </div>
  )
}
