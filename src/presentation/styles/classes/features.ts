import { FEATURE_SOURCE, type FeatureSource } from "~/src/data/feature-catalogue"

export const FEATURE_SOURCE_ICON_CLASSES = {
  [FEATURE_SOURCE.CLI]: "size-3.5 text-ring",
  [FEATURE_SOURCE.SITE]: "size-3.5 text-muted-foreground",
} as const satisfies Record<FeatureSource, string>
