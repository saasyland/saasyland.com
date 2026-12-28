import type { ANALYTICS } from "~/src/modules/_core/constants/analytics"

export interface Analytics {
  funnelRow: {
    readonly count?: {
      readonly previous: number
      readonly value: number
    }
    readonly step: Analytics["funnelStep"]
  }
  funnelStep: (typeof ANALYTICS.FUNNEL_STEPS)[number]
}
