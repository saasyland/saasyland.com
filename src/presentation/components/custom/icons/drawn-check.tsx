import type { JSX } from "react"

import * as m from "motion/react-m"

import { MOTION } from "~/src/integrations/motion/motion.constants"

const PATH_UNDRAWN = { pathLength: 0 }
const PATH_DRAWN = { pathLength: 1 }

const STROKE = 2.25

export const DrawnCheck = (): JSX.Element => (
  <svg
    aria-hidden
    className="size-3.5"
    fill="none"
    stroke="currentColor"
    strokeLinecap="round"
    strokeLinejoin="round"
    strokeWidth={STROKE}
    viewBox="0 0 24 24"
  >
    <m.path animate={PATH_DRAWN} d="M4 12l5 5L20 6" initial={PATH_UNDRAWN} transition={MOTION.DRAW} />
  </svg>
)
