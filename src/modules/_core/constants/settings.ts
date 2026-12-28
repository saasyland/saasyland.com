const TAB = {
  ACCOUNT: "account",
  BUSINESS: "business",
  CONNECTED_ACCOUNTS: "connected-accounts",
  PREFERENCES: "preferences",
  PROFILE: "profile",
  SECURITY: "security",
  SESSIONS: "sessions",
} as const

const PERSONAL_TABS = [
  { tab: TAB.PROFILE },
  { tab: TAB.PREFERENCES },
  { tab: TAB.SECURITY },
  { tab: TAB.SESSIONS },
  { tab: TAB.CONNECTED_ACCOUNTS },
] as const

export const SETTINGS = {
  TAB,
  TABS: {
    ADMIN: [...PERSONAL_TABS, { permission: { settings: ["manage"] }, tab: TAB.BUSINESS }, { tab: TAB.ACCOUNT }],
    APP: [...PERSONAL_TABS, { tab: TAB.ACCOUNT }],
  },
} as const
