export const CHANGELOG_DIRECTORY = "content/changelog"

export const ENTRY_KEY = /^(?:[1-9]\d*|[\da-f]{40})$/u

export const ENTRY_ORIGIN = { COMMIT: "commit", PULL_REQUEST: "pullRequest" } as const

const UTC = "UTC"

export const CHANGELOG_DATE_FORMAT = {
  DAY: { day: "numeric", month: "long", timeZone: UTC, weekday: "long", year: "numeric" },
  DAY_OF_MONTH: { day: "numeric", month: "long", timeZone: UTC, weekday: "long" },
  MONTH: { month: "long", timeZone: UTC, year: "numeric" },
} as const satisfies Record<string, Intl.DateTimeFormatOptions>

export const DOCS_MARKDOWN_EXTENSION = ".md"

export const POST_COMPONENTS = [
  "ActivationLimit",
  "Callout",
  "Card",
  "Cards",
  "HeadStartTable",
  "PostFaq",
  "RepositoryFact",
  "RepositoryTable",
  "ScaffoldCommand",
  "Step",
  "Steps",
  "TierPrice",
  "TierPriceInHours",
] as const
