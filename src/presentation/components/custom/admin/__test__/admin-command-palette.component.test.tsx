import { fireEvent, screen, waitFor, within } from "@testing-library/react"
import type userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { controlTimers, passTime } from "~/src/platform/testing/lib/clock"
import { present } from "~/src/platform/testing/lib/present"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { formattedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { COMMAND_SEARCH_DEBOUNCE_MS, RECENT_COMMANDS } from "~/src/modules/_core/constants/search"
import type { SearchHit } from "~/src/modules/_core/utils/search"
import { searchCoursesQuery } from "~/src/modules/course/use-cases/search-courses"
import { searchLessonsQuery } from "~/src/modules/lesson/use-cases/search-lessons"
import { searchOrdersQuery } from "~/src/modules/order/use-cases/search-orders"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"
import { searchUsersQuery } from "~/src/modules/user/use-cases/search-users"

import { adminQueryClient, renderAdmin } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { AdminCommandPalette } from "~/src/presentation/components/custom/admin/admin-command-palette"

import copy from "~/messages/en-US/components.custom.command-palette.json"
import authNavigation from "~/messages/en-US/navigation.auth.json"
import coursesNavigation from "~/messages/en-US/navigation.courses.json"
import paymentsNavigation from "~/messages/en-US/navigation.payments.json"
import { ROUTES } from "~/src/routes"

const ADA: SearchHit = { detail: "ada@example.test", id: "user-ada", title: "Ada Lovelace", to: `${ROUTES.ADMIN.USERS.INDEX}/user-ada` }

const seedSearch = ({
  hits,
  text,
}: {
  readonly hits: { readonly courses?: SearchHit[]; readonly orders?: SearchHit[]; readonly users?: SearchHit[] }
  readonly text: string
}) => {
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
  const { router } = renderAdmin({ queryClient, ui: <AdminCommandPalette /> })
  const navigate = vi.spyOn(router, "navigate").mockResolvedValue()
  const preloadRoute = vi.spyOn(router, "preloadRoute").mockResolvedValue(undefined)

  return { navigate, preloadRoute, user: controlTimers() }
}

const searchFor = async ({ text, user }: { readonly text: string; readonly user: ReturnType<typeof userEvent.setup> }): Promise<void> => {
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

  it("toggles with Ctrl+K or ⌘K and draws both modifiers, of which the platform's stylesheet variant shows one", async () => {
    renderPalette()

    expect(screen.getByRole("button", { name: copy.admin.title })).toHaveTextContent("⌘CtrlK")

    fireEvent.keyDown(document, { ctrlKey: true, key: "k" })

    await expect(screen.findByRole("dialog")).resolves.toBeVisible()

    fireEvent.keyDown(document, { key: "K", metaKey: true })
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull()
    })
    fireEvent.keyDown(document, { key: "k" })

    expect(screen.queryByRole("dialog")).toBeNull()
  })

  it("finds a user on the server, opens the profile and lists it under recent the next time", async () => {
    const { navigate, user } = renderPalette(seedSearch({ hits: { users: [ADA] }, text: "ada" }))

    const dialog = await openPalette(user)
    await searchFor({ text: "ada", user })
    const hit = await within(dialog).findByRole("menuitem", { name: /Ada Lovelace/u })

    expect(hit).toHaveTextContent(ADA.detail)
    expect(within(dialog).getByText(authNavigation.search.users)).toBeVisible()

    await user.click(hit)

    expect(navigate).toHaveBeenCalledExactlyOnceWith({ href: ADA.to })

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull()
    })

    const reopened = await openPalette(user)
    const [latestItem] = within(reopened).getAllByRole("menuitem")

    expect(within(reopened).getByText(copy.groups.recent)).toBeVisible()
    expect(latestItem).toHaveAccessibleName(/Ada Lovelace/u)
  })

  it("moves through results with the arrow keys and opens an order with Enter", async () => {
    const order: SearchHit = { detail: "ord_ada · Core", id: "ord_ada", title: "Ada Lovelace", to: `${ROUTES.ADMIN.ORDERS}/ord_ada` }
    const { navigate, user } = renderPalette(seedSearch({ hits: { orders: [order] }, text: "ord_ada" }))

    const dialog = await openPalette(user)
    await searchFor({ text: "ord_ada", user })
    await within(dialog).findByRole("menuitem", { name: /ord_ada/u })

    expect(within(dialog).getByText(paymentsNavigation.search.orders)).toBeVisible()
    expect(within(dialog).queryByText(copy.groups.pages)).toBeNull()

    await user.keyboard("{ArrowDown}{Enter}")

    expect(navigate).toHaveBeenCalledExactlyOnceWith({ href: order.to })
  })

  it("loads a result's page when the pointer rests on it", async () => {
    const order: SearchHit = { detail: "ord_ada · Core", id: "ord_ada", title: "Ada Lovelace", to: `${ROUTES.ADMIN.ORDERS}/ord_ada` }
    const { preloadRoute, user } = renderPalette(seedSearch({ hits: { orders: [order] }, text: "ord_ada" }))

    const dialog = await openPalette(user)
    await searchFor({ text: "ord_ada", user })
    await user.hover(await within(dialog).findByRole("menuitem", { name: /ord_ada/u }))

    expect(preloadRoute).toHaveBeenCalledExactlyOnceWith({ href: order.to })
  })

  it("keeps the pages and actions that match beside the records, and drops the records below two letters", async () => {
    const course: SearchHit = { detail: "shipping", id: "course-1", title: "Shipping", to: `${ROUTES.ADMIN.COURSES.INDEX}/course-1` }
    const { user } = renderPalette(seedSearch({ hits: { courses: [course] }, text: "sh" }))

    const dialog = await openPalette(user)
    await searchFor({ text: "sh", user })

    await expect(within(dialog).findByRole("menuitem", { name: /Shipping/u })).resolves.toBeVisible()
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

    await expect(within(dialog).findByText(formattedText({ message: copy.empty, values: { query: "zz-nothing" } }))).resolves.toBeVisible()
    expect(within(dialog).getByText(copy.admin.emptyHint)).toBeVisible()
  })

  it("searches no records the signed-in role may not read", async () => {
    const queryClient = seedSearch({ hits: { users: [ADA] }, text: "ada" })
    queryClient.setQueryData(getCurrentSessionQuery.queryKey, createAuthSessionFixture({ role: ROLE_CODES.CUSTOMER }))
    const { user } = renderPalette(queryClient)

    const dialog = await openPalette(user)
    await searchFor({ text: "ada", user })

    await expect(within(dialog).findByText(formattedText({ message: copy.empty, values: { query: "ada" } }))).resolves.toBeVisible()
  })
})

