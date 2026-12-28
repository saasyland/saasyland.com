const TAB = {
  ACCOUNT: "account",
  BUSINESS: "business",
  CONNECTED_ACCOUNTS: "connected-accounts",
  PREFERENCES: "preferences",
  PROFILE: "profile",
  SECURITY: "security",
  SESSIONS: "sessions",
} as const

export const SETTINGS = {
  TAB,
  TABS: [TAB.PROFILE, TAB.PREFERENCES, TAB.SECURITY, TAB.SESSIONS, TAB.CONNECTED_ACCOUNTS, TAB.BUSINESS, TAB.ACCOUNT],
} as const
