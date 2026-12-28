import type { Feature } from "~/src/modules/_core/types/feature"

export interface FeatureCatalogue {
  group: {
    readonly features: readonly {
      readonly docs: string
      readonly highlight?: true
      readonly id: string
      readonly sources: readonly Feature["source"][]
      readonly status?: Feature["status"]
    }[]
    readonly id: Feature["group"]
  }
}