describe("admin command palette history", () => {
  it("lists recent pages and records, leaves out a page that no longer exists, and ignores a damaged or foreign history", async () => {
    globalThis.localStorage.setItem(
      RECENT_COMMANDS.STORAGE_KEY,
      JSON.stringify([
        { detail: "", group: "pages", title: "Settings", to: ROUTES.ADMIN.SETTINGS },
        { detail: ADA.detail, group: "navigation.auth.search.users", title: ADA.title, to: ADA.to },
        { detail: "", group: "retired", title: "Old page", to: "/admin/retired" },
      ]),
    )
    const { navigate, user } = renderPalette()

    const dialog = await openPalette(user)
    const recent = within(dialog).getAllByRole("menuitem").slice(0, 2)

    expect(recent.map((item) => item.textContent)).toStrictEqual(["Settings", `${ADA.title}${ADA.detail}`])
    expect(within(dialog).queryByText("Old page")).toBeNull()

    await user.click(present(recent.find((item) => item.textContent === `${ADA.title}${ADA.detail}`)))

    expect(navigate).toHaveBeenCalledExactlyOnceWith({ href: ADA.to })

    const stored = present(globalThis.localStorage.getItem(RECENT_COMMANDS.STORAGE_KEY))

    expect(JSON.parse(stored)).toMatchObject([{ to: ADA.to }, { to: ROUTES.ADMIN.SETTINGS }, { to: "/admin/retired" }])

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull()
    })

    globalThis.localStorage.setItem(RECENT_COMMANDS.STORAGE_KEY, "{")
    const reopened = await openPalette(user)

    expect(within(reopened).queryByText(copy.groups.recent)).toBeNull()

    await user.keyboard("{Escape}")

    globalThis.localStorage.setItem(RECENT_COMMANDS.STORAGE_KEY, JSON.stringify([{ title: "No path" }]))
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
        public readonly transitionProperty = "opacity"
      },
    )
    Object.defineProperty(HTMLElement.prototype, "getAnimations", {
      configurable: true,
      value: () => [{ finished: Promise.withResolvers().promise, playState: "running" }],
    })
    const { navigate, user } = renderPalette()

    const dialog = await openPalette(user)
    await searchFor({ text: "sett", user })
    await user.click(within(dialog).getByRole("menuitem", { name: /^Settings/u }))

    expect(navigate).toHaveBeenCalledExactlyOnceWith({ href: ROUTES.ADMIN.SETTINGS })

    fireEvent.keyDown(document, { ctrlKey: true, key: "k" })

    const search = await screen.findByRole("searchbox", { name: copy.admin.placeholder })

    expect(search).toHaveValue("")
    expect(search).toHaveFocus()
    expect(screen.getByText(copy.groups.recent)).toBeVisible()
  })
})
