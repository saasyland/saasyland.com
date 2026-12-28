import { useMemo } from "react"

import { createColumnHelper } from "@tanstack/react-table"
import { useTranslations } from "use-intl/react"

import { TABLE } from "~/src/integrations/tanstack-table/table.constants"
import type { Table } from "~/src/integrations/tanstack-table/table.types"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"

import type { Blog } from "~/src/modules/_core/types/blog"
import { localize } from "~/src/modules/_core/utils/localized-text"

import { postUrl } from "~/src/lib/blog/blog-link"

import { BlogPostActions } from "~/src/presentation/components/custom/admin/blog/blog-post-actions"
import { BlogPostDateCell } from "~/src/presentation/components/custom/admin/blog/blog-post-date-cell"
import { BlogPostLanguages } from "~/src/presentation/components/custom/admin/blog/blog-post-languages"

import { BLOG_POST_COLUMN_SIZES } from "~/src/presentation/styles/column-sizes/blog"

export const BLOG_POST_GRID_ID = "blog-posts"

const LIST_SEPARATOR = " "

const columnHelper = createColumnHelper<Table["features"], Blog["postRow"]>()

export const useBlogPostColumns = (): Table<Blog["postRow"]>["columnDef"][] => {
  const t = useTranslations("pages.admin.blog.table")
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
          meta: { filter: { kind: TABLE.FILTER.TEXT }, pinned: TABLE.PIN.START },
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
          cell: ({ getValue }) => <BlogPostDateCell date={getValue()} />,
          header: t("headers.published"),
          id: "published",
          meta: { filter: { kind: TABLE.FILTER.DATE_RANGE } },
          size: BLOG_POST_COLUMN_SIZES.published,
          sortFn: "datetime",
        }),
        columnHelper.accessor("updated", {
          cell: ({ getValue }) => <BlogPostDateCell date={getValue()} />,
          header: t("headers.updated"),
          meta: { filter: { kind: TABLE.FILTER.DATE_RANGE } },
          size: BLOG_POST_COLUMN_SIZES.updated,
          sortFn: "datetime",
        }),
        columnHelper.display({ cell: ({ row }) => <BlogPostActions post={row.original} />, id: TABLE.ACTIONS_COLUMN_ID }),
      ]),
    [locale, t],
  )
}
