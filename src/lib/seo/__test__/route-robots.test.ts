import { describe, expect, it } from "vite-plus/test"

import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { SEO } from "~/src/modules/_core/constants/seo"

import { documentRobots } from "~/src/lib/seo/seo"
import { createTestRouter } from "~/src/lib/testing/render/render"

import { ROUTES, isRequestRenderedRoute } from "~/src/routes"
import { routeTree } from "~/src/routeTree.gen"

const PUBLIC_REQUEST_RENDERED_ROUTES = [ROUTES.API.INDEX, ROUTES.COURSES.INDEX]

const ROUTE_PATHS = Object.keys(createTestRouter({ path: ROUTES.HOME, routeTree }).routesByPath)

const isIndexable = (path: string): boolean =>
  documentRobots({ mode: ENVIRONMENT.NAME.PRODUCTION, pathnames: [path] }) === SEO.ROBOTS.FULL_PREVIEWS

const isPublicRequestRendered = (path: string): boolean =>
  PUBLIC_REQUEST_RENDERED_ROUTES.some((route) => path === route || path.startsWith(`${route}/`))

describe("which pages search engines may index", () => {
  it("keeps every page the Worker renders per request out of search results, except the API and the course pages", () => {
    const rendered = ROUTE_PATHS.filter((path) => isRequestRenderedRoute(path)).filter((path) => !isPublicRequestRendered(path))

    expect(rendered).toContain(ROUTES.AUTH.SIGN_IN)
    expect(rendered.filter((path) => isIndexable(path))).toStrictEqual([])
  })

  it("lets every prerendered page and every course page be indexed", () => {
    const prerendered = ROUTE_PATHS.filter((path) => !isRequestRenderedRoute(path))
    const coursePages = ROUTE_PATHS.filter((path) => path.startsWith(ROUTES.COURSES.INDEX))

    expect(prerendered).toContain(ROUTES.DOCS.INDEX)
    expect(coursePages).toContain(ROUTES.COURSES.INDEX)
    expect([...prerendered, ...coursePages].filter((path) => !isIndexable(path))).toStrictEqual([])
  })
})
