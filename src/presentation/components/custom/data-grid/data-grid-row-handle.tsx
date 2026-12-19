import { type DragEvent, type JSX, useRef } from "react"
import { flushSync } from "react-dom"

import { GripVertical } from "lucide-react"
import { useTranslations } from "use-intl/react"

import type { DataGridRow, DataGridRowDrag } from "~/src/integrations/tanstack-table/table.types"

import { DROP_EFFECT } from "~/src/modules/_core/constants/drag-and-drop"

import { Button } from "~/src/presentation/components/shadcn/button"

const ROW_DRAG_TYPE = "application/x-data-grid-row"

const ROW_STEPS: Readonly<Record<string, number>> = { ArrowDown: 1, ArrowUp: -1 }

export const DataGridRowHandle = <TData extends DataGridRow>({
  drag,
  index,
  row,
}: {
  readonly drag: DataGridRowDrag<TData>
  readonly index: number
  readonly row: TData
}): JSX.Element => {
  const t = useTranslations("components.custom.data-grid.rows")
  const button = useRef<HTMLButtonElement>(null)
  const from = useRef(index)

  return (
    <div
      className="flex justify-center"
      draggable={drag.isEnabled}
      onDragEnd={(event: DragEvent<HTMLDivElement>) => {
        drag.onDragEnd(row, from.current, event.dataTransfer.dropEffect !== DROP_EFFECT.NONE)
      }}
      onDragStart={(event: DragEvent<HTMLDivElement>) => {
        event.dataTransfer.effectAllowed = DROP_EFFECT.MOVE
        event.dataTransfer.setData(ROW_DRAG_TYPE, row.id)
        from.current = index
        drag.onDragStart(row)
      }}
    >
      <Button
        aria-label={t("handle")}
        className="size-7 cursor-grab text-muted-foreground/60 hover:bg-transparent hover:text-foreground active:cursor-grabbing data-disabled:cursor-not-allowed"
        isDisabled={!drag.isEnabled}
        onKeyDown={(event) => {
          const step = ROW_STEPS[event.key]
          if (step === undefined) {
            return
          }

          event.preventDefault()
          flushSync(() => {
            drag.onStep(row, step)
          })
          button.current?.focus()
        }}
        ref={button}
        size="icon"
        variant="ghost"
      >
        <GripVertical aria-hidden className="size-4" />
      </Button>
    </div>
  )
}
