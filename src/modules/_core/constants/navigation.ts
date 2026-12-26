export const NAVIGATION_PENDING_MIN_MS = 0
export const NAVIGATION_PENDING_MS = 400
export const NAVIGATION_PRELOAD_DELAY_MS = 100
export const NAVIGATION_PROGRESS_DELAY_MS = 100

export const PAGE_LEAVING = {
  leaveEvent: "beforeunload",
  returnEvent: "pageshow",
  stayEvents: ["pointerdown", "keydown"],
} as const

export const TABLE_OF_CONTENTS_TOP_DEPTH = 2
