import type { JSX } from "react"

import { useFormatter, useTranslations } from "use-intl/react"

import { CURRENCY_FORMAT } from "~/src/modules/_core/constants/pricing"
import { OFFERED_COURSE_TIER } from "~/src/modules/license/license.constants"

import { useCourseAccessNames } from "~/src/hooks/use-course-access-names"

import { TIER_PRICES } from "~/src/data/license"

export const CourseLicensePrice = (): JSX.Element => {
  const t = useTranslations("pages.courses.license")
  const format = useFormatter()

  const { offer } = useCourseAccessNames()

  return (
    <p className="mt-4 text-label text-ring uppercase">
      {t("price", { offer, price: format.number(TIER_PRICES[OFFERED_COURSE_TIER], CURRENCY_FORMAT) })}
    </p>
  )
}
