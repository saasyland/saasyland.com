import { type JSX, useId } from "react"

import { useTranslations } from "use-intl/react"

import { CourseUnlocks } from "~/src/presentation/components/custom/app/license/course-unlocks"
import { OfferedTiers } from "~/src/presentation/components/custom/app/license/offered-tiers"

export const LICENSE_OFFER_ID = "license-offer"

export const LicenseOffer = (): JSX.Element => {
  const t = useTranslations("pages.license.buy")
  const headingId = useId()

  return (
    <section aria-labelledby={headingId} className="flex scroll-mt-6 flex-col gap-6" id={LICENSE_OFFER_ID}>
      <div className="flex flex-col gap-1.5">
        <h2 className="text-title text-balance text-foreground" id={headingId}>
          {t("title")}
        </h2>
        <p className="max-w-[64ch] text-body-sm text-pretty text-muted-foreground">{t("description")}</p>
      </div>
      <OfferedTiers />
      <CourseUnlocks />
    </section>
  )
}
