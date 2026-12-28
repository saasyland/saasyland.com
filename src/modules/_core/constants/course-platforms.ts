import { FEATURE } from "~/src/modules/_core/constants/feature"

export const COURSE_PLATFORMS = {
  angularprojects: "angularprojects.com",
  angularprojectsAccess: FEATURE.STATUS.ARRIVING,
  angularprojectsBuilds: 5,
  reactprojects: "reactprojects.com",
  reactprojectsAccess: FEATURE.STATUS.ARRIVING,
  reactprojectsBuilds: 5,
  teamSeatsAccess: FEATURE.STATUS.ARRIVING,
} as const
