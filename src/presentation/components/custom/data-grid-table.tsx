import { type CSSProperties, type DragEvent, type JSX, type KeyboardEvent, useCallback, useEffect, useRef, useState } from "react"

import type { Column, Header, Row } from "@tanstack/react-table"
import { ArrowDown, ArrowUp, ChevronsUpDown, GripVertical, Inbox, SearchX } from "lucide-react"
import { Button as ButtonPrimitive } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import {
  ACTIONS_COLUMN_ID,
  REORDER_COLUMN_ID,
  SELECT_COLUMN_ID,
  columnLabel,
  isDataColumn,
  pinnedStyle,
  reorderColumn,
} from "~/src/integrations/tanstack-table/table.columns"
import {
  DATA_GRID_ALIGN,
  DATA_GRID_PIN,
  type DataGridDensity,
  type DataGridFeatures,
} from "~/src/integrations/tanstack-table/table.features"

import { DEFAULT_PAGE_SIZE } from "~/src/modules/_core/constants/pagination"

import { DATA_GRID_MIN_SCROLL_WIDTH } from "~/src/presentation/theme/layout"

import { cn } from "~/src/lib/cn"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "~/src/presentation/components/shadcn/empty"
import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"
import { Table, TableBody, TableCell, TableContainer, TableHead, TableHeader, TableRow } from "~/src/presentation/components/shadcn/table"

import type { DataGridRow, DataGridRowDrag, DataGridTableInstance } from "~/src/presentation/components/custom/data-grid"
import { DataGridColumnMenu } from "~/src/presentation/components/custom/data-grid-column-menu"

const COLUMN_DRAG_TYPE = "application/x-data-grid-column"

const ROW_DRAG_TYPE = "application/x-data-grid-row"

const DROP_EFFECT = { MOVE: "move", NONE: "none" } as const

const HEADER_ROW_INDEX = 1

const FIRST_BODY_ROW_INDEX = 2

const RESIZE_STEP_PX = 16

const SKELETON_ROWS = Array.from({ length: DEFAULT_PAGE_SIZE }, (_, index) => index)

const ARIA_SORT = { asc: "ascending", desc: "descending" } as const

const SELECTED_ROW = { "data-state": "selected" } as const

const SORT_ICONS = { asc: ArrowUp, desc: ArrowDown } as const

const acceptMove = (event: DragEvent<HTMLElement>): void => {
  event.preventDefault()
  event.dataTransfer.dropEffect = DROP_EFFECT.MOVE
}

const RESIZE_KEYS = { ArrowLeft: -RESIZE_STEP_PX, ArrowRight: RESIZE_STEP_PX } as const

const DRAG_END_EVENTS = {
  MOUSE: ["mouseup"],
  TOUCH: ["touchend", "touchcancel"],
} as const satisfies Record<string, readonly (keyof DocumentEventMap)[]>

const isResizeKey = (key: string): key is keyof typeof RESIZE_KEYS => Object.hasOwn(RESIZE_KEYS, key)

const ROW_STEPS: Readonly<Record<string, number>> = { ArrowDown: 1, ArrowUp: -1 }

interface Pinning {
  readonly className: string
  readonly isPinned: boolean
  readonly style: CSSProperties
}

const pinningOf = <TData extends DataGridRow>({
  column,
  pins,
}: {
  readonly column: Column<DataGridFeatures, TData>
  readonly pins: boolean
}): Pinning => {
  const pinned = pins && column.getIsPinned()

  const isEndEdge = pinned === DATA_GRID_PIN.END && column.getIsFirstColumn(DATA_GRID_PIN.END)
  const isStartEdge = pinned === DATA_GRID_PIN.START && column.getIsLastColumn(DATA_GRID_PIN.START)

  return {
    className: cn({
      "grid-end-edge border-l border-l-border": isEndEdge,
      "grid-start-edge border-r border-r-border": isStartEdge,
      sticky: pinned !== false,
    }),
    isPinned: pinned !== false,
    style: pins ? pinnedStyle(column) : {},
  }
}

const SortIndicator = <TData extends DataGridRow>({
  column,
  sorts,
}: {
  readonly column: Column<DataGridFeatures, TData>
  readonly sorts: number
}): JSX.Element => {
  const sorted = column.getIsSorted()

  if (sorted === false) {
    return <ChevronsUpDown aria-hidden className="size-3.5 shrink-0 text-muted-foreground/60" />
  }

  const Icon = SORT_ICONS[sorted]

  return (
    <span className="flex shrink-0 items-center gap-0.5 text-ring">
      <Icon aria-hidden className="size-3.5" />
      {sorts > 1 && (
        <span aria-hidden className="text-label tabular-nums">
          {column.getSortIndex() + 1}
        </span>
      )}
    </span>
  )
}

