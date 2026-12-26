import type { JSX } from "react"

import { linkOptions } from "@tanstack/react-router"
import { ExternalLink, Link2, Pencil } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { localizeHref } from "~/src/integrations/use-intl/i18n.paths"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { localize } from "~/src/modules/_core/utils/localized-text"

import { postUrl } from "~/src/lib/blog/blog-link"
import type { BlogPostRow } from "~/src/lib/blog/blog-posts"
import { copyText } from "~/src/lib/browser/copy-text"

import { DropdownMenuItem } from "~/src/presentation/components/shadcn/dropdown-menu"

import { RowMenu } from "~/src/presentation/components/custom/data-grid/row-menu"

export const BlogPostActions = ({ row }: { readonly row: BlogPostRow }): JSX.Element => {
  const t = useTranslations("pages.admin.blog.actions")
  const locale = getCurrentLocale()
  const href = localizeHref({ href: postUrl(row.id), locale })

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
            void copyText({ copied: t("copied"), failed: t("copyFailed"), text: new URL(href, globalThis.location.origin).href })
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
