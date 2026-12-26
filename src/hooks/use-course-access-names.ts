import { useFormatter, useTranslations } from "use-intl/react"

import { OFFERED_COURSE_TIER } from "~/src/modules/license/license.constants"

interface CourseAccessNames {
  readonly holders: string
  readonly offer: string
}

const COURSE_ACCESS_NAMES: readonly CourseAccessNames[] = [
  { holders: "components.custom.pricing.courseAccess.holders", offer: `components.custom.pricing.tiers.${OFFERED_COURSE_TIER}.name` },
]

export const useCourseAccessNames = (): CourseAccessNames => {
  const t = useTranslations()
  const format = useFormatter()

  return {
    holders: format.list(COURSE_ACCESS_NAMES.map(({ holders }) => t(holders))),
    offer: format.list(COURSE_ACCESS_NAMES.map(({ offer }) => t(offer))),
  }
}
