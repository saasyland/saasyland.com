export const ACCOUNT = {
  EMAIL_PURPOSE: {
    CHANGE_EMAIL_CONFIRMATION: "change-email-confirmation",
    EXISTING_ACCOUNT: "existing-account",
    PASSWORD_CHANGED: "password-changed",
  },
  MUTATION_KEYS: {
    CHANGE_EMAIL: ["account", "changeEmail"],
    CHANGE_NAME: ["account", "changeName"],
    CHANGE_PASSWORD: ["account", "changePassword"],
    SET_PASSWORD: ["account", "setPassword"],
    SIGN_OUT: ["account", "signOutUser"],
    SIGN_UP_WITH_PASSWORD: ["account", "signUpWithPassword"],
    UNLINK: ["account", "unlinkAccount"],
  },
  QUERY_KEYS: {
    ALL: ["account"],
    LIST: ["account", "listAccounts"],
  },
  SIGN_UP_INTRO: {
    ORDER_SUMMARY: "orderSummary",
  },
} as const
