import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  lazyRouteComponent,
} from "@tanstack/react-router"
import { act, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { NAVIGATION_PENDING_MS } from "~/src/modules/_core/constants/navigation"

const HEADER = "Header"
const LAYOUT_SKELETON = "Layout skeleton"
const HOME_PAGE = "Home"
const COURSES_PAGE = "Courses page"
const COURSES_SKELETON = "Courses skeleton"
const COURSES_PATH = "/courses"
const FAILED_REQUEST_MS = 10

const COURSES_CHUNK = {
  Courses: () => <p>{COURSES_PAGE}</p>,
  CoursesPending: () => <p>{COURSES_SKELETON}</p>,
}

type ImportChunk = () => Promise<typeof COURSES_CHUNK>

const openCoursesFromHome = async ({
  importPage,
  importSkeleton,
}: {
  readonly importPage: ImportChunk
  readonly importSkeleton: ImportChunk
}): Promise<void> => {
  const rootRoute = createRootRoute()
  const layoutRoute = createRoute({
    component: () => (
      <>
        <header>{HEADER}</header>
        <Outlet />
      </>
    ),

    getParentRoute: () => rootRoute,
    id: "_layout",
    pendingComponent: () => <p>{LAYOUT_SKELETON}</p>,
  })
  const homeRoute = createRoute({ component: () => <p>{HOME_PAGE}</p>, getParentRoute: () => layoutRoute, path: "/" })
  const coursesRoute = createRoute({
    component: lazyRouteComponent(importPage, "Courses"),
    getParentRoute: () => layoutRoute,
    loader: () => Promise.withResolvers<string>().promise,
    path: COURSES_PATH,
    pendingComponent: lazyRouteComponent(importSkeleton, "CoursesPending"),
  })
  const router = createRouter({
    defaultPendingMinMs: 0,
    defaultPendingMs: NAVIGATION_PENDING_MS,
    history: createMemoryHistory({ initialEntries: ["/"] }),
    routeTree: rootRoute.addChildren([layoutRoute.addChildren([homeRoute, coursesRoute])]),
  })
  await router.load()
  render(<RouterProvider router={router} />)
  router.history.push(COURSES_PATH)
}

const passThePendingDelay = () =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(NAVIGATION_PENDING_MS)
  })

describe("a page whose skeleton is built into its chunk", () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it("keeps the current page and its layout on screen until the chunk arrives, then shows the skeleton", async () => {
    const chunk = Promise.withResolvers<typeof COURSES_CHUNK>()
    await openCoursesFromHome({ importPage: () => chunk.promise, importSkeleton: () => chunk.promise })

    await passThePendingDelay()

    expect(screen.getByText(HEADER)).toBeVisible()
    expect(screen.getByText(HOME_PAGE)).toBeVisible()
    expect(screen.queryByText(LAYOUT_SKELETON)).not.toBeInTheDocument()

    chunk.resolve(COURSES_CHUNK)
    await passThePendingDelay()

    expect(screen.getByText(HEADER)).toBeVisible()
    expect(screen.getByText(COURSES_SKELETON)).toBeVisible()
  })

  it("keeps the current page on screen when the chunk fails, without requesting it in a loop", async () => {
    const importSkeleton = vi.fn<ImportChunk>(() => {
      const chunk = Promise.withResolvers<typeof COURSES_CHUNK>()
      setTimeout(() => {
        chunk.reject(new TypeError("Failed to fetch dynamically imported module"))
      }, FAILED_REQUEST_MS)

      return chunk.promise
    })
    await openCoursesFromHome({ importPage: () => Promise.resolve(COURSES_CHUNK), importSkeleton })

    await passThePendingDelay()

    expect(importSkeleton).toHaveBeenCalledOnce()
    expect(screen.getByText(HEADER)).toBeVisible()
    expect(screen.getByText(HOME_PAGE)).toBeVisible()
  })
})