const ColumnResizer = <TData extends DataGridRow>({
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

  const commitWhenDragEnds = (events: readonly (keyof DocumentEventMap)[]): void => {
    const drag = new AbortController()
    for (const type of events) {
      document.addEventListener(
        type,
        () => {
          drag.abort()
          commitSizing()
        },
        { signal: drag.signal },
      )
    }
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
          if (!isResizeKey(event.key)) {
            return
          }

          event.preventDefault()
          setSize(column.getSize() + RESIZE_KEYS[event.key])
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
          commitWhenDragEnds(DRAG_END_EVENTS.MOUSE)
        }}
        onTouchStart={(event) => {
          resize(event)
          commitWhenDragEnds(DRAG_END_EVENTS.TOUCH)
        }}
      />
    </>
  )
}

interface ColumnDragging {
  readonly dragged: string | undefined
  readonly setDragged: (columnId: string | undefined) => void
}

const DataGridHead = <TData extends DataGridRow>({
  announce,
  dragging,
  header,
  pins,
  table,
}: {
  readonly announce: (message: string) => void
  readonly dragging: ColumnDragging
  readonly header: Header<DataGridFeatures, TData>
  readonly pins: boolean
  readonly table: DataGridTableInstance<TData>
}): JSX.Element => {
  const t = useTranslations("components.custom.data-grid.column")
  const [isDropTarget, setIsDropTarget] = useState(false)
  const { column } = header
  const label = columnLabel(column)
  const pinning = pinningOf({ column, pins })
  const sorted = column.getIsSorted()
  const isMovable = isDataColumn(column.id)
  const isEnd = column.columnDef.meta?.align === DATA_GRID_ALIGN.END
  const draggedColumn = table.getAllLeafColumns().find(({ id }) => id === dragging.dragged)
  const accepts =
    isMovable && draggedColumn !== undefined && draggedColumn.id !== column.id && draggedColumn.getIsPinned() === column.getIsPinned()

  const acceptColumn = (event: DragEvent<HTMLTableCellElement>): void => {
    if (accepts) {
      acceptMove(event)
      setIsDropTarget(true)
    }
  }

  return (
    <TableHead
      {...(column.getCanSort() && sorted !== false && { "aria-sort": ARIA_SORT[sorted] })}
      className={cn(
        "group/head sticky top-0 z-20 h-10 border-b border-b-border/70 bg-(--grid-head) py-1.5 text-spec leading-snug font-medium tracking-normal whitespace-normal normal-case transition-colors duration-150",
        pinning.className,
        {
          "bg-muted": isDropTarget,
          "opacity-50": dragging.dragged === column.id,
          "text-foreground": sorted !== false,
          "text-right": isEnd,
          "z-30": pinning.isPinned,
        },
      )}
      draggable={isMovable}
      onDragEnd={() => {
        dragging.setDragged(undefined)
      }}
      onDragEnter={acceptColumn}
      onDragLeave={() => {
        setIsDropTarget(false)
      }}
      onDragOver={acceptColumn}
      onDragStart={(event: DragEvent<HTMLTableCellElement>) => {
        event.dataTransfer.effectAllowed = "move"
        event.dataTransfer.setData(COLUMN_DRAG_TYPE, column.id)
        dragging.setDragged(column.id)
      }}
      onDrop={(event: DragEvent<HTMLTableCellElement>) => {
        event.preventDefault()
        setIsDropTarget(false)
        dragging.setDragged(undefined)
        if (draggedColumn === undefined) {
          return
        }

        announce(t(reorderColumn({ column: draggedColumn, table, target: column }), { column: columnLabel(draggedColumn), target: label }))
      }}
      style={pinning.style}
    >
      <div className={cn("flex min-w-0 items-center gap-1", { "flex-row-reverse": isEnd })}>
        {column.getCanSort() && (
          <ButtonPrimitive
            className={cn(
              "-mx-1 flex min-w-0 cursor-pointer items-center gap-1.5 rounded-sm px-1 py-0.5 text-left transition-colors duration-200 ease-exp outline-none hover:text-foreground data-focus-visible:ring-2 data-focus-visible:ring-ring/50",
              { "flex-row-reverse text-right": isEnd },
            )}
            onPress={(event) => {
              column.toggleSorting(undefined, event.shiftKey)
            }}
          >
            <span className="line-clamp-2 min-w-0" data-slot="data-grid-header-label">
              <table.FlexRender header={header} />
            </span>
            <SortIndicator column={column} sorts={table.state.sorting.length} />
          </ButtonPrimitive>
        )}
        {!column.getCanSort() && typeof column.columnDef.header === "string" && (
          <span className="line-clamp-2 min-w-0" data-slot="data-grid-header-label">
            {label}
          </span>
        )}
        {!column.getCanSort() && typeof column.columnDef.header !== "string" && <table.FlexRender header={header} />}
        {isMovable && <DataGridColumnMenu announce={announce} column={column} table={table} />}
      </div>
      {column.getCanResize() && <ColumnResizer header={header} label={label} table={table} />}
    </TableHead>
  )
}

