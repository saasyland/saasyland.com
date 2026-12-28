import { HEAD_START } from "~/src/modules/_core/constants/head-start"

import { totalOf } from "~/src/lib/collections/total"

export const headStartHours = (): Record<"headStartHighHours" | "headStartHours" | "headStartLowHours", number> => {
  const headStartHighHours = totalOf({ rows: HEAD_START.ROWS, value: ({ high }) => high })
  const headStartLowHours = totalOf({ rows: HEAD_START.ROWS, value: ({ low }) => low })
  const roundedHours = Math.floor(headStartLowHours / HEAD_START.ROUNDING_HOURS) * HEAD_START.ROUNDING_HOURS

  return { headStartHighHours, headStartHours: Math.min(HEAD_START.CLAIM_MAX_HOURS, roundedHours), headStartLowHours }
}
