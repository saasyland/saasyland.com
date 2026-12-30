import { FEATURE } from "~/src/modules/_core/constants/feature"
import { TIME } from "~/src/modules/_core/constants/time"

const STATUS = {
  SENDING: "sending",
  SENT: "sent",
} as const

const TEXT = {
  BODY: "body",
  SUBJECT: "subject",
} as const

export const NEWSLETTER_ISSUE = {
  BATCHES_PER_STEP: 5,
  CONFLICT_TOAST_SECONDS: 20,
  CREATE_SCOPE_ID: "newsletter-issue",
  EMAIL_PURPOSE: {
    NEWSLETTER_ISSUE: "newsletter-issue",
  },
  LEASE_SECONDS: 60,
  LIMITS: { bodyMaxLength: 20_000, subjectMaxLength: 150 },
  MUTATION_KEYS: {
    CREATE: ["newsletter-issue", "createNewsletterIssue"],
    SEND: ["newsletter-issue", "sendNewsletterIssue"],
  },
  QUERY_KEYS: {
    ALL: ["newsletter-issue"],
    LIST: ["newsletter-issue", "getNewsletterIssues"],
  },
  RATE_LIMIT: { max: 30, window: TIME.SECONDS_PER_MINUTE },
  SENDING: FEATURE.STATUS.AVAILABLE,
  SORT_COLUMNS: ["createdAt", "sentAt", "sentCount", "status"],
  STATUS,
  STATUSES: [STATUS.SENDING, STATUS.SENT],
  TEXT,
  TEXTS: [TEXT.SUBJECT, TEXT.BODY],
} as const
