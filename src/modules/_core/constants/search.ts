export const SEARCH = {
  DEBOUNCE_MS: 200,
  HITS_LIMIT: 5,
  RECENT_COMMANDS: { LIMIT: 5, STORAGE_KEY: "admin-command-palette-recent" },
  STALE_MS: 30_000,
  TEXT_MAX_LENGTH: 100,
  TEXT_MIN_LENGTH: 2,
} as const
