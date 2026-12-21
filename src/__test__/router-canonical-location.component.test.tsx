import { Outlet, RouterProvider, createMemoryHistory, createRootRoute, createRoute, createRouter } from "@tanstack/react-router"
import { createRequestHandler, defaultRenderHandler } from "@tanstack/react-router/ssr/server"
import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"

const NOT_FOUND = "Not found"
const COURSE_PAGE = "Course"
const POST_PAGE = "Post"
const COURSE = "/courses/$course"
const POST = "/blog/$slug"
const ROOT_SEGMENT = "/$course"

const createSiteRouter = ({ isServer, path }: { readonly isServer: boolean; readonly path: string }) => {
  const rootRoute = createRootRoute({ component: () => <Outlet />, notFoundComponent: () => <p>{NOT_FOUND}</p> })
  const courseRoute = createRoute({
    component: () => <p>{COURSE_PAGE}</p>,
    getParentRoute: () => rootRoute,
    path: "/courses/$course",
  })
  const postRoute = createRoute({
    component: () => <p>{POST_PAGE}</p>,
    getParentRoute: () => rootRoute,
    path: "/blog/$",
  })

  return createRouter({
    history: createMemoryHistory({ initialEntries: [path] }),
    isServer,
    routeTree: rootRoute.addChildren([courseRoute, postRoute]),
  })
}

const PAGES = [
  { path: COURSE, status: HTTP_STATUS.OK, text: COURSE_PAGE },
  { path: POST, status: HTTP_STATUS.OK, text: POST_PAGE },
  { path: ROOT_SEGMENT, status: HTTP_STATUS.NOT_FOUND, text: NOT_FOUND },
] as const

describe("a path with a literal $ segment, which is a character and no route param", () => {
  it.each(PAGES)("is served at $path without a redirect", async ({ path, status }) => {
    const handle = createRequestHandler({
      createRouter: () => createSiteRouter({ isServer: true, path }),
      request: new Request(`http://localhost${path}`),
    })

    const response = await handle(defaultRenderHandler)

    expect(response.status).toBe(status)
    expect(response.headers.get("Location")).toBeNull()
  })

  it.each(PAGES)("keeps $path as the address when the router mounts in the browser", async ({ path, text }) => {
    const router = createSiteRouter({ isServer: false, path })

    render(<RouterProvider router={router} />)

    await expect(screen.findByText(text)).resolves.toBeInTheDocument()
    expect(router.history.location.pathname).toBe(path)
    expect(router.state.location.pathname).toBe(path)
  })
})
