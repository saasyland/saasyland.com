import { TIME } from "~/src/modules/_core/constants/time"

export const INVITATION = {
  EMAIL_PURPOSE: {
    INVITATION: "invitation",
  },
  LIFETIME_DAYS: 7,
  MUTATION_KEYS: {
    ACCEPT: ["invitation", "acceptInvitation"],
    CLAIM: ["invitation", "claimInvitation"],
    CREATE: ["invitation", "createInvitation"],
    RESEND: ["invitation", "resendInvitation"],
    REVOKE: ["invitation", "revokeInvitation"],
  },
  PLUGIN_ID: "invitation",
  QUERY_KEYS: {
    ALL: ["invitation"],
    DETAIL: ["invitation", "getInvitation"],
    LIST: ["invitation", "listInvitations"],
  },
  RATE_LIMIT: { max: 20, window: TIME.SECONDS_PER_HOUR },
  STATUS: {
    ACCEPTED: "accepted",
    EXPIRED: "expired",
    PENDING: "pending",
    REVOKED: "revoked",
  },
  TOKEN_LENGTH: 64,
} as const
