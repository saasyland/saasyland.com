import type { JSX } from "react"

import { ArrowUpRight } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { COURSE_PLATFORMS } from "~/src/modules/_core/constants/course-platforms"
import { LANDING } from "~/src/modules/_core/constants/landing"

import { HighlightContent } from "~/src/presentation/components/custom/highlight/highlight-content"
import { HighlightItem } from "~/src/presentation/components/custom/highlight/highlight-item"

export const ProductCase = ({ product }: { readonly product: (typeof LANDING.PRODUCT_CASES)[number] }): JSX.Element => {
  const t = useTranslations("pages.landing.cases")

  return (
    <HighlightItem className="group bg-background" id={product.id}>
      <HighlightContent className="flex h-full flex-col px-6 py-8 md:px-8 md:py-10">
        <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-label text-muted-foreground uppercase">
          <span className="flex items-center gap-x-2.5">
            <span
              aria-hidden
              className={cn("size-1.25 shrink-0 rounded-full", {
                "bg-muted-foreground/40": product.status === LANDING.PRODUCT_CASE_STATUS.LATER,
                "bg-ring": product.status === LANDING.PRODUCT_CASE_STATUS.WAITLIST,
              })}
            />
            {t(`status.${product.status}`)}
            <span aria-hidden className="text-border">
              ·
            </span>
          </span>
          {t(`items.${product.id}.kind`)}
        </p>

        <h3 className="mt-5 text-title text-foreground">
          {product.status === LANDING.PRODUCT_CASE_STATUS.WAITLIST && (
            <a
              className="inline-flex items-center gap-1.5 rounded-sm after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
              href={product.url}
              rel="noreferrer"
              target="_blank"
            >
              {product.name}
              <ArrowUpRight
                aria-hidden
                className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 ease-exp group-hover:translate-x-px group-hover:-translate-y-px motion-reduce:transition-none"
                strokeWidth={1.5}
              />
            </a>
          )}
          {product.status === LANDING.PRODUCT_CASE_STATUS.LATER && product.name}
        </h3>

        <p className="mt-3 max-w-[54ch] text-body-sm text-pretty text-muted-foreground">
          {t(`items.${product.id}.body`, COURSE_PLATFORMS)}
        </p>

        <div className="mt-auto pt-8">
          <p className="text-label text-muted-foreground uppercase">{t("modulesLabel")}</p>
          <p className="mt-2 text-spec text-pretty text-muted-foreground">{t(`items.${product.id}.modules`)}</p>
        </div>
      </HighlightContent>
    </HighlightItem>
  )
}
