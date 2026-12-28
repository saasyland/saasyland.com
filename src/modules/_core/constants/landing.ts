import { COURSE_PLATFORMS } from "~/src/modules/_core/constants/course-platforms"

const PRODUCT_CASE_STATUS = {
  LATER: "later",
  WAITLIST: "waitlist",
} as const

export const LANDING = {
  AUTH_COST_PER_USER: 0,
  COMPARISON_DIMENSIONS: ["model", "coverage", "designer", "mau", "course", "license"],
  FIRST_REVENUE_MILESTONE: 100,
  LINE_STATIONS: [
    { id: "auth", loop: "cost-curve", offsetSeconds: 0 },
    { id: "tests", loop: "merge-gate", offsetSeconds: 2 },
    { id: "i18n", loop: "locale-format", offsetSeconds: 4 },
    { id: "edge", loop: "scaffold-cli", offsetSeconds: 6 },
  ],
  PRODUCT_CASES: [
    {
      id: "reactprojects",
      name: COURSE_PLATFORMS.reactprojects,
      status: PRODUCT_CASE_STATUS.WAITLIST,
      url: `https://${COURSE_PLATFORMS.reactprojects}`,
    },
    {
      id: "angularprojects",
      name: COURSE_PLATFORMS.angularprojects,
      status: PRODUCT_CASE_STATUS.WAITLIST,
      url: `https://${COURSE_PLATFORMS.angularprojects}`,
    },
    { id: "marte", name: "marte-bizuteria.pl", status: PRODUCT_CASE_STATUS.LATER },
  ],
  PRODUCT_CASE_STATUS,
} as const
