import { FUNNEL_STEPS } from "~/src/data/admin-analytics"

export type FunnelStep = (typeof FUNNEL_STEPS)[number]

export interface FunnelRow {
  readonly previous: number | undefined
  readonly step: FunnelStep
  readonly value: number | undefined
}

const LAST_INDEX = -1

export const funnelRows = (values: Partial<Record<FunnelStep, number>>): FunnelRow[] =>
  FUNNEL_STEPS.map((step, index) => ({
    previous: FUNNEL_STEPS.slice(0, index)
      .map((earlier) => values[earlier])
      .at(LAST_INDEX),
    step,
    value: values[step],
  }))
