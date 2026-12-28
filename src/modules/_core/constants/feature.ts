const SOURCE = {
  CLI: "cli",
  SITE: "site",
} as const

const STATUS = {
  ARRIVING: "arriving",
  AVAILABLE: "available",
  PLANNED: "planned",
} as const

export const FEATURE = {
  GROUP: {
    ACCOUNTS: "accounts",
    ADMIN: "admin",
    COMPLIANCE: "compliance",
    CONTENT: "content",
    COURSES: "courses",
    EDITORS: "editors",
    GROWTH: "growth",
    LANGUAGES: "languages",
    LICENCES: "licences",
    PAYMENTS: "payments",
    QUALITY: "quality",
    SEO: "seo",
    WORKSPACE: "workspace",
  },
  GROUP_ANCHOR_PREFIX: "features-",
  SOURCE,
  SOURCES: [SOURCE.CLI, SOURCE.SITE],
  STATUS,
  STATUSES: [STATUS.AVAILABLE, STATUS.ARRIVING],
} as const
