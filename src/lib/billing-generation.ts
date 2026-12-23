import { NONE, type Stack } from "@saasyland/stack"

import { FEATURE_STATUS, type FeatureStatus } from "~/src/data/navigation.constants"

export const billingGeneration = ({
  generation,
  support,
}: {
  readonly generation: FeatureStatus
  readonly support: Stack["support"]
}): FeatureStatus => (support.choices.billing.some((option) => option !== NONE) ? generation : FEATURE_STATUS.ARRIVING)
