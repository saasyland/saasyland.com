import type { JSX, ReactNode } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useTranslations } from "use-intl/react"

import { PRICING } from "~/src/modules/_core/constants/pricing"
import { LICENSE } from "~/src/modules/license/license.constants"
import { currentLicenseQuery } from "~/src/modules/license/use-cases/get-current-license"

import { mailtoUrl } from "~/src/lib/browser/mailto"

import { AnchorButton } from "~/src/presentation/components/shadcn/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"

import { CONTACT_EMAIL } from "~/src/presentation/branding"

const SUPPORT_TAGS = {
  email: CONTACT_EMAIL,

  mail: (chunks: ReactNode) => (
    <a
      className="font-medium wrap-anywhere text-foreground underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      href={`mailto:${CONTACT_EMAIL}`}
    >
      {chunks}
    </a>
  ),
}

export const SupportPerks = (): JSX.Element | undefined => {
  const t = useTranslations()

  const { license } = useSuspenseQuery(currentLicenseQuery).data

  if (license?.status === LICENSE.STATUS.ACTIVE && PRICING.TIER_SUPPORT_PERKS[license.tier].some(Boolean)) {
    const tier = t(`components.custom.pricing.tiers.${license.tier}.name`)
    const values = { days: PRICING.TIER_SUPPORT.RESPONSE_BUSINESS_DAYS, minutes: PRICING.TIER_SUPPORT.CALL_MINUTES, tier }

    return (
      <Card className="lg:col-span-3">
        <CardHeader>
          <CardTitle>
            <h2>{t("pages.license.supportPerks.title")}</h2>
          </CardTitle>
          <CardDescription>{t("pages.license.supportPerks.description", { tier })}</CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="grid gap-3 md:grid-cols-[repeat(auto-fit,minmax(18rem,1fr))]">
            {PRICING.TIER_SUPPORT_PERKS[license.tier].map((perk) => {
              const subject = t(`pages.license.supportPerks.${perk}.subject`, { tier })

              return (
                <li className="flex flex-col items-start gap-3 rounded-md border border-border p-4" key={perk}>
                  <div className="flex flex-col gap-1">
                    <h3 className="text-body-sm font-medium text-foreground">{t(`pages.license.supportPerks.${perk}.title`)}</h3>
                    <p className="text-body-sm text-pretty text-muted-foreground">
                      {t.rich(`pages.license.supportPerks.${perk}.body`, { ...SUPPORT_TAGS, ...values, subject })}
                    </p>
                  </div>
                  <AnchorButton
                    className="mt-auto h-auto min-h-7 text-balance whitespace-normal"
                    href={mailtoUrl({ address: CONTACT_EMAIL, subject })}
                    size="sm"
                    variant="outline"
                  >
                    {t(`pages.license.supportPerks.${perk}.action`)}
                  </AnchorButton>
                </li>
              )
            })}
          </ul>
        </CardContent>
      </Card>
    )
  }
}
