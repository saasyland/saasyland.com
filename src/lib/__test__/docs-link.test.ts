import { expect, it } from "vite-plus/test"

import { docsPageLink } from "~/src/lib/docs-link"

import { ROUTES } from "~/src/routes"

it("links a docs page through the docs route's splat, so the route tree checks the link", () => {
  expect(docsPageLink(ROUTES.DOCS.PROJECT.ROADMAP)).toStrictEqual({ params: { _splat: "project/roadmap" }, to: "/docs/$" })
})
