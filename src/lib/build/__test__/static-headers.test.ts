import { describe, expect, it } from "vite-plus/test"

import { FUMADOCS } from "~/src/integrations/fumadocs/fumadocs.constants"

import { HTTP } from "~/src/modules/_core/constants/http"
import { SECURITY } from "~/src/modules/_core/constants/security"
import { SEO } from "~/src/modules/_core/constants/seo"
import { SITE_ICONS } from "~/src/modules/_core/constants/site-icons"
import { STATIC_FILES } from "~/src/modules/_core/constants/static-files"
import { STATIC_HEADERS } from "~/src/modules/_core/constants/static-headers"
import { WEB_MANIFEST } from "~/src/modules/_core/constants/web-manifest"

import { staticHeadersFile } from "~/src/lib/build/static-headers"

import { ROUTES } from "~/src/routes"

const headersOf = (path: string): Readonly<Record<string, string>> | undefined => STATIC_HEADERS.find((rule) => rule.path === path)?.headers

describe("the headers of static files", () => {
  it("gives static files served without the Worker exactly the Worker's HTTPS security headers", () => {
    expect(headersOf("/*")).toStrictEqual({ ...SECURITY.HEADERS, ...SECURITY.HTTPS_HEADERS })
  })

  it("keeps the files that never change for a year in the browser, each kind with the same rule", () => {
    expect(STATIC_FILES.IMMUTABLE_PATH_PREFIXES.map((prefix) => headersOf(`${prefix}*`))).toStrictEqual(
      STATIC_FILES.IMMUTABLE_PATH_PREFIXES.map(() => ({ "Cache-Control": HTTP.CACHE_CONTROL.IMMUTABLE })),
    )
  })

  it("serves the static pages' sitemap with the content type and charset the Worker gives the sitemaps it writes", () => {
    expect(headersOf(ROUTES.SITEMAPS.PAGES)).toStrictEqual({ "Content-Type": SEO.SITEMAP_CONTENT_TYPE })
  })

  it("caches the site's icons and manifest for a day like its images, and serves the manifest as a web app manifest", () => {
    const images = headersOf(`${STATIC_FILES.PATH_PREFIX.IMAGES}*`)
    const icons = [SITE_ICONS.FAVICON.PATH, SITE_ICONS.SVG.PATH, SITE_ICONS.APPLE_TOUCH.PATH]

    expect(images?.["Cache-Control"]).toContain("max-age=86400")
    expect(icons.map((path) => headersOf(path))).toStrictEqual(icons.map(() => images))
    expect(headersOf(WEB_MANIFEST.PATH)).toStrictEqual({ ...images, "Content-Type": WEB_MANIFEST.TYPE })
  })

  it.each([ROUTES.ROBOTS_TXT, ROUTES.LLMS_TXT, ROUTES.WELL_KNOWN.SECURITY_TXT])("serves %s as UTF-8 plain text", (path) => {
    expect(headersOf(path)).toStrictEqual({ "Content-Type": "text/plain; charset=utf-8" })
  })

  it("keeps the docs' Markdown files and the llms-full.txt files out of search results", () => {
    expect(headersOf(`/*${FUMADOCS.DOCS.MARKDOWN_EXTENSION}`)).toStrictEqual({
      "Content-Type": "text/markdown; charset=utf-8",
      "X-Robots-Tag": SEO.ROBOTS.NOINDEX,
    })
    expect([headersOf(ROUTES.LLMS_FULL_TXT), headersOf(`${ROUTES.DOCS.INDEX}/*${ROUTES.LLMS_FULL_TXT}`)]).toStrictEqual([
      { "Content-Type": "text/plain; charset=utf-8", "X-Robots-Tag": SEO.ROBOTS.NOINDEX },
      { "Content-Type": "text/plain; charset=utf-8", "X-Robots-Tag": SEO.ROBOTS.NOINDEX },
    ])
  })

  it("names each path once", () => {
    const paths = STATIC_HEADERS.map(({ path }) => path)

    expect(new Set(paths).size).toBe(paths.length)
  })
})

describe(staticHeadersFile, () => {
  it("writes each rule as its path followed by its headers indented by two spaces, with a blank line between rules", () => {
    expect(
      staticHeadersFile([
        { headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" }, path: "/a/*" },
        { headers: { "Content-Type": "text/plain" }, path: "/b.txt" },
      ]),
    ).toBe("/a/*\n  Cache-Control: no-store\n  X-Robots-Tag: noindex\n\n/b.txt\n  Content-Type: text/plain\n")
  })
})
