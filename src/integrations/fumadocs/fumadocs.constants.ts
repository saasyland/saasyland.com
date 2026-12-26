import { BUILD_FILES_DIRECTORY } from "../../modules/_core/constants/static-files.ts"

export const ASSETS_DIRECTORY = `${BUILD_FILES_DIRECTORY}/`
export const BLOG_DIRECTORY = "content/blog"
export const BLOG_FILES = "*.mdx"
export const BLOG_INDEX = "blog-index"
export const CHANGELOG_DAYS_ELEMENT = { CLOSE: "</ChangelogDays>", OPEN: "<ChangelogDays>" } as const
export const CHANGELOG_DIRECTORY = "content/changelog"
export const CHANGELOG_ENTRIES_ELEMENT = /^<ChangelogEntries unreleased="(?<unreleased>[^"]+)" \/>$/mu
export const CHANGELOG_MODULE_IDS = /^virtual:changelog-pages(?:\/|$)/u
export const CHANGELOG_NAMESPACE = "pages.changelog"
export const CHANGELOG_NEIGHBOUR_PAGES = 1
export const CHANGELOG_PAGES_MODULE = "virtual:changelog-pages"
export const CHANGELOG_PAGE_FILES = "content/docs/project/changelog.*.mdx"
export const CHANGELOG_PAGE_NUMBER = /^[1-9]\d*$/u
export const CHANGELOG_PAGE_PATH = /\/content\/docs\/project\/changelog\.[\w-]+\.mdx$/u
export const CHANGELOG_SECTION_SEPARATOR = "\n\n"
export const CHANGELOG_TOC_DEPTH = { DAY: 3, MONTH: 2 } as const
export const CONTENT_DIRECTORY = "content"
export const CONTENT_FILES = "content/**/*.{json,mdx}"
export const CONTENT_INDEXES_MODULE = "virtual:content-indexes"
export const CONTENT_INDEX_BUILDER = "src/integrations/fumadocs/fumadocs.indexes.ts"
export const CONTENT_MODULE_IDS = /^virtual:(?:content-indexes|docs-search)(?:\/|$)/u
export const COVER_EXTENSION = ".webp"
export const DARK_TEXT = { color: "#e1e4e8" }
export const DOCS_DIRECTORY = "content/docs"
export const DOCS_FILES = "**/*.{json,mdx}"
export const DOCS_INDEX = "docs-index"
export const DOCS_MARKDOWN_EXTENSION = ".md"
export const DOCS_PAGES = "docs-pages"
export const DOCS_PAGES_PATH = "/content/docs/"
export const DOCS_SEARCH_MODULE = "virtual:docs-search"
export const ENTRY_KEY = /^(?:[1-9]\d*|[\da-f]{40})$/u
export const ENTRY_ORIGIN = { COMMIT: "commit", PULL_REQUEST: "pullRequest" } as const
export const FRONTMATTER_FIELD = "faq"
export const FRONTMATTER_SCOPE = "frontmatter"
export const ISO_MONTH_LENGTH = "YYYY-MM".length
export const LIGHT_TEXT = { color: "#24292e" }
export const MDX_FILE_LOCALE = /\.(?<locale>[\w-]+)\.mdx$/u
export const META_FILE_EXTENSION = ".json"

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

export const POST_IMAGE = /^\/images\/(?:[\w-]+\/)*[\w-]+\.[a-z]+$/u
export const READABLE_COMMENT = { color: "#78828c" }
export const READABLE_MEMBER = { color: "#c55300" }
export const RELATED_POSTS_COUNT = 3
export const RESOLVED_CHANGELOG_MODULE_IDS = /^\0virtual:changelog-pages(?:\/|$)/u
export const RESOLVED_CONTENT_MODULE_IDS = /^\0virtual:(?:content-indexes|docs-search)(?:\/|$)/u
export const RESOLVED_MODULE_PREFIX = "\0"
export const SEARCH_INDEX_EXTENSION = ".json"
export const SEARCH_INDEX_HASH_LENGTH = 8
export const SEARCH_INDEX_PREFIX = "search-index-"
export const SEARCH_INDEX_REQUEST = /^\/search-index-(?<locale>[\w-]+)\.json$/u
export const SEARCH_INDEX_ROUTE = "/@content-indexes/"
export const SEARCH_PAGE_RESULT = "page"
export const SEARCH_PASSAGES_PER_PAGE = 8
export const SEARCH_RESULT_LIMIT = 60
export const SLUG_SEPARATOR = "/"

const UTC = "UTC"

export const CHANGELOG_DATE_FORMAT = {
  DAY: { day: "numeric", month: "long", timeZone: UTC, weekday: "long", year: "numeric" },
  DAY_OF_MONTH: { day: "numeric", month: "long", timeZone: UTC, weekday: "long" },
  MONTH: { month: "long", timeZone: UTC, year: "numeric" },
} as const satisfies Record<string, Intl.DateTimeFormatOptions>

export const WORDS_PER_MINUTE = 220
