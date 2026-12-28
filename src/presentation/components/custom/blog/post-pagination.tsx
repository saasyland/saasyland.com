import type { JSX } from "react"

import { getRouteApi } from "@tanstack/react-router"
import { ArrowLeft, ArrowRight } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { blogArchivePath } from "~/src/lib/blog/blog-archive"

import { CtaLink } from "~/src/presentation/components/custom/navigation/cta-link"

import { ROUTE_IDS } from "~/src/routes"

const ICON_CLASSNAME = "size-3.5 text-muted-foreground transition-transform duration-200 ease-exp motion-reduce:transition-none"

const route = getRouteApi(ROUTE_IDS.BLOG.PAGE)

export const PostPagination = (): JSX.Element => {
  const t = useTranslations("pages.blog.archive")

  const { page, pages } = route.useLoaderData()

  return (
    <nav aria-label={t("pagination")} className="mt-10 grid grid-cols-[1fr_auto_1fr] items-center gap-4">
      <div>
        <CtaLink variant="secondary" rel="prev" to={blogArchivePath(page - 1)}>
          <ArrowLeft aria-hidden className={cn(ICON_CLASSNAME, "group-hover:-translate-x-0.5")} strokeWidth={2} />
          {t("newer")}
        </CtaLink>
      </div>
      <p className="text-spec text-muted-foreground tabular-nums">{t("pageOf", { page, pages })}</p>
      <div className="flex justify-end">
        {page < pages && (
          <CtaLink variant="secondary" rel="next" to={blogArchivePath(page + 1)}>
            {t("older")}
            <ArrowRight aria-hidden className={cn(ICON_CLASSNAME, "group-hover:translate-x-0.5")} strokeWidth={2} />
          </CtaLink>
        )}
      </div>
    </nav>
  )
}
