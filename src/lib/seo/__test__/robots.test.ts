import { readFileSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"

import { ROBOTS_TXT } from "~/src/modules/_core/constants/robots-txt"

import { isAllowedByRobots, parseRobotsRules } from "~/src/lib/seo/robots"

import { APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const ROUTE_ID = /^[ \t]+'(?<id>\/[^']*)': typeof /gmu
const PATHLESS_PREFIX = /^(?<prefix>(?:\/[^/_][^/]*)*\/_[^/]+)/u
const PATHLESS_SEGMENT_START = "/_"

const EXPECTED_ROBOTS_TXT = [
  "User-agent: Googlebot",
  "Disallow: /",
  "",
  "User-agent: *",
  "User-agent: Bingbot",
  "Disallow: /api/ # endpoints",
  "Allow: /api/public",
  "Disallow:",
].join("\r\n")

describe(parseRobotsRules, () => {
  it("keeps the rules of every group that names the wildcard agent and drops empty rules", () => {
    expect(parseRobotsRules(EXPECTED_ROBOTS_TXT)).toStrictEqual([
      { allow: false, path: "/api/" },
      { allow: true, path: "/api/public" },
    ])
  })

  it("ignores rules that come before any user agent and lines that are not directives", () => {
    expect(parseRobotsRules("Disallow: /\nSitemap: https://example.com/sitemap.xml\nuser-agent: *\nDISALLOW: /private")).toStrictEqual([
      { allow: false, path: "/private" },
    ])
  })

  it("starts a new group when a user agent follows rules", () => {
    expect(parseRobotsRules("User-agent: *\nDisallow: /a\nUser-agent: Googlebot\nDisallow: /b")).toStrictEqual([
      { allow: false, path: "/a" },
    ])
  })
})

describe(isAllowedByRobots, () => {
  const rules = parseRobotsRules(
    ["User-agent: *", "Disallow: /docs/", "Allow: /docs/public", "Disallow: /*.pdf$", "Allow: /fair", "Disallow: /fair"].join("\n"),
  )

  it.each([
    ["/", true],
    ["/docs", true],
    ["/docs/private", false],
    ["/docs/public/page", true],
    ["/files/guide.pdf", false],
    ["/files/guide.pdf.html", true],
    ["/fair", true],
  ])("answers %s with %s, the longest matching rule winning and Allow winning a tie", (pathname, allowed) => {
    expect(isAllowedByRobots({ pathname, rules })).toBe(allowed)
  })

  it.each([
    [["Disallow: /tie", "Allow: /tie"], "/tie", true],
    [["Allow: /docs/public", "Disallow: /docs/"], "/docs/public", true],
    [["Disallow: /docs/public", "Allow: /docs/"], "/docs/public", false],
  ])("lets the most specific rule win in whichever order %j lists it", (lines, pathname, allowed) => {
    const robotsTxt = ["User-agent: *", ...lines].join("\n")

    expect(isAllowedByRobots({ pathname, rules: parseRobotsRules(robotsTxt) })).toBe(allowed)
  })

  it("treats regular expression characters in a rule as literal text", () => {
    expect(isAllowedByRobots({ pathname: "/axb(c)", rules: parseRobotsRules("User-agent: *\nDisallow: /a.b(c)") })).toBe(true)
    expect(isAllowedByRobots({ pathname: "/a.b(c)", rules: parseRobotsRules("User-agent: *\nDisallow: /a.b(c)") })).toBe(false)
  })
})

describe("ROBOTS_TXT.PRODUCTION", () => {
  const rules = parseRobotsRules(ROBOTS_TXT.PRODUCTION)
  const pathlessPrefixes = [
    ...new Set(
      [...readFileSync("src/routeTree.gen.ts", "utf8").matchAll(ROUTE_ID)].flatMap(
        ({ groups }) => PATHLESS_PREFIX.exec(groups?.["id"] ?? "")?.groups?.["prefix"] ?? [],
      ),
    ),
  ]

  it("points crawlers to the sitemap", () => {
    expect(ROBOTS_TXT.PRODUCTION).toContain(`Sitemap: ${APP_URL}${ROUTES.SITEMAPS.INDEX}\n`)
  })

  it("keeps crawlers off every route ID of a pathless layout, which TanStack Start writes into each page's route manifest", () => {
    expect(pathlessPrefixes).not.toStrictEqual([])

    for (const prefix of pathlessPrefixes) {
      expect(isAllowedByRobots({ pathname: prefix, rules }), prefix).toBe(false)
      expect(isAllowedByRobots({ pathname: `${prefix}/blog`, rules }), prefix).toBe(false)
    }
  })

  it("lets crawlers read every address that is not such a route ID", () => {
    expect(rules.filter(({ allow }) => !allow).filter(({ path }) => !path.startsWith(PATHLESS_SEGMENT_START))).toStrictEqual([])
    expect(isAllowedByRobots({ pathname: "/_serverFn/example", rules })).toBe(true)
  })
})

const CLOUDFLARE_MANAGED_GROUP = "User-agent: *\nContent-Signal: search=yes,ai-train=no,use=reference\nAllow: /\n\n"

describe("the pages closed to crawlers", () => {
  it.each(["/", "/docs", "/de-DE/blog/rss.xml"])("keeps crawlers off %s on a preview or test deployment", (pathname) => {
    expect(isAllowedByRobots({ pathname, rules: parseRobotsRules(ROBOTS_TXT.NON_PRODUCTION) })).toBe(false)
  })

  it.each(["/", "/docs", "/de-DE/blog/rss.xml"])(
    "keeps crawlers off %s when Cloudflare's managed block allows every path in front of it",
    (pathname) => {
      expect(isAllowedByRobots({ pathname, rules: parseRobotsRules(`${CLOUDFLARE_MANAGED_GROUP}${ROBOTS_TXT.NON_PRODUCTION}`) })).toBe(
        false,
      )
    },
  )
})
