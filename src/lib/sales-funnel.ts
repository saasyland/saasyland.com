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

const LAST_INDEX = -1

export const funnelRows = (values: Partial<Record<FunnelStep, number>>): FunnelRow[] =>
  FUNNEL_STEPS.map((step, index) => {
    const value = values[step]

    if (typeof value === "number") {
      const previous = FUNNEL_STEPS.slice(0, index)
        .map((earlier) => values[earlier])
        .at(LAST_INDEX)

      return { count: { previous: previous ?? 0, value }, step }
    }

    return { step }
  })
