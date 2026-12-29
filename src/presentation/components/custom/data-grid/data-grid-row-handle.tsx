import { type JSX, useRef } from "react"
import { flushSync } from "react-dom"

import { GripVertical } from "lucide-react"
import { useTranslations } from "use-intl/react"

import type { Table } from "~/src/integrations/tanstack-table/table.types"

import { DRAG_AND_DROP } from "~/src/modules/_core/constants/drag-and-drop"

import { useDataGridTable } from "~/src/hooks/data-grid/use-data-grid-table"

import { Button } from "~/src/presentation/components/shadcn/button"

const ROW_DRAG_TYPE = "application/x-data-grid-row"

const ROW_OFFSETS: Readonly<Record<string, number>> = { ArrowDown: 1, ArrowUp: -1 }

export const DataGridRowHandle = ({ row }: { readonly row: Table["row"] }): JSX.Element => {
  const t = useTranslations("components.custom.data-grid.rows")
  const {
    meta: { drag },
  } = useDataGridTable()
  const button = useRef<HTMLButtonElement>(null)

  return (
    <div
      className="flex justify-center"
      draggable={drag.isEnabled}
      onDragEnd={(event) => {
        drag.onDragEnd({ isDropped: event.dataTransfer.dropEffect !== DRAG_AND_DROP.EFFECT.NONE, row })
      }}
      onDragStart={(event) => {
        event.dataTransfer.effectAllowed = DRAG_AND_DROP.EFFECT.MOVE
        event.dataTransfer.setData(ROW_DRAG_TYPE, row.id)
        drag.onDragStart(row)
      }}
    >
      <Button
        aria-label={t("handle")}
        autoFocus={drag.followed === row}
        className="size-7 cursor-grab text-muted-foreground/60 hover:bg-transparent hover:text-foreground active:cursor-grabbing data-disabled:cursor-not-allowed"
        isDisabled={!drag.isEnabled}
        onBlur={() => {
          drag.unfollow()
        }}
        onKeyDown={(event) => {
          const offset = ROW_OFFSETS[event.key]
          if (typeof offset === "number") {
            event.preventDefault()
            flushSync(() => {
              drag.onStep({ offset, row })
            })
            button.current?.focus()
          }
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
