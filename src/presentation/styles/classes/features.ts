import { FEATURE } from "~/src/modules/_core/constants/feature"
import type { Feature } from "~/src/modules/_core/types/feature"

export const FEATURE_SOURCE_ICON_CLASSES = {
  [FEATURE.SOURCE.CLI]: "size-3.5 text-ring",
  [FEATURE.SOURCE.SITE]: "size-3.5 text-muted-foreground",
} as const satisfies Record<Feature["source"], string>
