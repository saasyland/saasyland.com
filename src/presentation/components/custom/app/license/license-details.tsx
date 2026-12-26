import type { JSX, ReactNode } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { LICENSE_STATUS } from "~/src/modules/license/license.constants"
import { higherTiers } from "~/src/modules/license/license.upgrades"
import { licenseSetupQuery } from "~/src/modules/license/use-cases/get-current-license"

import { LinkButton } from "~/src/presentation/components/shadcn/button/link-button"
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"

import { ActivationLimit } from "~/src/presentation/components/custom/pricing/activation-limit"

import { INLINE_LINK_CLASS } from "~/src/presentation/styles/classes/links"

import { CONTACT_EMAIL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const CHANGE_TIER_TAGS = {
  email: CONTACT_EMAIL,

  mail: (chunks: ReactNode) => (
    <a className={INLINE_LINK_CLASS} href={`mailto:${CONTACT_EMAIL}`}>
      {chunks}
    </a>
  ),
}

export const LicenseDetails = (): JSX.Element | undefined => {
  const t = useTranslations()

  const { license } = useSuspenseQuery(licenseSetupQuery).data

  if (license) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>{t("pages.license.details.title")}</h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-body-sm">
            <dt className="text-muted-foreground">{t("pages.license.details.tier")}</dt>
            <dd className="text-right font-medium text-foreground">{t(`components.custom.pricing.tiers.${license.tier}.name`)}</dd>
            <dt className="text-muted-foreground">{t("pages.license.details.limit")}</dt>
            <dd className="text-right text-foreground">
              <ActivationLimit tier={license.tier} />
            </dd>
          </dl>
        </CardContent>
        <CardFooter className="flex-col items-start gap-3">
          <LinkButton size="sm" to={ROUTES.APP.BILLING} variant="outline">
            {t("pages.license.manage")}
          </LinkButton>
          {license.status === LICENSE_STATUS.ACTIVE && (
            <div className="flex flex-col gap-1.5 text-spec text-muted-foreground">
              {higherTiers(license.tier).map((higher) => (
                <Link className={INLINE_LINK_CLASS} key={higher} search={{ tier: higher }} to={ROUTES.APP.LICENSE}>
                  {t("pages.license.upgrade.link", { tier: t(`components.custom.pricing.tiers.${higher}.name`) })}
                </Link>
              ))}
              <p className="text-pretty">{t.rich("pages.license.changeTier", CHANGE_TIER_TAGS)}</p>
            </div>
          )}
        </CardFooter>
      </Card>
    )
  }
}
