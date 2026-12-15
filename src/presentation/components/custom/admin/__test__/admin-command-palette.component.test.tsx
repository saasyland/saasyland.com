import { linkOptions } from "@tanstack/react-router"
import { fireEvent, screen, waitFor, within } from "@testing-library/react"
import type userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { controlTimers, passTime } from "~/src/platform/testing/lib/clock"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.roles"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { type searchCourses, searchCoursesQuery } from "~/src/modules/course/use-cases/search-courses"
import { searchLessonsQuery } from "~/src/modules/lesson/use-cases/search-lessons"
import { type searchOrders, searchOrdersQuery } from "~/src/modules/order/use-cases/search-orders"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"
import { type searchUsers, searchUsersQuery } from "~/src/modules/user/use-cases/search-users"

import { adminQueryClient, renderAdmin } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { AdminCommandPalette, COMMAND_SEARCH_DEBOUNCE_MS } from "~/src/presentation/components/custom/admin/admin-command-palette"

import copy from "~/messages/en-US/components.custom.command-palette.json"
import authNavigation from "~/messages/en-US/navigation.auth.json"
import coursesNavigation from "~/messages/en-US/navigation.courses.json"
import paymentsNavigation from "~/messages/en-US/navigation.payments.json"
import { ROUTES } from "~/src/routes"

const RECENT_STORAGE_KEY = "admin-command-palette-recent"
const ADA = {
  detail: "ada@example.test",
  id: "user-ada",
  link: linkOptions({ params: { userId: "user-ada" }, to: "/admin/users/$userId" }),
  title: "Ada Lovelace",
}
const ADA_PATH = `${ROUTES.ADMIN.USERS.INDEX}/${ADA.id}`
const ORDER = {
  detail: "ord_ada · Core",
  id: "ord_ada",
  link: linkOptions({ params: { orderId: "ord_ada" }, to: "/admin/orders/$orderId" }),
  title: "Ada Lovelace",
}
const ORDER_PATH = `${ROUTES.ADMIN.ORDERS}/${ORDER.id}`

const seedSearch = (
  text: string,
  hits: {
    readonly courses?: Awaited<ReturnType<typeof searchCourses>>
    readonly orders?: Awaited<ReturnType<typeof searchOrders>>
    readonly users?: Awaited<ReturnType<typeof searchUsers>>
  },
) => {
  const queryClient = adminQueryClient()
  const locale = I18N.DEFAULT_LOCALE
  const seeds = [
    () => queryClient.setQueryData(searchUsersQuery({ text }).queryKey, hits.users ?? []),
    () => queryClient.setQueryData(searchOrdersQuery({ text }).queryKey, hits.orders ?? []),
    () => queryClient.setQueryData(searchCoursesQuery({ locale, text }).queryKey, hits.courses ?? []),
    () => queryClient.setQueryData(searchLessonsQuery({ locale, text }).queryKey, []),
  ]
  for (const seed of seeds) {
    seed()
  }
  return queryClient
}

const renderPalette = (queryClient = adminQueryClient()) => {
  const { router } = renderAdmin(<AdminCommandPalette />, { queryClient })
  const navigate = vi.spyOn(router, "navigate").mockResolvedValue()
  const preloadRoute = vi.spyOn(router, "preloadRoute").mockResolvedValue(undefined)
  return { navigate, preloadRoute, user: controlTimers() }
}

const searchFor = async (user: ReturnType<typeof userEvent.setup>, text: string): Promise<void> => {
  await user.paste(text)
  await passTime(COMMAND_SEARCH_DEBOUNCE_MS)
}

const openPalette = async (user: ReturnType<typeof userEvent.setup>): Promise<HTMLElement> => {
  await user.click(screen.getByRole("button", { name: copy.admin.title }))
  return screen.findByRole("dialog")
}

afterEach(() => {
  globalThis.localStorage.clear()
  vi.restoreAllMocks()
})

