export const PAGE_TRANSITIONS = {
  LEAVING: {
    leaveEvent: "beforeunload",
    returnEvent: "pageshow",
    stayEvents: ["pointerdown", "keydown"],
  },
  PENDING_MIN_MS: 0,
  PENDING_MS: 400,
  PRELOAD_DELAY_MS: 100,
  PROGRESS_DELAY_MS: 100,
} as const
