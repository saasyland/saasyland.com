import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Columns3,
  Download,
  ListFilter,
  RotateCcw,
  Rows3,
  Rows4,
} from "lucide-react"
import type { PropsWithChildren, ReactNode } from "react"
import { useTranslations } from "use-intl/react"

import { Button } from "./button"
import { Card } from "./card"
import { PageButton } from "./page-button"

const PAGE_SIZE = 10

interface DataGridProps {
  readonly header: ReactNode
  readonly search: ReactNode
  readonly total: number
}

export function DataGrid({ children, header, search, total }: PropsWithChildren<DataGridProps>) {
  const t = useTranslations("components.custom.data-grid")
  const shown = Math.min(PAGE_SIZE, total)
  const hasNextPage = total > shown

  return (
    <Card>
      <div className="flex flex-col gap-2.5 p-2.5">
        <div className="flex items-center gap-2">
          {search}
          <span className="flex">
            <Button variant="icon">
              <Rows4 />
            </Button>
            <Button className="-ml-px" variant="icon">
              <Rows3 />
            </Button>
          </span>
          <Button variant="icon">
            <Columns3 />
          </Button>
          <Button variant="icon">
            <Download />
          </Button>
          <span className="flex h-8 w-9 items-center justify-center text-muted-foreground">
            <RotateCcw className="size-4" />
          </span>
        </div>
        <span>
          <Button variant="outline">
            <ListFilter />
            {t("filters.filter")}
          </Button>
        </span>
      </div>
      {header}
      {children}
      <div className="flex h-13 items-center gap-4 px-3 text-body-sm text-muted-foreground">
        <span>{t("pagination.rowsPerPage")}</span>
        <span className="flex h-8 items-center gap-4.5 rounded-md border border-input px-2.5 text-foreground">
          {PAGE_SIZE}
          <ChevronDown className="size-3.5 text-muted-foreground" />
        </span>
        <span className="text-foreground">{t("pagination.range", { from: 1, to: shown, total })}</span>
        <span className="grow" />
        <span className="text-foreground">{t("pagination.page", { current: 1, total: Math.ceil(total / PAGE_SIZE) })}</span>
        <span className="flex gap-1.5">
          <PageButton icon={ChevronsLeft} />
          <PageButton icon={ChevronLeft} />
          <PageButton icon={ChevronRight} isEnabled={hasNextPage} />
          <PageButton icon={ChevronsRight} isEnabled={hasNextPage} />
        </span>
      </div>
    </Card>
  )
}
