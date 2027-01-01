const AUTHOR = {
  PIOTR_BOROWIECKI: "piotr-borowiecki",
} as const

const AUTHOR_IMAGE_COPY_WIDTH = { MEDIUM: 224, SMALL: 144 } as const

const AUTHOR_PROFILE = {
  GITHUB: "github",
  LINKEDIN: "linkedin",
} as const

const BLOG_COVER_COPY_WIDTH = { LARGE: 960, MEDIUM: 640, SMALL: 480 } as const

const SORT = {
  NEWEST: "newest",
  READING_TIME: "reading-time",
  UPDATED: "updated",
} as const

const TAG = {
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

export const BLOG = {
  ARCHIVE: {
    FIRST_PAGE: 1,
    PAGE_SEGMENT: "page",
    PAGE_SIZE: 12,
    SECTION_ID: "all-posts",
  },
  AUTHOR,
  AUTHORS: {
    [AUTHOR.PIOTR_BOROWIECKI]: {
      image: "/images/blog/authors/piotr-j-borowiecki.webp",
      name: "Piotr J. Borowiecki",
      profiles: [
        { network: AUTHOR_PROFILE.GITHUB, url: "https://github.com/pjborowiecki" },
        { network: AUTHOR_PROFILE.LINKEDIN, url: "https://www.linkedin.com/in/pjborowiecki/" },
      ],
    },
  },
  AUTHOR_IMAGE: {
    COPY_WIDTHS: [AUTHOR_IMAGE_COPY_WIDTH.SMALL, AUTHOR_IMAGE_COPY_WIDTH.MEDIUM],
    SIZE: 288,
  },
  AUTHOR_PROFILE,
  COMPARISON_FAQ_POSTS: {
    auth: "better-auth-vs-clerk-vs-authjs",
    betterTStack: "better-t-stack-vs-saas-starter-kit",
    boilerplates: "best-saas-boilerplates-and-starter-kits",
    framework: "tanstack-start-vs-nextjs-for-saas",
    hosting: "vercel-vs-cloudflare",
    kits: "best-tanstack-start-saas-starter-kits",
    makerkit: "makerkit-alternative-for-engineers",
    openSaas: "saasy-land-vs-open-saas",
    payments: "polar-vs-stripe-vs-lemon-squeezy",
    shipfast: "shipfast-alternative-for-engineers",
    supastarter: "supastarter-alternative",
  },
  COMPARISON_GROUP: {
    KITS: "kits",
    STACK: "stack",
  },
  COVER: {
    COPY_WIDTHS: [BLOG_COVER_COPY_WIDTH.SMALL, BLOG_COVER_COPY_WIDTH.MEDIUM, BLOG_COVER_COPY_WIDTH.LARGE],
    HEIGHT: 660,
    QUALITY: 82,
    WIDTH: 1584,
  },
  DEFAULT_AUTHOR: AUTHOR.PIOTR_BOROWIECKI,
  FEATURED_POSTS: ["best-tanstack-start-saas-starter-kits", "shipfast-alternative-for-engineers", "ai-coding-agent-guardrails"],
  FINDER_TOPICS: 4,
  HIGHLIGHTS: {
    LATEST: 3,
    UPDATED: 3,
  },
  MUTATION_KEYS: {
    PUBLISH_POST: ["post-editor", "publishPost"],
    SAVE_DRAFT: ["post-editor", "savePostDraft"],
  },
  POST_CODE_LANGUAGES: ["http", "js", "json", "jsonc", "markdown", "md", "sh", "sql", "text", "ts", "tsx", "yaml"],
  POST_TEXTS: ["title", "description", "excerpt", "metaTitle", "metaDescription", "imageAlt"],
  QUERY_KEYS: {
    COMPARED: ["blog", "compared"],
    NOTES: ["blog", "notes"],
    POSTS: ["blog", "getBlogPosts"],
    POST_EDITOR: ["post-editor", "getPostEditor"],
    PUBLISH_STATUS: ["post-editor", "getPublishStatus"],
  },
  SORT,
  SORTS: [SORT.NEWEST, SORT.UPDATED, SORT.READING_TIME],
  TAG,
  TAGS: [
    TAG.AI_AGENTS,
    TAG.ARCHITECTURE,
    TAG.AUTH,
    TAG.BOILERPLATE,
    TAG.COMPARISON,
    TAG.NEXTJS,
    TAG.PAYMENTS,
    TAG.RELEASE,
    TAG.SAAS,
    TAG.SECURITY,
    TAG.STACK,
    TAG.TANSTACK_START,
    TAG.TESTING,
    TAG.TOOLING,
    TAG.TYPESCRIPT,
  ],
} as const
