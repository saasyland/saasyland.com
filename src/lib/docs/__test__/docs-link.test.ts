import { describe, expect, it } from "vite-plus/test"

import { docsPageLink, docsPathname } from "~/src/lib/docs/docs-link"

import { ROUTES } from "~/src/routes"

describe("the links to a docs page", () => {
  it("links a docs page through the docs route's splat, so the route tree checks the link", () => {
    expect(docsPageLink(ROUTES.DOCS.PROJECT.ROADMAP)).toStrictEqual({ params: { _splat: "project/roadmap" }, to: ROUTES.DOCS.PAGE })
  })

  it.each([
    [`${ROUTES.DOCS.PROJECT.CHANGELOG.PAGE.BASE}/2`, ROUTES.DOCS.PROJECT.CHANGELOG.INDEX],
    [`/pl-PL${ROUTES.DOCS.PROJECT.CHANGELOG.PAGE.BASE}/12`, `/pl-PL${ROUTES.DOCS.PROJECT.CHANGELOG.INDEX}`],
    [ROUTES.DOCS.PROJECT.CHANGELOG.INDEX, ROUTES.DOCS.PROJECT.CHANGELOG.INDEX],
    [ROUTES.DOCS.PROJECT.ROADMAP, ROUTES.DOCS.PROJECT.ROADMAP],
  ])("gives the docs the changelog's own address on each of its older pages, %s", (pathname, docs) => {
    expect(docsPathname(pathname)).toBe(docs)
  })
})