describe("admin command palette", () => {
  it("opens from its button with the quick actions and every page, and a footer naming the keys", async () => {
    const { user } = renderPalette()

    const dialog = await openPalette(user)

    expect(within(dialog).getByRole("searchbox", { name: copy.admin.placeholder })).toHaveFocus()
    expect(within(dialog).getByRole("menuitem", { name: coursesNavigation.command.newCourse })).toBeVisible()
    expect(within(dialog).getByRole("menuitem", { name: authNavigation.command.viewSite })).toBeVisible()
    expect(within(dialog).getByRole("menuitem", { name: /^Settings/u })).toBeVisible()
    expect(within(dialog).queryByText(copy.groups.recent)).toBeNull()
    expect(within(dialog).getByText(authNavigation.shortcuts.move)).toBeInTheDocument()
    expect(within(dialog).getByText(authNavigation.shortcuts.open)).toBeInTheDocument()
    expect(within(dialog).getByText(authNavigation.shortcuts.close)).toBeInTheDocument()
  })

  it("toggles with Ctrl+K or ⌘K and shows the modifier of the visitor's platform", async () => {
    vi.spyOn(globalThis.navigator, "userAgent", "get").mockReturnValue("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)")
    renderPalette()

    expect(screen.getByRole("button", { name: copy.admin.title })).toHaveTextContent("⌘")
    fireEvent.keyDown(document, { ctrlKey: true, key: "k" })
    expect(await screen.findByRole("dialog")).toBeVisible()
    fireEvent.keyDown(document, { key: "K", metaKey: true })
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull()
    })
    fireEvent.keyDown(document, { key: "k" })
    expect(screen.queryByRole("dialog")).toBeNull()
  })

  it("shows Ctrl on other platforms", () => {
    renderPalette()

    expect(screen.getByRole("button", { name: copy.admin.title })).toHaveTextContent("Ctrl")
  })

  it("finds a user on the server, opens the profile and lists it under recent the next time", async () => {
    const { navigate, user } = renderPalette(seedSearch("ada", { users: [ADA] }))

    const dialog = await openPalette(user)
    await searchFor(user, "ada")
    const hit = await within(dialog).findByRole("menuitem", { name: /Ada Lovelace/u })
    expect(hit).toHaveTextContent(ADA.detail)
    expect(within(dialog).getByText(authNavigation.search.users)).toBeVisible()
    await user.click(hit)

    expect(navigate).toHaveBeenCalledExactlyOnceWith({ href: ADA_PATH })
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull()
    })

    const reopened = await openPalette(user)
    expect(within(reopened).getByText(copy.groups.recent)).toBeVisible()
    expect(within(reopened).getAllByRole("menuitem")[0]).toHaveAccessibleName(/Ada Lovelace/u)
  })

  it("moves through results with the arrow keys and opens an order with Enter", async () => {
    const { navigate, user } = renderPalette(seedSearch("ord_ada", { orders: [ORDER] }))

    const dialog = await openPalette(user)
    await searchFor(user, "ord_ada")
    await within(dialog).findByRole("menuitem", { name: /ord_ada/u })
    expect(within(dialog).getByText(paymentsNavigation.search.orders)).toBeVisible()
    expect(within(dialog).queryByText(copy.groups.pages)).toBeNull()
    await user.keyboard("{ArrowDown}{Enter}")

    expect(navigate).toHaveBeenCalledExactlyOnceWith({ href: ORDER_PATH })
  })

  it("loads a result's page when the pointer rests on it", async () => {
    const { preloadRoute, user } = renderPalette(seedSearch("ord_ada", { orders: [ORDER] }))

    const dialog = await openPalette(user)
    await searchFor(user, "ord_ada")
    await user.hover(await within(dialog).findByRole("menuitem", { name: /ord_ada/u }))

    expect(preloadRoute).toHaveBeenCalledExactlyOnceWith({ to: ORDER_PATH })
  })

  it("keeps the pages and actions that match beside the records, and drops the records below two letters", async () => {
    const course = {
      detail: "shipping",
      id: "course-1",
      link: linkOptions({ params: { courseId: "course-1" }, to: "/admin/courses/$courseId" }),
      title: "Shipping",
    }
    const { user } = renderPalette(seedSearch("sh", { courses: [course] }))

    const dialog = await openPalette(user)
    await searchFor(user, "sh")
    expect(await within(dialog).findByRole("menuitem", { name: /Shipping/u })).toBeVisible()
    expect(within(dialog).getByText(coursesNavigation.search.courses)).toBeVisible()
    await user.keyboard("{Backspace}")
    await passTime(COMMAND_SEARCH_DEBOUNCE_MS)

    expect(within(dialog).queryByRole("menuitem", { name: /Shipping/u })).toBeNull()
  })

  it("says what it is doing while it searches and when nothing matches", async () => {
    const { user } = renderPalette()

    const dialog = await openPalette(user)
    await user.paste("zz-nothing")

    expect(within(dialog).getAllByText(copy.searching).length).toBeGreaterThan(0)
    await passTime(COMMAND_SEARCH_DEBOUNCE_MS)
    expect(await within(dialog).findByText(copy.empty.replace("{query}", "zz-nothing"))).toBeVisible()
    expect(within(dialog).getByText(copy.admin.emptyHint)).toBeVisible()
  })

  it("searches no records the signed-in role may not read", async () => {
    const queryClient = seedSearch("ada", { users: [ADA] })
    queryClient.setQueryData(getCurrentSessionQuery.queryKey, createAuthSessionFixture({ role: ROLE_CODES.CUSTOMER }))
    const { user } = renderPalette(queryClient)

    const dialog = await openPalette(user)
    await searchFor(user, "ada")

    expect(await within(dialog).findByText(copy.empty.replace("{query}", "ada"))).toBeVisible()
  })
})

