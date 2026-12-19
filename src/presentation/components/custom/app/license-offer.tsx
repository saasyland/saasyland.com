import { type JSX, useId } from "react"

import { getRouteApi } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { CheckoutNotice } from "~/src/presentation/components/custom/app/checkout"
import { ComparedTiers } from "~/src/presentation/components/custom/app/compared-tiers"
import { CourseUnlocks } from "~/src/presentation/components/custom/app/course-unlocks"
import { LicenseTiers } from "~/src/presentation/components/custom/app/license-tiers"

export const LICENSE_OFFER_ID = "license-offer"

const route = getRouteApi("/app/license")

export const LicenseOffer = (): JSX.Element => {
  const t = useTranslations("pages.license.buy")
  const headingId = useId()
  const hasChosenTier = route.useSearch({ select: ({ tier = "" }) => tier.length > 0 })

  return (
    <section aria-labelledby={headingId} className="flex scroll-mt-6 flex-col gap-6" id={LICENSE_OFFER_ID}>
      <div className="flex flex-col gap-1.5">
        <h2 className="text-title text-balance text-foreground" id={headingId}>
          {t("title")}
        </h2>
        <p className="max-w-[64ch] text-body-sm text-pretty text-muted-foreground">{t("description")}</p>
      </div>
      {hasChosenTier && <ComparedTiers />}
      {!hasChosenTier && (
        <>
          <LicenseTiers />
          <CheckoutNotice />
        </>
      )}
      <CourseUnlocks />
    </section>
  )
}
