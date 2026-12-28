export const INDEXNOW = {
  COMMAND: { RECORD: "record", SUBMIT: "submit" },
  ENDPOINT: "https://api.indexnow.org/indexnow",
  KEY: "dc835c19f7101bc44f15ffd560d26ec3",
  KEY_FILE: "indexnow-key.txt",
  MAX_URLS: 10_000,
  SITEMAP_ENTRY: /<(?:sitemap|url)>\s*<loc>(?<location>[^<]+)<\/loc>(?:\s*<lastmod>(?<modified>[^<]+)<\/lastmod>)?/gu,
} as const
