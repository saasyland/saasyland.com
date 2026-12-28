import type { JSX } from "react"

import { AnimatePresence } from "motion/react"
import * as m from "motion/react-m"

import { MOTION } from "~/src/integrations/motion/motion.constants"

import { useHighlight } from "~/src/hooks/site/use-highlight"

const HIDDEN = { opacity: 0 }
const SHOWN = { opacity: 1 }

export const HighlightGlow = ({ itemId }: { readonly itemId: string }): JSX.Element => {
  const { lit, name } = useHighlight()

  return (
    <AnimatePresence>
      {lit === itemId && (
        <m.div
          animate={SHOWN}
          aria-hidden
          className="pointer-events-none absolute inset-0 z-10 rounded-[inherit] bg-muted/45"
          exit={HIDDEN}
          initial={HIDDEN}
          key={name}
          layoutCrossfade={false}
          layoutId={name}
          transition={MOTION.PRESS}
        />
      )}
    </AnimatePresence>
  )
}
