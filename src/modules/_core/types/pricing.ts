import type { Feature } from "~/src/modules/_core/types/feature"

export interface Pricing {
  tierFeature: { readonly id: string; readonly status: Feature["status"] }
}
