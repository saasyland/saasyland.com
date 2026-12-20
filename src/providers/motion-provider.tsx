import type { JSX, PropsWithChildren } from "react"

import { LazyMotion, MotionConfig } from "motion/react"

import { loadMotionFeatures } from "~/src/integrations/motion/motion.loaders"

export const MotionProvider = ({ children }: PropsWithChildren): JSX.Element => (
  <LazyMotion features={loadMotionFeatures} strict>
    <MotionConfig reducedMotion="user">{children}</MotionConfig>
  </LazyMotion>
)
