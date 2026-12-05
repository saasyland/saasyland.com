export const BLOG_POST_COLUMN_SIZES = {
  languages: 304,
  post: 400,
  published: 168,
  updated: 168,
} as const

export const POST_CODE_LANGUAGES = {
  "": "text",
  http: "http",
  js: "js",
  json: "json",
  jsonc: "jsonc",
  markdown: "markdown",
  md: "md",
  sh: "sh",
  sql: "sql",
  text: "text",
  ts: "ts",
  tsx: "tsx",
  yaml: "yaml",
} as const

export const PUBLISH_STATUS_POLL_MS = 30_000
