const EASE = { X1: 0.16, X2: 0.3, Y1: 1, Y2: 1 } as const

export const MOTION = {
  DRAW: { damping: 25, delay: 0.1, stiffness: 300, type: "spring" },
  EASE,
  EXP: { duration: 0.4, ease: [EASE.X1, EASE.Y1, EASE.X2, EASE.Y2] },
  EXP_FAST: { duration: 0.2, ease: [EASE.X1, EASE.Y1, EASE.X2, EASE.Y2] },
  PRESS: { damping: 30, mass: 0.6, stiffness: 420, type: "spring" },
  SWAP: { damping: 18, stiffness: 260, type: "spring" },
} as const
