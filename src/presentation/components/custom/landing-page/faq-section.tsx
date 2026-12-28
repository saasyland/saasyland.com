import type { JSX, PropsWithChildren } from "react"

import { ArrowRight } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { CLI } from "~/src/modules/_core/constants/cli"
import { COURSE_PLATFORMS } from "~/src/modules/_core/constants/course-platforms"
import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"
import { PRICING } from "~/src/modules/_core/constants/pricing"
import { REFUND_TERMS } from "~/src/modules/_core/constants/refund-terms"
import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "~/src/presentation/components/shadcn/accordion"

import { FaqItemIcon } from "~/src/presentation/components/custom/faq/faq-item-icon"
import { Reveal } from "~/src/presentation/components/custom/landing-page/reveal"

import { CONTACT_EMAIL } from "~/src/presentation/branding"

const FAQ_ITEM_IDS = ["q1", "q11", "q5", "q3", "q2", "q7", "q6", "q9", "q8", "q4", "q12"] as const

export const FaqSection = ({ children }: PropsWithChildren): JSX.Element => {
  const t = useTranslations("pages.landing.faq")

  return (
    <section className="relative border-t border-border" id={ELEMENT_IDS.MARKETING_SECTION.FAQ}>
      <div className="mx-auto grid w-full max-w-site gap-x-16 gap-y-12 px-6 py-section md:px-10 md:py-32 lg:grid-cols-[1fr_1.5fr] lg:items-start">
        <Reveal variant="heading" className="lg:sticky lg:top-24">
          <h2 className="max-w-[14ch] text-headline-peak text-balance text-foreground">{t("title")}</h2>
          <p className="mt-5 max-w-md text-lead text-pretty text-muted-foreground">{t("lead")}</p>
          <a
            className="group mt-10 inline-flex items-center gap-2 rounded-sm text-body-sm font-medium text-foreground transition-colors duration-200 ease-exp hover:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
            href={`mailto:${CONTACT_EMAIL}`}
          >
            {t("contact")}
            <ArrowRight
              aria-hidden
              className="size-3.5 transition-transform duration-200 ease-exp group-hover:translate-x-0.5 motion-reduce:transition-none"
              strokeWidth={2}
            />
          </a>
          <p className="mt-3 text-spec text-pretty text-muted-foreground">{t("contactNote", { email: CONTACT_EMAIL })}</p>
        </Reveal>

        <Reveal className="min-w-0 [--rise-delay:100ms]">
          <Accordion className="border-t border-border" defaultExpandedKeys={["q1"]}>
            {FAQ_ITEM_IDS.map((id) => (
              <AccordionItem id={id} key={id}>
                <AccordionTrigger className="gap-8 rounded-none py-5 text-body-sm font-medium text-foreground transition-colors duration-200 ease-exp hover:text-muted-foreground hover:no-underline **:data-[slot=accordion-trigger-icon]:hidden">
                  <span className="min-w-0 text-pretty">{t(`repository-facts.items.${id}.question`, REPOSITORY_FACTS)}</span>
                  <FaqItemIcon />
                </AccordionTrigger>
                <AccordionContent className="max-w-[68ch] pr-8 pb-6 text-body text-pretty text-muted-foreground">
                  {t.rich(`items.${id}.answer`, {
                    ...REPOSITORY_FACTS,
                    ...CLI.GENERATION_VALUES,
                    ...COURSE_PLATFORMS,
                    ...PRICING.TIER_SUPPORT_VALUES,
                    days: REFUND_TERMS.WITHDRAWAL_DAYS,
                  })}
                </AccordionContent>
              </AccordionItem>
            ))}
            {children}
          </Accordion>
        </Reveal>
      </div>
    </section>
  )
}
