import { useEffect } from "react"

import { type MotionValue, animate, useMotionValue, useTransform } from "motion/react"

import { EXP } from "~/src/integrations/motion/motion.constants"

export const useAnimatedCount = (value: number): MotionValue<string> => {
  const count = useMotionValue(value)
  const rounded = useTransform(count, (current) => String(Math.round(current)))

  useEffect(() => {
    const controls = animate(count, value, EXP)

    return () => {
      controls.stop()
    }
  }, [count, value])

  return rounded
}
