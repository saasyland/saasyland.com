import { useMemo } from "react"

import { createColumnHelper } from "@tanstack/react-table"
import { useTranslations } from "use-intl/react"

import { ACTIONS_COLUMN_ID, DATA_GRID_ALIGN, DATA_GRID_FILTER, DATA_GRID_PIN } from "~/src/integrations/tanstack-table/table.constants"
import type { DataGridFeatures } from "~/src/integrations/tanstack-table/table.features"
import type { DataGridColumn } from "~/src/integrations/tanstack-table/table.types"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { localize } from "~/src/modules/_core/utils/localized-text"
import { COURSE_KINDS, COURSE_STATUS, COURSE_STATUSES } from "~/src/modules/course/course.constants"
import type { Course } from "~/src/modules/course/course.types"
import { coursePath } from "~/src/modules/course/course.utils"

import { Badge, type BadgeVariant } from "~/src/presentation/components/shadcn/badge"

import { CourseActions } from "~/src/presentation/components/custom/admin/courses/course-actions"
import { DataGridDateCell } from "~/src/presentation/components/custom/data-grid/data-grid-date-cell"

import { COURSE_COLUMN_SIZES } from "~/src/presentation/styles/column-sizes/courses"

const COURSE_STATUS_BADGES: Record<Course["select"]["status"], BadgeVariant> = {
  [COURSE_STATUS.DRAFT]: "neutral",
  [COURSE_STATUS.PUBLISHED]: "accent",
}

export const COURSE_GRID_ID = "courses"

const columnHelper = createColumnHelper<DataGridFeatures, Course["listRow"]>()

export const useCourseColumns = (): DataGridColumn<Course["listRow"]>[] => {
  const t = useTranslations("pages.admin.courses")

  return useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor("position", {
          cell: ({ getValue }) => <span className="text-sm text-muted-foreground tabular-nums">{getValue()}</span>,
          enableResizing: false,
          enableSorting: false,
          header: t("table.headers.position"),
          meta: { align: DATA_GRID_ALIGN.END, pinned: DATA_GRID_PIN.START },
          minSize: COURSE_COLUMN_SIZES.position,
          size: COURSE_COLUMN_SIZES.position,
        }),
        columnHelper.accessor("title", {
          cell: ({ getValue, row }) => (
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-sm font-medium text-foreground">
                {localize({ locale: getCurrentLocale(), text: getValue() })}
              </span>
              <span className="truncate font-mono text-spec text-muted-foreground">{coursePath(row.original.slug)}</span>
            </div>
          ),

          enableSorting: false,
          header: t("table.headers.course"),
          id: "course",
          meta: {
            export: ({ slug, title }) => `${localize({ locale: getCurrentLocale(), text: title })} (${coursePath(slug)})`,
            filter: { kind: DATA_GRID_FILTER.TEXT },
            pinned: DATA_GRID_PIN.START,
          },
          size: COURSE_COLUMN_SIZES.course,
        }),
        columnHelper.accessor("kind", {
          cell: ({ getValue }) => <span className="text-sm text-muted-foreground">{t(`form.kinds.${getValue()}`)}</span>,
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
          cell: ({ getValue }) => <Badge variant={COURSE_STATUS_BADGES[getValue()]}>{t(`form.statuses.${getValue()}`)}</Badge>,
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
          cell: ({ getValue }) => <span className="text-sm text-muted-foreground tabular-nums">{getValue()}</span>,
          header: t("table.headers.lessons"),
          meta: { align: DATA_GRID_ALIGN.END, filter: { kind: DATA_GRID_FILTER.NUMBER_RANGE } },
          size: COURSE_COLUMN_SIZES.lessons,
        }),
        columnHelper.accessor("updatedAt", {
          cell: ({ getValue }) => <DataGridDateCell date={getValue()} />,
          header: t("table.headers.updated"),
          meta: { filter: { kind: DATA_GRID_FILTER.DATE_RANGE } },
          size: COURSE_COLUMN_SIZES.updatedAt,
        }),
        columnHelper.display({ cell: ({ row }) => <CourseActions course={row.original} />, id: ACTIONS_COLUMN_ID }),
      ]),
    [t],
  )
}
