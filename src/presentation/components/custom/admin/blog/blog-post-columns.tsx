import { useMemo } from "react"

import { createColumnHelper } from "@tanstack/react-table"
import { useFormatter, useTranslations } from "use-intl/react"

import { ACTIONS_COLUMN_ID, DATA_GRID_FILTER, DATA_GRID_PIN } from "~/src/integrations/tanstack-table/table.constants"
import type { DataGridFeatures } from "~/src/integrations/tanstack-table/table.features"
import type { DataGridColumn } from "~/src/integrations/tanstack-table/table.types"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { localize } from "~/src/modules/_core/utils/localized-text"

import { postUrl } from "~/src/lib/blog/blog-link"
import type { BlogPostRow } from "~/src/lib/blog/blog-posts"

import { BlogPostActions } from "~/src/presentation/components/custom/admin/blog/blog-post-actions"
import { BlogPostLanguages } from "~/src/presentation/components/custom/admin/blog/blog-post-languages"

import { BLOG_POST_COLUMN_SIZES } from "~/src/presentation/styles/column-sizes/blog"

export const BLOG_POST_GRID_ID = "blog-posts"

const LIST_SEPARATOR = " "

const columnHelper = createColumnHelper<DataGridFeatures, BlogPostRow>()

export const useBlogPostColumns = (): DataGridColumn<BlogPostRow>[] => {
  const t = useTranslations("pages.admin.blog.table")
  const format = useFormatter()
  const locale = getCurrentLocale()

  return useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor((row) => localize({ locale, text: row.title }), {
          cell: ({ getValue, row }) => (
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-sm font-medium text-foreground">{getValue()}</span>
              <span className="truncate font-mono text-spec text-muted-foreground">{postUrl(row.original.id)}</span>
            </div>
          ),

          header: t("headers.post"),
          id: "post",
          meta: { filter: { kind: DATA_GRID_FILTER.TEXT }, pinned: DATA_GRID_PIN.START },
          size: BLOG_POST_COLUMN_SIZES.post,
          sortFn: "text",
        }),
        columnHelper.accessor("locales", {
          cell: ({ getValue }) => <BlogPostLanguages locales={getValue()} />,
          enableSorting: false,
          header: t("headers.languages"),
          id: "languages",
          meta: { export: ({ locales }) => locales.join(LIST_SEPARATOR) },
          size: BLOG_POST_COLUMN_SIZES.languages,
        }),
        columnHelper.accessor("date", {
          cell: ({ getValue }) => <span className="text-sm text-foreground">{format.dateTime(getValue(), "calendarDate")}</span>,
          header: t("headers.published"),
          id: "published",
          meta: { filter: { kind: DATA_GRID_FILTER.DATE_RANGE } },
          size: BLOG_POST_COLUMN_SIZES.published,
          sortFn: "datetime",
        }),
        columnHelper.accessor("updated", {
          cell: ({ getValue }) => {
            const updated = getValue()
            if (updated) {
              return <span className="text-sm text-foreground">{format.dateTime(updated, "calendarDate")}</span>
            }

            return <span className="text-sm text-muted-foreground">{t("notUpdated")}</span>
          },

          header: t("headers.updated"),
          meta: { filter: { kind: DATA_GRID_FILTER.DATE_RANGE } },
          size: BLOG_POST_COLUMN_SIZES.updated,
          sortFn: "datetime",
        }),
        columnHelper.display({ cell: ({ row }) => <BlogPostActions post={row.original} />, id: ACTIONS_COLUMN_ID }),
      ]),
    [format, locale, t],
  )
}
