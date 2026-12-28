import type { FEATURE } from "~/src/modules/_core/constants/feature"

export interface Feature {
  group: (typeof FEATURE.GROUP)[keyof typeof FEATURE.GROUP]
  source: (typeof FEATURE.SOURCE)[keyof typeof FEATURE.SOURCE]
  status: (typeof FEATURE.STATUSES)[number]
}