const DataGridRowHandle = <TData extends DataGridRow>({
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
  const isFocused = drag.focused === row.id

  useEffect(() => {
    if (isFocused) {
      button.current?.focus()
      drag.onFocused()
    }
  }, [drag, isFocused])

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
          drag.onStep(row, step)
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

const DataGridBodyRow = <TData extends DataGridRow>({
  drag,
  index,
  pins,
  row,
  rowIndex,
  table,
}: {
  readonly drag: DataGridRowDrag<TData>
  readonly index: number
  readonly pins: boolean
  readonly row: Row<DataGridFeatures, TData>
  readonly rowIndex: number
  readonly table: DataGridTableInstance<TData>
}): JSX.Element => (
  <TableRow
    aria-rowindex={rowIndex}
    className={cn("group/row", { "opacity-40": drag.dragged === row.original })}
    {...(row.getIsSelected() && SELECTED_ROW)}
    onDragEnter={(event: DragEvent<HTMLTableRowElement>) => {
      if (drag.isDragging()) {
        acceptMove(event)
      }

      drag.onDragOver(row.original)
    }}
    onDragOver={(event: DragEvent<HTMLTableRowElement>) => {
      if (drag.isDragging()) {
        acceptMove(event)
      }
    }}
    onDrop={(event: DragEvent<HTMLTableRowElement>) => {
      event.preventDefault()
    }}
  >
    {row.getVisibleCells().map((cell) => {
      const pinning = pinningOf({ column: cell.column, pins })

      return (
        <TableCell
          className={cn(
            "truncate border-b border-b-border/70 text-sm group-last/row:border-b-0 group-data-[density=compact]/grid:py-1.5",
            pinning.className,
            {
              "px-1 py-1.5": cell.column.id === REORDER_COLUMN_ID,
              "text-right tabular-nums": cell.column.columnDef.meta?.align === DATA_GRID_ALIGN.END,
              "z-10 bg-card group-hover/row:bg-[color-mix(in_oklab,var(--muted)_45%,var(--card))] group-data-[state=selected]/row:bg-muted":
                pinning.isPinned,
            },
          )}
          key={cell.id}
          style={pinning.style}
        >
          {cell.column.id === REORDER_COLUMN_ID && <DataGridRowHandle drag={drag} index={index} row={row.original} />}
          {cell.column.id !== REORDER_COLUMN_ID && <table.FlexRender cell={cell} />}
        </TableCell>
      )
    })}
  </TableRow>
)

const SkeletonRows = <TData extends DataGridRow>({
  columns,
  pins,
}: {
  readonly columns: readonly Column<DataGridFeatures, TData>[]
  readonly pins: boolean
}): JSX.Element[] =>
  SKELETON_ROWS.map((row) => (
    <TableRow className="hover:bg-transparent" key={row}>
      {columns.map((column) => {
        const pinning = pinningOf({ column, pins })

        return (
          <TableCell
            className={cn("border-b border-b-border/70 group-data-[density=compact]/grid:py-1.5", pinning.className, {
              "z-10 bg-card": pinning.isPinned,
            })}
            key={column.id}
            style={pinning.style}
          >
            <Skeleton
              className={cn("h-lh scale-y-70", {
                "ml-auto size-7 scale-y-100 rounded-md": column.id === ACTIONS_COLUMN_ID,
                "mx-auto size-4 scale-y-100 rounded-sm": column.id === REORDER_COLUMN_ID,
                "size-4 scale-y-100 rounded-sm": column.id === SELECT_COLUMN_ID,
                "w-3/4": isDataColumn(column.id),
              })}
            />
          </TableCell>
        )
      })}
    </TableRow>
  ))

const DataGridEmpty = ({
  description,
  empty,
  isFiltered,
  onClear,
}: {
  readonly description: string | undefined
  readonly empty: string | undefined
  readonly isFiltered: boolean
  readonly onClear: () => void
}): JSX.Element => {
  const t = useTranslations("components.custom.data-grid.empty")

  if (!isFiltered) {
    return (
      <Empty className="sticky left-0 py-16">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Inbox aria-hidden />
          </EmptyMedia>
          <EmptyTitle>
            <output>{empty ?? t("title")}</output>
          </EmptyTitle>
          {description !== undefined && <EmptyDescription>{description}</EmptyDescription>}
        </EmptyHeader>
      </Empty>
    )
  }

  return (
    <Empty className="sticky left-0 py-16">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <SearchX aria-hidden />
        </EmptyMedia>
        <EmptyTitle>
          <output>{t("filteredTitle")}</output>
        </EmptyTitle>
        <EmptyDescription>{t("filteredDescription")}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button onPress={onClear} size="sm" variant="outline">
          {t("clear")}
        </Button>
      </EmptyContent>
    </Empty>
  )
}

export interface DataGridTableProps<TData extends DataGridRow> {
  readonly announce: (message: string) => void
  readonly density: DataGridDensity
  readonly drag: DataGridRowDrag<TData>
  readonly empty: string | undefined
  readonly emptyDescription: string | undefined
  readonly isFiltered: boolean
  readonly isLoading: boolean
  readonly isRefreshing: boolean
  readonly label: string
  readonly onClear: () => void
  readonly onWidth: (width: number) => void
  readonly table: DataGridTableInstance<TData>
  readonly width: number
}

export const DataGridTable = <TData extends DataGridRow>({
  announce,
  density,
  drag,
  empty,
  emptyDescription,
  isFiltered,
  isLoading,
  isRefreshing,
  label,
  onClear,
  onWidth,
  table,
  width,
}: DataGridTableProps<TData>): JSX.Element => {
  const [dragged, setDragged] = useState<string>()
  const columns = table.getVisibleLeafColumns()
  const { rows } = table.getRowModel()
  const { pageIndex, pageSize } = table.state.pagination
  const stretched = columns.findLast((column) => isDataColumn(column.id))
  const pins =
    width === 0 ||
    table.getTotalSize() <= width ||
    width - table.getStartTotalSize() - table.getEndTotalSize() >= DATA_GRID_MIN_SCROLL_WIDTH

  const observeWidth = useCallback(
    (scroller: HTMLDivElement) => {
      const observer = new ResizeObserver((entries) => {
        for (const { contentRect } of entries) {
          onWidth(contentRect.width)
        }
      })
      observer.observe(scroller)

      return () => {
        observer.disconnect()
      }
    },
    [onWidth],
  )

  return (
    <TableContainer
      ref={observeWidth}
      className="group/grid grid-scroller max-h-[max(24rem,calc(100dvh-16rem))] overflow-auto overscroll-x-contain"
      data-density={density}
    >
      <Table
        aria-busy={isLoading || isRefreshing}
        aria-label={label}
        aria-rowcount={table.getRowCount() + HEADER_ROW_INDEX}
        className="table-fixed border-separate border-spacing-0"
        style={{ width: `max(100%, ${String(table.getTotalSize())}px)` }}
      >
        <colgroup>
          {columns.map((column) => (
            <col key={column.id} {...(column !== stretched && { style: { width: column.getSize() } })} />
          ))}
        </colgroup>
        <TableHeader>
          {table.getHeaderGroups().map((group) => (
            <TableRow aria-rowindex={HEADER_ROW_INDEX} className="hover:bg-transparent" key={group.id}>
              {group.headers.map((header) => (
                <DataGridHead
                  announce={announce}
                  dragging={{ dragged, setDragged }}
                  header={header}
                  key={header.id}
                  pins={pins}
                  table={table}
                />
              ))}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody className={cn("transition-opacity duration-200", { "opacity-60": isRefreshing })}>
          {isLoading && <SkeletonRows columns={columns} pins={pins} />}
          {!isLoading &&
            rows.map((row, index) => (
              <DataGridBodyRow
                drag={drag}
                index={index}
                key={row.id}
                pins={pins}
                row={row}
                rowIndex={pageIndex * pageSize + index + FIRST_BODY_ROW_INDEX}
                table={table}
              />
            ))}
        </TableBody>
      </Table>
      {!isLoading && rows.length === 0 && (
        <DataGridEmpty description={emptyDescription} empty={empty} isFiltered={isFiltered} onClear={onClear} />
      )}
    </TableContainer>
  )
}
