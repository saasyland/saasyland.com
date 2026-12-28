import type { JSX } from "react"

import { ArrowRight } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { CLI } from "~/src/modules/_core/constants/cli"
import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"
import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"

import { CtaLink } from "~/src/presentation/components/custom/navigation/cta-link"

import { ROUTES } from "~/src/routes"

export const PostCta = (): JSX.Element => {
  const t = useTranslations("pages.blog.post.cta")

  return (
    <aside className="mt-16 rounded-lg border border-border bg-card p-7 md:p-8">
      <p className="text-label text-muted-foreground uppercase">{t("label")}</p>
      <h2 className="mt-3 max-w-[26ch] text-title text-balance text-foreground">{t("title")}</h2>
      <p className="mt-3 max-w-[64ch] text-body-sm text-pretty text-muted-foreground">
        {t("body", { ...REPOSITORY_FACTS, ...CLI.GENERATION_VALUES })}
      </p>

      <div className="mt-7 flex flex-wrap items-center gap-x-3 gap-y-4">
        <CtaLink variant="primary" hash={ELEMENT_IDS.MARKETING_SECTION.PRICING} to={ROUTES.HOME}>
          {t("primary")}
        </CtaLink>
        <CtaLink variant="secondary" to={ROUTES.DOCS.INDEX}>
          {t("secondary")}
          <ArrowRight
            aria-hidden
            className="size-3.5 text-muted-foreground transition-transform duration-200 ease-exp group-hover:translate-x-0.5 motion-reduce:transition-none"
            strokeWidth={2}
          />
        </CtaLink>
      </div>
    </aside>
  )
}
