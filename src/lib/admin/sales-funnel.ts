import { FUNNEL_STEPS } from "~/src/data/admin-analytics"

export type FunnelStep = (typeof FUNNEL_STEPS)[number]

interface FunnelCount {
  readonly previous: number
  readonly value: number
}

export interface FunnelRow {
  readonly count?: FunnelCount
  readonly step: FunnelStep
}

export const funnelRows = (values: Partial<Record<FunnelStep, number>>): FunnelRow[] =>
  FUNNEL_STEPS.map((step, index) => {
    const value = values[step]

    if (typeof value === "number") {
      const [previous = 0] = FUNNEL_STEPS.slice(index - 1, index).map((before) => values[before])

      return { count: { previous, value }, step }
    }

    return { step }
  })
