import type { FeatureBundle } from "motion/react"

export const loadMotionFeatures = async (): Promise<FeatureBundle> => {
  const features = await import("~/src/integrations/motion/motion.features")

  return features.domMax
}
