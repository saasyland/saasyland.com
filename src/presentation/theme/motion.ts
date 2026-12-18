export const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)"

export const TRAVEL_SCROLL = { behavior: "smooth", block: "start" } as const satisfies ScrollIntoViewOptions

export const STEP_SCROLL = { behavior: "instant", block: "start" } as const satisfies ScrollIntoViewOptions
