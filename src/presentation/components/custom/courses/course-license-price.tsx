import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { PRICING } from "~/src/modules/_core/constants/pricing"
import { LICENSE } from "~/src/modules/license/license.constants"

import { useCourseAccessNames } from "~/src/hooks/courses/use-course-access-names"
import { useFormat } from "~/src/hooks/intl/use-format"

export const CourseLicensePrice = (): JSX.Element => {
  const t = useTranslations("pages.courses.license")
  const format = useFormat()

  const { offer } = useCourseAccessNames()

  return (
    <p className="mt-4 text-label text-ring uppercase">
      {t("price", {
        offer,
        price: format.currency({ amount: PRICING.TIER_PRICES[LICENSE.OFFERED_COURSE_TIER], format: I18N.FORMATS.number.price }),
      })}
    </p>
  )
}
