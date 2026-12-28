import { ANALYTICS } from "~/src/modules/_core/constants/analytics"
import type { Analytics } from "~/src/modules/_core/types/analytics"

export const funnelRows = (values: Partial<Record<Analytics["funnelStep"], number>>): Analytics["funnelRow"][] =>
  ANALYTICS.FUNNEL_STEPS.map((step, index) => {
    const value = values[step]

    if (typeof value === "number") {
      const [previous = 0] = ANALYTICS.FUNNEL_STEPS.slice(index - 1, index).map((before) => values[before])

      return { count: { previous, value }, step }
    }

    return { step }
  })
