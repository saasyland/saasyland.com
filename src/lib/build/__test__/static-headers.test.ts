import { describe, expect, it } from "vite-plus/test"

import { DOCS_MARKDOWN_EXTENSION } from "~/src/integrations/fumadocs/fumadocs.constants"

import { CACHE_CONTROL, HTTPS_SECURITY_HEADERS, SECURITY_HEADERS } from "~/src/modules/_core/constants/api"
import { ROBOTS, SITEMAP_CONTENT_TYPE, SITE_ICONS, WEB_MANIFEST } from "~/src/modules/_core/constants/seo"
import { IMAGES_PATH_PREFIX, IMMUTABLE_FILE_PATH_PREFIXES } from "~/src/modules/_core/constants/static-files"
import { STATIC_HEADER_RULES } from "~/src/modules/_core/constants/static-headers"

import { staticHeadersFile } from "~/src/lib/build/static-headers"

import { ROUTES } from "~/src/routes"

const headersOf = (path: string): Readonly<Record<string, string>> | undefined =>
  STATIC_HEADER_RULES.find((rule) => rule.path === path)?.headers

describe("STATIC_HEADER_RULES", () => {
  it("gives static files served without the Worker exactly the Worker's HTTPS security headers", () => {
    expect(headersOf("/*")).toStrictEqual({ ...SECURITY_HEADERS, ...HTTPS_SECURITY_HEADERS })
  })

  it("keeps the files that never change for a year in the browser, each kind with the same rule", () => {
    expect(IMMUTABLE_FILE_PATH_PREFIXES.map((prefix) => headersOf(`${prefix}*`))).toStrictEqual(
      IMMUTABLE_FILE_PATH_PREFIXES.map(() => ({ "Cache-Control": CACHE_CONTROL.IMMUTABLE })),
    )
  })

  it("serves the static pages' sitemap with the content type and charset the Worker gives the sitemaps it writes", () => {
    expect(headersOf(ROUTES.SITEMAPS.PAGES)).toStrictEqual({ "Content-Type": SITEMAP_CONTENT_TYPE })
  })

  it("caches the site's icons and manifest for a day like its images, and serves the manifest as a web app manifest", () => {
    const images = headersOf(`${IMAGES_PATH_PREFIX}*`)
    const icons = [SITE_ICONS.FAVICON.PATH, SITE_ICONS.SVG.PATH, SITE_ICONS.APPLE_TOUCH.PATH]

    expect(images?.["Cache-Control"]).toContain("max-age=86400")
    expect(icons.map((path) => headersOf(path))).toStrictEqual(icons.map(() => images))
    expect(headersOf(WEB_MANIFEST.PATH)).toStrictEqual({ ...images, "Content-Type": WEB_MANIFEST.TYPE })
  })

  it.each([ROUTES.ROBOTS_TXT, ROUTES.LLMS_TXT, ROUTES.WELL_KNOWN.SECURITY_TXT])("serves %s as UTF-8 plain text", (path) => {
    expect(headersOf(path)).toStrictEqual({ "Content-Type": "text/plain; charset=utf-8" })
  })

  it("keeps the docs' Markdown files and the llms-full.txt files out of search results", () => {
    expect(headersOf(`/*${DOCS_MARKDOWN_EXTENSION}`)).toStrictEqual({
      "Content-Type": "text/markdown; charset=utf-8",
      "X-Robots-Tag": ROBOTS.NOINDEX,
    })
    expect([headersOf(ROUTES.LLMS_FULL_TXT), headersOf(`${ROUTES.DOCS.INDEX}/*${ROUTES.LLMS_FULL_TXT}`)]).toStrictEqual([
      { "Content-Type": "text/plain; charset=utf-8", "X-Robots-Tag": ROBOTS.NOINDEX },
      { "Content-Type": "text/plain; charset=utf-8", "X-Robots-Tag": ROBOTS.NOINDEX },
    ])
  })

  it("names each path once", () => {
    const paths = STATIC_HEADER_RULES.map(({ path }) => path)

    expect(new Set(paths).size).toBe(paths.length)
  })
})

describe("staticHeadersFile", () => {
  it("writes each rule as its path followed by its headers indented by two spaces, with a blank line between rules", () => {
    expect(
      staticHeadersFile([
        { headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" }, path: "/a/*" },
        { headers: { "Content-Type": "text/plain" }, path: "/b.txt" },
      ]),
    ).toBe("/a/*\n  Cache-Control: no-store\n  X-Robots-Tag: noindex\n\n/b.txt\n  Content-Type: text/plain\n")
  })
})
