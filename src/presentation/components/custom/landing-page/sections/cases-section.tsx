import type { JSX } from "react"

import { ArrowRight } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { PRODUCT_CASES } from "~/src/data/marketing"

import { HighlightGroup } from "~/src/presentation/components/custom/highlight/highlight-group"
import { ProductCase } from "~/src/presentation/components/custom/landing-page/components/product-case"
import { Reveal } from "~/src/presentation/components/custom/landing-page/components/reveal"
import { SECTION_CLASSES } from "~/src/presentation/components/custom/section-styles"

import { CONTACT_EMAIL } from "~/src/presentation/branding"

export const CasesSection = (): JSX.Element => {
  const t = useTranslations("pages.landing.cases")

  return (
    <section className="relative border-t border-border">
      <div className={SECTION_CLASSES.CONTAINER}>
        <Reveal variant="heading">
          <h2 className="max-w-[18ch] text-headline-peak text-balance text-foreground">{t("title")}</h2>
          <p className={SECTION_CLASSES.LEAD}>{t("description")}</p>
        </Reveal>

        <Reveal className="mt-14 [--rise-delay:100ms] md:mt-20">
          <HighlightGroup className="grid gap-px border-y border-border bg-border lg:grid-cols-3" name="cases-highlight">
            {PRODUCT_CASES.map((product) => (
              <ProductCase key={product.id} product={product} />
            ))}
          </HighlightGroup>

          <div className="mt-10 flex flex-wrap items-baseline gap-x-4 gap-y-2">
            <p className="text-body-sm text-muted-foreground">{t("invite")}</p>
            <a
              className="group inline-flex items-center gap-2 rounded-sm text-body-sm font-medium text-foreground transition-colors duration-200 ease-exp hover:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
              href={`mailto:${CONTACT_EMAIL}?subject=Built%20on%20SaaSy%20Land`}
            >
              {t("inviteCta")}
              <ArrowRight
                aria-hidden
                className="size-3.5 transition-transform duration-200 ease-exp group-hover:translate-x-0.5 motion-reduce:transition-none"
                strokeWidth={2}
              />
            </a>
          </div>
        </Reveal>
      </div>
    </section>
  )
}
