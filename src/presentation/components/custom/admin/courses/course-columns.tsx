import { type JSX, useMemo, useState } from "react"

import { linkOptions } from "@tanstack/react-router"
import { type CellContext, createColumnHelper } from "@tanstack/react-table"
import { ExternalLink, Link2, Pencil, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { useFormatter, useTranslations } from "use-intl/react"

import { DATA_GRID_ALIGN, DATA_GRID_FILTER, DATA_GRID_PIN, type DataGridFeatures } from "~/src/integrations/tanstack-table/table.features"
import type { DataGridColumn } from "~/src/integrations/tanstack-table/table.types"
import { localizeHref } from "~/src/integrations/use-intl/i18n.paths"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { localize } from "~/src/modules/_core/utils/localized-text"
import { COURSE_KINDS, COURSE_STATUS, COURSE_STATUSES } from "~/src/modules/course/course.constants"
import type { Course } from "~/src/modules/course/course.types"

import { Badge, type BadgeVariant } from "~/src/presentation/components/shadcn/badge"
import { DropdownMenuItem, DropdownMenuSeparator } from "~/src/presentation/components/shadcn/dropdown-menu"

import { COURSE_COLUMN_SIZES } from "~/src/presentation/components/custom/admin/courses-pending"
import { DeleteCoursesDialog } from "~/src/presentation/components/custom/admin/courses/delete-courses-dialog"
import { RowMenu } from "~/src/presentation/components/custom/data-grid/row-menu"

import { ROUTES } from "~/src/routes"

const COURSE_STATUS_BADGES: Record<Course["select"]["status"], BadgeVariant> = {
  [COURSE_STATUS.DRAFT]: "neutral",
  [COURSE_STATUS.PUBLISHED]: "accent",
}

type CourseRow = Course["listRow"]

export const COURSE_GRID_ID = "courses"

const TitleCell = ({ row }: CellContext<DataGridFeatures, CourseRow, CourseRow["title"]>): JSX.Element => (
  <div className="flex min-w-0 flex-col">
    <span className="truncate text-sm font-medium text-foreground">
      {localize({ locale: getCurrentLocale(), text: row.original.title })}
    </span>
    <span className="truncate font-mono text-spec text-muted-foreground">{`${ROUTES.COURSES}/${row.original.slug}`}</span>
  </div>
)

const KindCell = ({ getValue }: CellContext<DataGridFeatures, CourseRow, CourseRow["kind"]>): JSX.Element => {
  const t = useTranslations("pages.admin.courses.form.kinds")

  return <span className="text-sm text-muted-foreground">{t(getValue())}</span>
}

const StatusCell = ({ getValue }: CellContext<DataGridFeatures, CourseRow, CourseRow["status"]>): JSX.Element => {
  const t = useTranslations("pages.admin.courses.form.statuses")

  return <Badge variant={COURSE_STATUS_BADGES[getValue()]}>{t(getValue())}</Badge>
}

const LessonsCell = ({ getValue }: CellContext<DataGridFeatures, CourseRow, number>): JSX.Element => (
  <span className="text-sm text-muted-foreground tabular-nums">{getValue()}</span>
)

const UpdatedCell = ({ getValue }: CellContext<DataGridFeatures, CourseRow, Date>): JSX.Element => {
  const format = useFormatter()

  return <span className="text-sm text-muted-foreground">{format.dateTime(getValue(), "date")}</span>
}

const PositionCell = ({ getValue }: CellContext<DataGridFeatures, CourseRow, number>): JSX.Element => (
  <span className="text-sm text-muted-foreground tabular-nums">{getValue()}</span>
)

export const CourseActions = ({ row }: { readonly row: CourseRow }): JSX.Element => {
  const t = useTranslations("pages.admin.courses.actions")
  const [isDeleting, setIsDeleting] = useState(false)
  const title = localize({ locale: getCurrentLocale(), text: row.title })
  const path = `${ROUTES.COURSES}/${row.slug}`

  const copyLink = async (): Promise<void> => {
    const link = new URL(localizeHref({ href: path, locale: getCurrentLocale() }), globalThis.location.origin)
    try {
      await navigator.clipboard.writeText(link.href)
    } catch {
      toast.error(t("copyFailed"))

      return
    }

    toast.success(t("copied"))
  }

  return (
    <div className="flex justify-end">
      <RowMenu label={t("menu", { title })}>
        <DropdownMenuItem href={linkOptions({ params: { courseId: row.id }, to: "/admin/courses/$courseId" })} textValue={t("edit")}>
          <Pencil aria-hidden />
          {t("edit")}
        </DropdownMenuItem>
        {row.status === COURSE_STATUS.PUBLISHED && (
          <DropdownMenuItem href={path} target="_blank" textValue={t("view")}>
            <ExternalLink aria-hidden />
            {t("view")}
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          onAction={() => {
            void copyLink()
          }}
          textValue={t("copyLink")}
        >
          <Link2 aria-hidden />
          {t("copyLink")}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onAction={() => {
            setIsDeleting(true)
          }}
          variant="destructive"
          textValue={t("delete")}
        >
          <Trash2 aria-hidden />
          {t("delete")}
        </DropdownMenuItem>
      </RowMenu>
      <DeleteCoursesDialog courses={[row]} isOpen={isDeleting} onOpenChange={setIsDeleting} />
    </div>
  )
}

const columnHelper = createColumnHelper<DataGridFeatures, CourseRow>()

export const useCourseColumns = (): DataGridColumn<CourseRow>[] => {
  const t = useTranslations("pages.admin.courses")

  return useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor("position", {
          cell: PositionCell,
          enableResizing: false,
          enableSorting: false,
          header: t("table.headers.position"),
          meta: { align: DATA_GRID_ALIGN.END, pinned: DATA_GRID_PIN.START },
          minSize: COURSE_COLUMN_SIZES.position,
          size: COURSE_COLUMN_SIZES.position,
        }),
        columnHelper.accessor("title", {
          cell: TitleCell,
          enableSorting: false,
          header: t("table.headers.course"),
          id: "course",
          meta: {
            export: ({ slug, title }) => `${localize({ locale: getCurrentLocale(), text: title })} (/courses/${slug})`,
            filter: { kind: DATA_GRID_FILTER.TEXT },
            pinned: DATA_GRID_PIN.START,
          },
          size: COURSE_COLUMN_SIZES.course,
        }),
        columnHelper.accessor("kind", {
          cell: KindCell,
          header: t("table.headers.kind"),
          meta: {
            export: ({ kind }) => t(`form.kinds.${kind}`),

            filter: {
              kind: DATA_GRID_FILTER.MULTI_SELECT,
              options: COURSE_KINDS.map((value) => ({ label: t(`form.kinds.${value}`), value })),
            },
          },
          size: COURSE_COLUMN_SIZES.kind,
        }),
        columnHelper.accessor("status", {
          cell: StatusCell,
          header: t("table.headers.status"),
          meta: {
            export: ({ status }) => t(`form.statuses.${status}`),

            filter: {
              kind: DATA_GRID_FILTER.MULTI_SELECT,
              options: COURSE_STATUSES.map((value) => ({ label: t(`form.statuses.${value}`), value })),
            },
          },
          size: COURSE_COLUMN_SIZES.status,
        }),
        columnHelper.accessor("lessons", {
          cell: LessonsCell,
          header: t("table.headers.lessons"),
          meta: { align: DATA_GRID_ALIGN.END, filter: { kind: DATA_GRID_FILTER.NUMBER_RANGE } },
          size: COURSE_COLUMN_SIZES.lessons,
        }),
        columnHelper.accessor("updatedAt", {
          cell: UpdatedCell,
          header: t("table.headers.updated"),
          meta: { filter: { kind: DATA_GRID_FILTER.DATE_RANGE } },
          size: COURSE_COLUMN_SIZES.updatedAt,
        }),
      ]),
    [t],
  )
}
