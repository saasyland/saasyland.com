import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"

import { TIER_SUPPORT_VALUES } from "~/src/data/license"
import { COURSE_PLATFORM_VALUES } from "~/src/data/marketing"

export const TIER_FEATURE_VALUES = {
  coverageThreshold: REPOSITORY_FACTS.coverageThreshold,
  publishedCourses: REPOSITORY_FACTS.publishedCourses,
  ...COURSE_PLATFORM_VALUES,
  ...TIER_SUPPORT_VALUES,
}
