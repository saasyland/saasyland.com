import type { JSX, KeyboardEvent } from "react"

import type { Header } from "@tanstack/react-table"
import { useTranslations } from "use-intl/react"

import type { DataGridFeatures } from "~/src/integrations/tanstack-table/table.features"
import type { DataGridRow, DataGridTableInstance } from "~/src/integrations/tanstack-table/table.types"

import { cn } from "~/src/lib/cn"

const RESIZE_STEP_PX = 16

const RESIZE_STEPS: Readonly<Record<string, number>> = { ArrowLeft: -RESIZE_STEP_PX, ArrowRight: RESIZE_STEP_PX }

export const DataGridTableColumnResizer = <TData extends DataGridRow>({
  header,
  label,
  table,
}: {
  readonly header: Header<DataGridFeatures, TData>
  readonly label: string
  readonly table: DataGridTableInstance<TData>
}): JSX.Element => {
  const t = useTranslations("components.custom.data-grid.column")
  const { column } = header
  const resize = header.getResizeHandler()

  const commitSizing = (): void => {
    table.options.meta?.commitSizing()
  }

  const setSize = (size: number): void => {
    table.setColumnSizing((sizing) => ({ ...sizing, [column.id]: size }))
    commitSizing()
  }

  return (
    <>
      <input
        aria-label={t("resize", { column: label })}
        className="peer sr-only"
        max={column.columnDef.maxSize}
        min={column.columnDef.minSize}
        onChange={(event) => {
          setSize(event.target.valueAsNumber)
        }}
        onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
          const step = RESIZE_STEPS[event.key]
          if (step === undefined) {
            return
          }

          event.preventDefault()
          setSize(column.getSize() + step)
        }}
        step="any"
        type="range"
        value={column.getSize()}
      />
      <div
        aria-hidden
        className={cn(
          "absolute inset-y-0 -right-1 z-10 flex w-2 cursor-col-resize touch-none justify-center select-none after:h-full after:w-px after:bg-transparent after:transition-colors peer-focus-visible:after:w-0.5 peer-focus-visible:after:bg-ring hover:after:bg-ring",
          { "after:w-0.5 after:bg-ring": column.getIsResizing() },
        )}
        data-slot="column-resize-handle"
        draggable={false}
        onDoubleClick={() => {
          column.resetSize()
          commitSizing()
        }}
        onMouseDown={(event) => {
          event.preventDefault()
          resize(event)
        }}
        onTouchStart={(event) => {
          resize(event)
        }}
      />
    </>
  )
}
