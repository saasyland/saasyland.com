export const BLOG_TAG = {
  AI_AGENTS: "ai-agents",
  ARCHITECTURE: "architecture",
  AUTH: "auth",
  BOILERPLATE: "boilerplate",
  COMPARISON: "comparison",
  NEXTJS: "nextjs",
  PAYMENTS: "payments",
  RELEASE: "release",
  SAAS: "saas",
  SECURITY: "security",
  STACK: "stack",
  TANSTACK_START: "tanstack-start",
  TESTING: "testing",
  TOOLING: "tooling",
  TYPESCRIPT: "typescript",
} as const

export const BLOG_TAGS = [
  BLOG_TAG.AI_AGENTS,
  BLOG_TAG.ARCHITECTURE,
  BLOG_TAG.AUTH,
  BLOG_TAG.BOILERPLATE,
  BLOG_TAG.COMPARISON,
  BLOG_TAG.NEXTJS,
  BLOG_TAG.PAYMENTS,
  BLOG_TAG.RELEASE,
  BLOG_TAG.SAAS,
  BLOG_TAG.SECURITY,
  BLOG_TAG.STACK,
  BLOG_TAG.TANSTACK_START,
  BLOG_TAG.TESTING,
  BLOG_TAG.TOOLING,
  BLOG_TAG.TYPESCRIPT,
] as const

export type BlogTag = (typeof BLOG_TAGS)[number]

export const COMPARISON_GROUP = {
  KITS: "kits",
  STACK: "stack",
} as const

export type ComparisonGroup = (typeof COMPARISON_GROUP)[keyof typeof COMPARISON_GROUP]

export const BLOG_AUTHOR = {
  PIOTR_BOROWIECKI: "piotr-borowiecki",
} as const

export type BlogAuthor = (typeof BLOG_AUTHOR)[keyof typeof BLOG_AUTHOR]

export const AUTHOR_PROFILE = {
  GITHUB: "github",
  LINKEDIN: "linkedin",
} as const

export type AuthorProfile = (typeof AUTHOR_PROFILE)[keyof typeof AUTHOR_PROFILE]

export const BLOG_AUTHORS = {
  [BLOG_AUTHOR.PIOTR_BOROWIECKI]: {
    image: "/images/blog/authors/piotr-j-borowiecki.webp",
    name: "Piotr J. Borowiecki",
    profiles: [
      { network: AUTHOR_PROFILE.GITHUB, url: "https://github.com/pjborowiecki" },
      { network: AUTHOR_PROFILE.LINKEDIN, url: "https://www.linkedin.com/in/pjborowiecki/" },
    ],
  },
} as const satisfies Record<
  BlogAuthor,
  { readonly image: string; readonly name: string; readonly profiles: readonly { readonly network: AuthorProfile; readonly url: string }[] }
>

const AUTHOR_IMAGE_COPY_WIDTH = { MEDIUM: 224, SMALL: 144 } as const

export const AUTHOR_IMAGE_COPY_WIDTHS = [AUTHOR_IMAGE_COPY_WIDTH.SMALL, AUTHOR_IMAGE_COPY_WIDTH.MEDIUM] as const

export const AUTHOR_IMAGE_SIZE = 288

const BLOG_COVER_COPY_WIDTH = { LARGE: 960, MEDIUM: 640, SMALL: 480 } as const

export const BLOG_COVER = {
  COPY_WIDTHS: [BLOG_COVER_COPY_WIDTH.SMALL, BLOG_COVER_COPY_WIDTH.MEDIUM, BLOG_COVER_COPY_WIDTH.LARGE],
  HEIGHT: 660,
  QUALITY: 82,
  WIDTH: 1584,
} as const

export const FEATURED_BLOG_POSTS = [
  "best-tanstack-start-saas-starter-kits",
  "shipfast-alternative-for-engineers",
  "ai-coding-agent-guardrails",
] as const

export const BLOG_ARCHIVE = {
  FIRST_PAGE: 1,
  PAGE_SEGMENT: "page",
  PAGE_SIZE: 12,
  SECTION_ID: "all-posts",
} as const

export const BLOG_FINDER_TOPICS = 4

export const BLOG_HIGHLIGHTS = {
  LATEST: 3,
  UPDATED: 3,
} as const

export const BLOG_SORT = {
  NEWEST: "newest",
  READING_TIME: "reading-time",
  UPDATED: "updated",
} as const

export const BLOG_SORTS = [BLOG_SORT.NEWEST, BLOG_SORT.UPDATED, BLOG_SORT.READING_TIME] as const

export type BlogSort = (typeof BLOG_SORTS)[number]

export const POST_CODE_LANGUAGES = ["http", "js", "json", "jsonc", "markdown", "md", "sh", "sql", "text", "ts", "tsx", "yaml"] as const
