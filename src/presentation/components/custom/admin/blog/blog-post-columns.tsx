import { type JSX, useMemo } from "react"

import { linkOptions } from "@tanstack/react-router"
import { type CellContext, createColumnHelper } from "@tanstack/react-table"
import { ExternalLink, Link2, Pencil } from "lucide-react"
import { toast } from "sonner"
import { useFormatter, useTranslations } from "use-intl/react"

import { DATA_GRID_FILTER, DATA_GRID_PIN, type DataGridFeatures } from "~/src/integrations/tanstack-table/table.features"
import type { DataGridColumn } from "~/src/integrations/tanstack-table/table.types"
import { localizeHref } from "~/src/integrations/use-intl/i18n.paths"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { localize } from "~/src/modules/_core/utils/localized-text"

import type { BlogPostRow } from "~/src/lib/blog-posts"

import { DropdownMenuItem } from "~/src/presentation/components/shadcn/dropdown-menu"

import { BLOG_POST_COLUMN_SIZES } from "~/src/presentation/components/custom/admin/blog-pending"
import { RowMenu } from "~/src/presentation/components/custom/data-grid/row-menu"

import { ROUTES } from "~/src/routes"

export const BLOG_POST_GRID_ID = "blog-posts"

const LIST_SEPARATOR = " "

const postPath = (slug: string): string => `${ROUTES.BLOG.INDEX}/${slug}`

const PostCell = ({ getValue, row }: CellContext<DataGridFeatures, BlogPostRow, string>): JSX.Element => (
  <div className="flex min-w-0 flex-col">
    <span className="truncate text-sm font-medium text-foreground">{getValue()}</span>
    <span className="truncate font-mono text-spec text-muted-foreground">{postPath(row.original.id)}</span>
  </div>
)

const LanguagesCell = ({ getValue }: CellContext<DataGridFeatures, BlogPostRow, BlogPostRow["locales"]>): JSX.Element => {
  const t = useTranslations("locales")

  return (
    <ul className="flex flex-wrap gap-1">
      {getValue().map((locale) => (
        <li className="rounded-sm border border-border px-1 font-mono text-spec text-muted-foreground" key={locale}>
          <span aria-hidden>{new Intl.Locale(locale).language}</span>
          <span className="sr-only">{t(locale)}</span>
        </li>
      ))}
    </ul>
  )
}

const PublishedCell = ({ getValue }: CellContext<DataGridFeatures, BlogPostRow, Date>): JSX.Element => {
  const format = useFormatter()

  return <span className="text-sm text-foreground">{format.dateTime(getValue(), "calendarDate")}</span>
}

const UpdatedCell = ({ getValue }: CellContext<DataGridFeatures, BlogPostRow, BlogPostRow["updated"]>): JSX.Element => {
  const t = useTranslations("pages.admin.blog.table")
  const format = useFormatter()

  const updated = getValue()

  if (updated === undefined) {
    return <span className="text-sm text-muted-foreground">{t("notUpdated")}</span>
  }

  return <span className="text-sm text-foreground">{format.dateTime(updated, "calendarDate")}</span>
}

export const BlogPostActions = ({ row }: { readonly row: BlogPostRow }): JSX.Element => {
  const t = useTranslations("pages.admin.blog.actions")
  const locale = getCurrentLocale()
  const href = localizeHref({ href: postPath(row.id), locale })

  const copyLink = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(new URL(href, globalThis.location.origin).href)
    } catch {
      toast.error(t("copyFailed"))

      return
    }

    toast.success(t("copied"))
  }

  return (
    <div className="flex justify-end">
      <RowMenu label={t("menu", { title: localize({ locale, text: row.title }) })}>
        <DropdownMenuItem href={linkOptions({ params: { slug: row.id }, to: "/admin/blog/$slug" })} textValue={t("edit")}>
          <Pencil aria-hidden />
          {t("edit")}
        </DropdownMenuItem>
        <DropdownMenuItem href={href} target="_blank" textValue={t("view")}>
          <ExternalLink aria-hidden />
          {t("view")}
        </DropdownMenuItem>
        <DropdownMenuItem
          onAction={() => {
            void copyLink()
          }}
          textValue={t("copyLink")}
        >
          <Link2 aria-hidden />
          {t("copyLink")}
        </DropdownMenuItem>
      </RowMenu>
    </div>
  )
}

const columnHelper = createColumnHelper<DataGridFeatures, BlogPostRow>()

export const useBlogPostColumns = (): DataGridColumn<BlogPostRow>[] => {
  const t = useTranslations("pages.admin.blog.table")
  const locale = getCurrentLocale()

  return useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor((row) => localize({ locale, text: row.title }), {
          cell: PostCell,
          header: t("headers.post"),
          id: "post",
          meta: { filter: { kind: DATA_GRID_FILTER.TEXT }, pinned: DATA_GRID_PIN.START },
          size: BLOG_POST_COLUMN_SIZES.post,
          sortFn: "text",
        }),
        columnHelper.accessor("locales", {
          cell: LanguagesCell,
          enableSorting: false,
          header: t("headers.languages"),
          id: "languages",
          meta: { export: ({ locales }) => locales.join(LIST_SEPARATOR) },
          size: BLOG_POST_COLUMN_SIZES.languages,
        }),
        columnHelper.accessor("date", {
          cell: PublishedCell,
          header: t("headers.published"),
          id: "published",
          meta: { filter: { kind: DATA_GRID_FILTER.DATE_RANGE } },
          size: BLOG_POST_COLUMN_SIZES.published,
          sortFn: "datetime",
        }),
        columnHelper.accessor("updated", {
          cell: UpdatedCell,
          header: t("headers.updated"),
          meta: { filter: { kind: DATA_GRID_FILTER.DATE_RANGE } },
          size: BLOG_POST_COLUMN_SIZES.updated,
          sortFn: "datetime",
        }),
      ]),
    [locale, t],
  )
}
