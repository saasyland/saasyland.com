import { COURSE_PLATFORMS } from "~/src/modules/_core/constants/course-platforms"
import { PRICING } from "~/src/modules/_core/constants/pricing"
import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"

export const TIER_FEATURE_VALUES = {
  coverageThreshold: REPOSITORY_FACTS.coverageThreshold,
  publishedCourses: REPOSITORY_FACTS.publishedCourses,
  ...COURSE_PLATFORMS,
  ...PRICING.TIER_SUPPORT_VALUES,
}
