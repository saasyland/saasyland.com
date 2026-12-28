import { useTranslations } from "use-intl/react"

import { LICENSE } from "~/src/modules/license/license.constants"

import { useFormat } from "~/src/hooks/intl/use-format"

interface CourseAccessNames {
  readonly holders: string
  readonly offer: string
}

const COURSE_ACCESS_NAMES: readonly CourseAccessNames[] = [
  {
    holders: "components.custom.pricing.courseAccess.holders",
    offer: `components.custom.pricing.tiers.${LICENSE.OFFERED_COURSE_TIER}.name`,
  },
]

export const useCourseAccessNames = (): CourseAccessNames => {
  const t = useTranslations()
  const format = useFormat()

  return {
    holders: format.list(COURSE_ACCESS_NAMES.map(({ holders }) => t(holders))),
    offer: format.list(COURSE_ACCESS_NAMES.map(({ offer }) => t(offer))),
  }
}
