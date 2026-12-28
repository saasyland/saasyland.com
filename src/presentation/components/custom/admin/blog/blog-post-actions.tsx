import type { JSX } from "react"

import { linkOptions } from "@tanstack/react-router"
import { ExternalLink, Link2, Pencil } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"
import { localizeHref } from "~/src/integrations/use-intl/i18n.paths"

import type { Blog } from "~/src/modules/_core/types/blog"
import { localize } from "~/src/modules/_core/utils/localized-text"

import { postUrl } from "~/src/lib/blog/blog-link"
import { copyText } from "~/src/lib/browser/copy-text"

import { DropdownMenuItem } from "~/src/presentation/components/shadcn/dropdown-menu"

import { RowMenu } from "~/src/presentation/components/custom/data-grid/row-menu"

import { ROUTES } from "~/src/routes"

export const BlogPostActions = ({ post }: { readonly post: Blog["postRow"] }): JSX.Element => {
  const t = useTranslations("pages.admin.blog.actions")
  const locale = getCurrentLocale()
  const href = localizeHref({ href: postUrl(post.id), locale })

  return (
    <div className="flex justify-end">
      <RowMenu label={t("menu", { title: localize({ locale, text: post.title }) })}>
        <DropdownMenuItem href={linkOptions({ params: { slug: post.id }, to: ROUTES.ADMIN.BLOG.POST })} textValue={t("edit")}>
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
