import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { PRICING } from "~/src/modules/_core/constants/pricing"
import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"

import { useFormat } from "~/src/hooks/intl/use-format"

import { AnchorButton } from "~/src/presentation/components/shadcn/button"
import { ButtonGroup } from "~/src/presentation/components/shadcn/button-group"

import { HighlightGroup } from "~/src/presentation/components/custom/highlight/highlight-group"
import { Github } from "~/src/presentation/components/custom/icons/github"
import { OtherOption } from "~/src/presentation/components/custom/landing-page/other-option"
import { RepositoryStarsButton } from "~/src/presentation/components/custom/landing-page/repository-stars-button"

import { APP_GITHUB_URL, CONTACT_EMAIL } from "~/src/presentation/branding"

const FREE_PRICE = 0

const SECONDARY_ACTION_CLASSES =
  "inline-flex h-10 items-center justify-center rounded-md border border-border px-4 text-body-sm font-semibold whitespace-nowrap text-foreground transition-[background-color,border-color,translate] duration-200 ease-exp hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-ring active:translate-y-px"

export const OtherOptions = (): JSX.Element => {
  const t = useTranslations("pages.landing.pricing")
  const format = useFormat()

  return (
    <div>
      <h3 className="text-label text-muted-foreground uppercase">{t("otherOptions")}</h3>
      <HighlightGroup className="mt-5 grid gap-5 md:grid-cols-2" element="ul" name="other-options-highlight">
        <OtherOption
          action={
            <ButtonGroup>
              <AnchorButton
                className={cn(SECONDARY_ACTION_CLASSES, "gap-2")}
                href={APP_GITHUB_URL}
                rel="noopener noreferrer"
                target="_blank"
                variant="outline"
              >
                <Github className="size-4 shrink-0" />
                {t("repository-facts.free.cta")}
              </AnchorButton>
              <RepositoryStarsButton className={cn(SECONDARY_ACTION_CLASSES, "font-medium text-muted-foreground")} variant="outline" />
            </ButtonGroup>
          }
          body={t("repository-facts.free.body", REPOSITORY_FACTS)}
          figure={format.currency({ amount: FREE_PRICE, format: I18N.FORMATS.number.price })}
          id="free"
          label={t("repository-facts.free.label")}
          period={t("repository-facts.free.period")}
          title={t("repository-facts.free.title")}
        />
        <OtherOption
          action={
            <a
              className={cn(SECONDARY_ACTION_CLASSES, "h-auto min-h-10 max-w-full py-2 text-center text-balance whitespace-normal")}
              href={`mailto:${CONTACT_EMAIL}?subject=Architecture%20call`}
            >
              {t("license.consulting.cta")}
            </a>
          }
          body={t("license.consulting.body", PRICING.TIER_SUPPORT_VALUES)}
          figure={format.currency({ amount: PRICING.CONSULTING_HOURLY_RATE, format: I18N.FORMATS.number.price })}
          id="consulting"
          label={t("license.consulting.label")}
          period={t("license.consulting.period")}
          title={t("license.consulting.title")}
        />
      </HighlightGroup>
    </div>
  )
}
