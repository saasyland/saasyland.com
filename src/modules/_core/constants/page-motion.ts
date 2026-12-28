export const PAGE_MOTION = {
  REDUCED_QUERY: "(prefers-reduced-motion: reduce)",
  STEP_SCROLL: { behavior: "instant", block: "start" },
  TRAVEL_SCROLL: { behavior: "smooth", block: "start" },
} as const