describe("admin command palette history", () => {
  it("lists recent pages and records with their own icons and ignores a damaged or foreign history", async () => {
    globalThis.localStorage.setItem(
      RECENT_STORAGE_KEY,
      JSON.stringify([
        { detail: "", group: "pages", title: "Settings", to: ROUTES.ADMIN.SETTINGS },
        { detail: ADA.detail, group: "auth.users", title: ADA.title, to: ADA_PATH },
        { detail: "", group: "retired", title: "Old page", to: "/admin/retired" },
      ]),
    )
    const { navigate, user } = renderPalette()

    const dialog = await openPalette(user)
    const recent = within(dialog).getAllByRole("menuitem").slice(0, 3)
    expect(recent.map((item) => item.textContent)).toStrictEqual(["Settings", `${ADA.title}${ADA.detail}`, "Old page"])
    await user.click(recent[1] ?? dialog)
    expect(navigate).toHaveBeenCalledExactlyOnceWith({ href: ADA_PATH })
    expect(JSON.parse(globalThis.localStorage.getItem(RECENT_STORAGE_KEY) ?? "[]")).toMatchObject([
      { to: ADA_PATH },
      { to: ROUTES.ADMIN.SETTINGS },
      { to: "/admin/retired" },
    ])
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull()
    })

    globalThis.localStorage.setItem(RECENT_STORAGE_KEY, "{")
    const reopened = await openPalette(user)
    expect(within(reopened).queryByText(copy.groups.recent)).toBeNull()
    await user.keyboard("{Escape}")

    globalThis.localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify([{ title: "No path" }]))
    const again = await openPalette(user)
    expect(within(again).queryByText(copy.groups.recent)).toBeNull()
  })

  it("still opens a page when the browser refuses to store the history", async () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError")
    })
    const { navigate, user } = renderPalette()

    const dialog = await openPalette(user)
    await user.click(within(dialog).getByRole("menuitem", { name: /^Settings/u }))

    expect(navigate).toHaveBeenCalledExactlyOnceWith({ href: ROUTES.ADMIN.SETTINGS })
  })
})

describe("admin command palette sessions", () => {
  afterEach(() => {
    Reflect.deleteProperty(HTMLElement.prototype, "getAnimations")
    vi.unstubAllGlobals()
  })

  it("opens a fresh palette when the shortcut comes while the last one is still animating out", async () => {
    vi.stubGlobal(
      "CSSTransition",
      class {
        readonly transitionProperty = "opacity"
      },
    )
    Object.defineProperty(HTMLElement.prototype, "getAnimations", {
      configurable: true,
      value: () => [{ finished: Promise.withResolvers().promise, playState: "running" }],
    })
    const { navigate, user } = renderPalette()

    const dialog = await openPalette(user)
    await searchFor(user, "sett")
    await user.click(within(dialog).getByRole("menuitem", { name: /^Settings/u }))
    expect(navigate).toHaveBeenCalledExactlyOnceWith({ href: ROUTES.ADMIN.SETTINGS })
    fireEvent.keyDown(document, { ctrlKey: true, key: "k" })

    const search = await screen.findByRole("searchbox", { name: copy.admin.placeholder })
    expect(search).toHaveValue("")
    expect(search).toHaveFocus()
    expect(screen.getByText(copy.groups.recent)).toBeVisible()
  })
})
