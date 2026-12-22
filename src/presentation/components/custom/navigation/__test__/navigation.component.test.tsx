import { type ReactElement, StrictMode } from "react"

import type { QueryClient } from "@tanstack/react-query"
import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react"
import { IntlProvider } from "use-intl"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { getHeaderHref } from "~/src/platform/testing/lib/navigation"
import { present } from "~/src/platform/testing/lib/present"
import { createTestRouter, renderWithRouter } from "~/src/platform/testing/lib/render"

import {
  createAuthSessionFixture,
  createMissingAuthSessionResult,
} from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { getNavigationLabel, getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"

import { SITE_CONTENT_ID, SITE_MENU_ID } from "~/src/modules/_core/constants/element-ids"
import { createMarkingQueryClient } from "~/src/modules/session/__test__/fixtures/marking-query-client"
import { SESSION_ATTRIBUTE } from "~/src/modules/session/session.constants"
import type { getCurrentSession } from "~/src/modules/session/use-cases/get-current-session"

import { HEADER_NAVIGATION } from "~/src/data/navigation"
import { MARKETING_SECTION_IDS } from "~/src/data/navigation.constants"

import { Navigation } from "~/src/presentation/components/custom/navigation/navigation"

import navigationMessages from "~/messages/en-US/components.custom.navigation.json"
import navigationAuthMessages from "~/messages/en-US/navigation.auth.json"
import { APP_NAME } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

interface ResizeEntry {
  readonly contentRect: Pick<DOMRectReadOnly, "height">
}

const pageLabel = getNavigationLabel("en-US")

const sessionRequest = vi.hoisted(() => vi.fn<typeof getCurrentSession>())

vi.mock(import("~/src/modules/session/use-cases/get-current-session"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ...actual, getCurrentSessionQuery: { ...actual.getCurrentSessionQuery, queryFn: sessionRequest } }
})

const browserWindow: Window = globalThis.window
const resizeCallbacks: ((entries: ResizeEntry[]) => void)[] = []
const observeSize = vi.fn<(element: Element) => void>()
const disconnectSize = vi.fn<() => void>()
const supports = vi.fn<(value: string) => boolean>()

class TestResizeObserver {
  public readonly disconnect = disconnectSize
  public readonly observe = observeSize

  public constructor(callback: (entries: ResizeEntry[]) => void) {
    resizeCallbacks.push(callback)
  }
}

const resizeBody = (...heights: readonly number[]) => {
  const [onResize] = resizeCallbacks
  act(() => {
    onResize?.(heights.map((height) => ({ contentRect: { height } })))
  })
}

const renderNavigation = ({
  ui = <Navigation />,
  ...options
}: {
  readonly queryClient?: QueryClient
  readonly router?: ReturnType<typeof createTestRouter>
  readonly ui?: ReactElement
  readonly wrapper?: typeof StrictMode
} = {}) =>
  renderWithRouter({
    ...options,
    ui: (
      <IntlProvider locale="en-US" messages={getTestMessages("en-US")} timeZone="UTC">
        {ui}
      </IntlProvider>
    ),
  })

const hrefOf = getHeaderHref("en-US")

const entryLinks = (container: HTMLElement): string[][] =>
  HEADER_NAVIGATION.map((entry) => {
    const link = within(container).getByRole("link", { hidden: true, name: pageLabel(entry) })

    return [pageLabel(entry), link.getAttribute("href") ?? ""]
  })

const currentLinks = (): string[] =>
  within(screen.getByRole("navigation", { name: navigationMessages.ariaLabel }))
    .queryAllByRole("link", { current: "page" })
    .map((link) => link.textContent)

const menuButton = (): HTMLElement => screen.getByRole("button", { hidden: true, name: navigationMessages.openMenu })

const menu = (): HTMLElement => screen.getByRole("dialog", { hidden: true })

const toggleMenu = (newState: "closed" | "open") => {
  act(() => {
    menu().dispatchEvent(Object.assign(new Event("toggle"), { newState }))
  })
}

const callToAction = (scope: HTMLElement): HTMLElement =>
  within(scope).getByRole("link", { hidden: true, name: navigationMessages.getStarted })

const PRICING_PATH = `${ROUTES.HOME}#${MARKETING_SECTION_IDS.PRICING}`

const PRICING_LABELS = HEADER_NAVIGATION.filter(({ hash }) => hash === MARKETING_SECTION_IDS.PRICING).map((entry) => pageLabel(entry))

const MENU_LINKS = [APP_NAME, ...HEADER_NAVIGATION.map((entry) => pageLabel(entry)), navigationMessages.getStarted]

const progressBar = (container: HTMLElement) => container.querySelector<HTMLDivElement>(".scroll-progress")

beforeEach(() => {
  resizeCallbacks.length = 0
  vi.clearAllMocks()
  supports.mockReturnValue(false)
  vi.spyOn(CSS, "supports").mockImplementation(supports)
  vi.stubGlobal("ResizeObserver", TestResizeObserver)
  vi.stubGlobal("innerHeight", 800)
  vi.stubGlobal("scrollY", 0)
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe("public navigation links", () => {
  it("links the logo, every header entry in its order and the call to action through the router", () => {
    renderNavigation()
    const nav = screen.getByRole("navigation", { name: navigationMessages.ariaLabel })

    expect(within(nav).getByRole("link", { name: APP_NAME })).toHaveAttribute("href", "/")
    expect(within(nav).getByRole("link", { name: navigationMessages.getStarted })).toHaveAttribute("href", "/#pricing")
    expect(entryLinks(nav)).toStrictEqual(HEADER_NAVIGATION.map((entry) => [pageLabel(entry), hrefOf(entry)]))
  })

  it("opens with a link that skips the header to the page content", () => {
    const { container } = renderNavigation()

    expect(container.firstElementChild).toBe(screen.getByRole("link", { name: navigationMessages.skipToContent }))
    expect(container.firstElementChild).toHaveAttribute("href", `#${SITE_CONTENT_ID}`)
  })

  it.each(HEADER_NAVIGATION)("marks $key as the current page with a dot only where the visitor is", (entry) => {
    const { container } = renderNavigation({ router: createTestRouter({ path: hrefOf(entry) }) })
    const current = within(screen.getByRole("navigation", { name: navigationMessages.ariaLabel })).getByRole("link", {
      current: "page",
      name: pageLabel(entry),
    })

    expect(current).toHaveClass("data-[status=active]:text-foreground")
    expect(current).toHaveAttribute("data-status", "active")
    expect(current.querySelector('span[aria-hidden="true"]')).toBeInTheDocument()
    expect(container.querySelectorAll('nav a > span[aria-hidden="true"]')).toHaveLength(1)
  })

  it("marks only the logo current on the rest of the home page, and nothing on a page the header does not list", () => {
    renderNavigation({ router: createTestRouter({ path: ROUTES.HOME }) })

    expect(currentLinks()).toStrictEqual([APP_NAME])

    cleanup()

    renderNavigation({ router: createTestRouter({ path: ROUTES.LICENCE }) })

    expect(currentLinks()).toStrictEqual([])
  })

  it("marks Pricing on the pricing section and never the call to action that leads there", () => {
    renderNavigation({ router: createTestRouter({ path: PRICING_PATH }) })

    expect(currentLinks()).toStrictEqual([APP_NAME, ...PRICING_LABELS])
    expect(callToAction(screen.getByRole("navigation", { name: navigationMessages.ariaLabel }))).not.toHaveAttribute("aria-current")
  })
})

describe("mobile menu", () => {
  const hidePopover = vi.fn<() => void>()

  beforeEach(() => {
    HTMLElement.prototype.hidePopover = hidePopover
  })

  afterEach(() => {
    Reflect.deleteProperty(HTMLElement.prototype, "hidePopover")
  })

  it("is a popover in the page's HTML that its button opens and its close button hides without any script, outside the header's navigation", () => {
    renderNavigation()

    expect(menuButton()).toHaveAttribute("type", "button")
    expect(menuButton()).toHaveAttribute("popovertarget", SITE_MENU_ID)
    expect(menu()).toHaveAttribute("id", SITE_MENU_ID)
    expect(menu()).toHaveAttribute("aria-label", navigationMessages.menu)
    expect(menu()).toHaveAttribute("popover", "auto")
    expect(menu()).toHaveAttribute("aria-modal", "true")
    expect(menu().closest("header")).toBeNull()
    expect(within(menu()).getByRole("button", { hidden: true, name: navigationMessages.closeMenu })).toHaveAttribute(
      "popovertarget",
      SITE_MENU_ID,
    )
    expect(within(menu()).getByRole("button", { hidden: true, name: navigationMessages.closeMenu })).toHaveAttribute(
      "popovertargetaction",
      "hide",
    )
  })

  it("hides the rest of the page from assistive technology while it is open, and leaves what was hidden before", () => {
    const { container, unmount } = renderNavigation({
      ui: (
        <>
          <Navigation />
          <p aria-hidden />
        </>
      ),
    })
    const hiddenBefore = container.querySelector(":scope > p")
    const banner = screen.getByRole("banner")

    toggleMenu("open")

    expect(banner).toHaveAttribute("aria-hidden", "true")
    expect(menu()).not.toHaveAttribute("aria-hidden")
    expect(screen.queryByRole("banner")).not.toBeInTheDocument()

    toggleMenu("closed")

    expect(banner).not.toHaveAttribute("aria-hidden")
    expect(hiddenBefore).toHaveAttribute("aria-hidden", "true")

    toggleMenu("open")
    unmount()

    expect(banner).not.toHaveAttribute("aria-hidden")
  })

  it("returns focus to its button when it closes with focus inside it or nowhere, and leaves focus that moved on elsewhere", () => {
    renderNavigation()
    const skipLink = screen.getByRole("link", { name: navigationMessages.skipToContent })

    toggleMenu("open")
    within(menu()).getByRole("link", { hidden: true, name: APP_NAME }).focus()
    toggleMenu("closed")

    expect(menuButton()).toHaveFocus()

    skipLink.focus()
    toggleMenu("closed")

    expect(skipLink).toHaveFocus()

    skipLink.blur()
    toggleMenu("closed")

    expect(menuButton()).toHaveFocus()
  })

  it("lists the logo, the header entries in their order and the call to action, and closes after any of them", () => {
    renderNavigation({ router: createTestRouter({ path: ROUTES.LICENCE }) })
    toggleMenu("open")

    expect(entryLinks(menu())).toStrictEqual(HEADER_NAVIGATION.map((entry) => [pageLabel(entry), hrefOf(entry)]))
    expect(callToAction(menu())).toHaveAttribute("href", PRICING_PATH)
    expect(
      within(menu())
        .getAllByRole("link", { hidden: true })
        .map((link) => link.textContent),
    ).toStrictEqual(MENU_LINKS)

    for (const [position, name] of MENU_LINKS.entries()) {
      fireEvent.click(within(menu()).getByRole("link", { hidden: true, name }))
      const [hiddenPopover] = hidePopover.mock.contexts.toReversed()

      expect(hidePopover).toHaveBeenCalledTimes(position + 1)
      expect(hiddenPopover).toBe(menu())
    }
  })

  it("marks Pricing on the pricing section and never the call to action", () => {
    renderNavigation({ router: createTestRouter({ path: PRICING_PATH }) })

    expect(
      within(menu())
        .getAllByRole("link", { current: "page", hidden: true })
        .map((link) => link.textContent),
    ).toStrictEqual([APP_NAME, ...PRICING_LABELS])
    expect(callToAction(menu())).not.toHaveAttribute("aria-current")
  })
})

describe("navigation scroll progress", () => {
  beforeEach(() => {
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(() => {
      throw new Error("Navigation progress must use observer measurements instead of forcing layout")
    })
    vi.spyOn(Element.prototype, "scrollHeight", "get").mockImplementation(() => {
      throw new Error("Navigation progress must cache the observed content height")
    })
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(() => {
      throw new Error("Navigation progress must cache the observed content height")
    })
  })

  it("uses the native scroll timeline without fallback observers or scroll listeners", () => {
    supports.mockReturnValue(true)
    const addListener = vi.spyOn(browserWindow, "addEventListener")
    const { container, unmount } = renderNavigation()

    expect(progressBar(container)).toHaveAttribute("aria-hidden", "true")
    expect(supports).toHaveBeenCalledWith("animation-timeline: scroll(root)")
    expect(resizeCallbacks).toHaveLength(0)
    expect(observeSize).not.toHaveBeenCalled()
    expect(addListener.mock.calls.filter(([type]) => ["resize", "scroll"].includes(type))).toStrictEqual([])

    unmount()

    expect(disconnectSize).not.toHaveBeenCalled()
  })

  it.each([
    { position: "top", scrollY: 0, transform: "scaleX(0)" },
    { position: "middle", scrollY: 500, transform: "scaleX(0.5)" },
    { position: "bottom", scrollY: 1000, transform: "scaleX(1)" },
    { position: "past the bottom", scrollY: 1200, transform: "scaleX(1)" },
    { position: "above the top", scrollY: -100, transform: "scaleX(0)" },
  ])("updates the fallback at $position using cached body measurements", ({ scrollY, transform }) => {
    const { container } = renderNavigation()
    resizeBody(1800)
    vi.stubGlobal("scrollY", scrollY)
    globalThis.dispatchEvent(new Event("scroll"))

    expect(observeSize).toHaveBeenCalledExactlyOnceWith(document.body)
    expect(progressBar(container)?.style.transform).toBe(transform)
  })

  it("handles restored scroll positions, content changes and viewport resizing", () => {
    vi.stubGlobal("scrollY", 500)
    const { container } = renderNavigation()
    const progress = progressBar(container)

    resizeBody(1800)

    expect(progress?.style.transform).toBe("scaleX(0.5)")

    resizeBody(2800)

    expect(progress?.style.transform).toBe("scaleX(0.25)")

    vi.stubGlobal("innerHeight", 1800)
    globalThis.dispatchEvent(new Event("resize"))

    expect(progress?.style.transform).toBe("scaleX(0.5)")

    resizeBody()

    expect(progress?.style.transform).toBe("scaleX(0.5)")

    resizeBody(1800)

    expect(progress?.style.transform).toBe("scaleX(0)")

    resizeBody(1000)

    expect(progress?.style.transform).toBe("scaleX(0)")
  })

  it("removes fallback listeners and disconnects every observer on unmount", () => {
    const addListener = vi.spyOn(browserWindow, "addEventListener")
    const removeListener = vi.spyOn(browserWindow, "removeEventListener")
    const { container, unmount } = renderNavigation()
    const progress = progressBar(container)
    resizeBody(1800)
    const [, scrollListener] = present(addListener.mock.calls.find(([type]) => type === "scroll"))
    const [, resizeListener] = present(addListener.mock.calls.find(([type]) => type === "resize"))

    expect(addListener).toHaveBeenCalledWith("scroll", scrollListener, { passive: true })
    expect(addListener).toHaveBeenCalledWith("resize", resizeListener)

    unmount()

    expect(disconnectSize).toHaveBeenCalledOnce()
    expect(removeListener).toHaveBeenCalledWith("scroll", scrollListener)
    expect(removeListener).toHaveBeenCalledWith("resize", resizeListener)

    vi.stubGlobal("scrollY", 500)
    globalThis.dispatchEvent(new Event("scroll"))
    globalThis.dispatchEvent(new Event("resize"))

    expect(progress?.style.transform).toBe("scaleX(0)")
  })

  it("keeps the header's line and background at every scroll position, without watching the scroll for them", () => {
    supports.mockReturnValue(true)
    const addListener = vi.spyOn(browserWindow, "addEventListener")
    const { container } = renderNavigation()
    const header = screen.getByRole("banner")
    const before = header.className

    vi.stubGlobal("scrollY", 500)
    globalThis.dispatchEvent(new Event("scroll"))

    expect(header).toHaveClass("border-b", "border-border", "bg-background/72", "backdrop-blur-xl")
    expect(header.className).toBe(before)
    expect(container.querySelectorAll(':scope > [aria-hidden="true"]')).toHaveLength(0)
    expect(addListener.mock.calls.filter(([type]) => type === "scroll")).toStrictEqual([])
  })

  it("disconnects and reattaches the progress fallback safely in Strict Mode", () => {
    const { unmount } = renderNavigation({ wrapper: StrictMode })

    expect(observeSize).toHaveBeenCalledTimes(2)
    expect(disconnectSize).toHaveBeenCalledOnce()
    expect(screen.getByRole("banner")).toBeInTheDocument()

    unmount()

    expect(disconnectSize).toHaveBeenCalledTimes(2)
  })
})

const preloadedPaths = (preloadRoute: { mock: { calls: unknown[][] } }) => preloadRoute.mock.calls.map(([options]) => options)

const PAGE_ENTRIES = HEADER_NAVIGATION.filter(({ signedIn }) => !signedIn)

const interact = () => {
  fireEvent.pointerMove(document.body)
}

describe("header preloading", () => {
  const idleCallbacks = new Map<number, IdleRequestCallback>()
  let lastHandle = 0
  const cancelIdle = vi.fn<(handle: number) => void>()

  const becomeIdle = () => {
    const callbacks = [...idleCallbacks.values()]
    idleCallbacks.clear()
    act(() => {
      for (const callback of callbacks) {
        callback({ didTimeout: false, timeRemaining: () => 0 })
      }
    })
  }

  beforeEach(() => {
    idleCallbacks.clear()
    cancelIdle.mockImplementation((handle) => {
      idleCallbacks.delete(handle)
    })
    vi.stubGlobal("requestIdleCallback", (callback: IdleRequestCallback) => {
      lastHandle += 1
      idleCallbacks.set(lastHandle, callback)

      return lastHandle
    })
    vi.stubGlobal("cancelIdleCallback", cancelIdle)
  })

  it("loads the page of every header entry through the router once a visitor has interacted and the browser is idle, and not before", () => {
    const router = createTestRouter({ path: ROUTES.LICENCE })
    const preloadRoute = vi.spyOn(router, "preloadRoute").mockResolvedValue(undefined)
    renderNavigation({ router })

    becomeIdle()

    expect(preloadRoute).not.toHaveBeenCalled()

    interact()

    expect(preloadRoute).not.toHaveBeenCalled()

    becomeIdle()

    expect(preloadedPaths(preloadRoute)).toStrictEqual(HEADER_NAVIGATION.map(({ to }) => ({ to })))
  })

  it("loads only the code of the workspace the account link leads to, so a marketing page never runs the console's guard or loaders", async () => {
    document.documentElement.setAttribute(SESSION_ATTRIBUTE, "")
    sessionRequest.mockResolvedValue(createAuthSessionFixture({ role: ROLE_CODES.ADMIN }))
    const router = createTestRouter({ path: ROUTES.LICENCE })
    const preloadRoute = vi.spyOn(router, "preloadRoute").mockResolvedValue(undefined)
    const loadRouteChunk = vi.spyOn(router, "loadRouteChunk").mockResolvedValue(undefined)
    renderNavigation({ router })
    await waitFor(() => {
      expect(
        accountLink({ href: ROUTES.ADMIN.INDEX, scope: screen.getByRole("navigation", { name: navigationMessages.ariaLabel }) }),
      ).toBeInTheDocument()
    })

    interact()
    becomeIdle()
    document.documentElement.removeAttribute(SESSION_ATTRIBUTE)

    const [workspaceRoutes] = router.getMatchedRoutes(ROUTES.ADMIN.INDEX)

    expect(preloadedPaths(preloadRoute)).toStrictEqual(PAGE_ENTRIES.map(({ to }) => ({ to })))
    expect(loadRouteChunk.mock.calls.map(([route]) => route)).toStrictEqual(workspaceRoutes)
  })

  it("loads them again, all but the page on screen, once a visitor interacts with the next page", async () => {
    const router = createTestRouter({ path: ROUTES.LICENCE })
    const preloadRoute = vi.spyOn(router, "preloadRoute").mockResolvedValue(undefined)
    renderNavigation({ router })
    interact()
    becomeIdle()

    await act(() => router.navigate({ to: ROUTES.BLOG.INDEX }))
    interact()
    becomeIdle()

    expect(preloadedPaths(preloadRoute)).toStrictEqual(
      [...HEADER_NAVIGATION, ...HEADER_NAVIGATION.filter(({ to }) => to !== ROUTES.BLOG.INDEX)].map(({ to }) => ({ to })),
    )
  })

  it("loads nothing when the header goes away before the browser is idle", () => {
    const router = createTestRouter({ path: ROUTES.LICENCE })
    const preloadRoute = vi.spyOn(router, "preloadRoute").mockResolvedValue(undefined)
    const { unmount } = renderNavigation({ router })
    interact()

    unmount()

    expect(cancelIdle).toHaveBeenCalledOnce()
    expect(preloadRoute).not.toHaveBeenCalled()
  })
})

const accountLink = ({ href, scope }: { readonly href: string; readonly scope: HTMLElement }): HTMLElement | undefined =>
  within(scope)
    .getAllByRole("link", { hidden: true })
    .find((link) => link.getAttribute("href") === href)

describe("signed-in visitors", () => {
  const accountLabel = navigationAuthMessages.header.account
  const signInLabel = navigationAuthMessages.header.signIn

  afterEach(() => {
    document.documentElement.removeAttribute(SESSION_ATTRIBUTE)
  })

  it("shows only the label the page's mark selects, so the link is as wide as the label it shows", () => {
    renderNavigation()
    const link = accountLink({ href: ROUTES.AUTH.SIGN_IN, scope: screen.getByRole("navigation", { name: navigationMessages.ariaLabel }) })

    expect([...present(link?.children)].map((label) => [label.textContent, label.className])).toStrictEqual([
      [signInLabel, "signed-in:hidden"],
      [accountLabel, "hidden signed-in:inline"],
    ])
  })

  it.each([
    { role: ROLE_CODES.CUSTOMER, workspace: ROUTES.APP.INDEX },
    { role: ROLE_CODES.ADMIN, workspace: ROUTES.ADMIN.INDEX },
  ])(
    "asks a page the Worker marked as signed in for its session, and leads a $role from its account link to $workspace",
    async ({ role, workspace }) => {
      document.documentElement.setAttribute(SESSION_ATTRIBUTE, "")
      sessionRequest.mockResolvedValue(createAuthSessionFixture({ role }))
      renderNavigation()
      const nav = screen.getByRole("navigation", { name: navigationMessages.ariaLabel })

      await waitFor(() => {
        expect(accountLink({ href: workspace, scope: nav })).toHaveTextContent(accountLabel)
      })

      expect(accountLink({ href: ROUTES.AUTH.SIGN_IN, scope: nav })).toBeUndefined()
      expect(accountLink({ href: workspace, scope: menu() })).toHaveTextContent(accountLabel)
      expect(document.documentElement).toHaveAttribute(SESSION_ATTRIBUTE)
    },
  )

  it("keeps the same link while the session loads, so a press that starts on it still lands on it", async () => {
    document.documentElement.setAttribute(SESSION_ATTRIBUTE, "")
    const session = Promise.withResolvers<ReturnType<typeof createAuthSessionFixture>>()
    sessionRequest.mockReturnValue(session.promise)
    renderNavigation()
    const nav = screen.getByRole("navigation", { name: navigationMessages.ariaLabel })
    const headerLink = accountLink({ href: ROUTES.AUTH.SIGN_IN, scope: nav })
    const menuLink = accountLink({ href: ROUTES.AUTH.SIGN_IN, scope: menu() })
    session.resolve(createAuthSessionFixture())

    await waitFor(() => {
      expect(accountLink({ href: ROUTES.APP.INDEX, scope: nav })).toBe(headerLink)
    })

    expect(accountLink({ href: ROUTES.APP.INDEX, scope: menu() })).toBe(menuLink)
  })

  it("removes the mark of a page whose session has ended, and keeps its link on sign-in", async () => {
    document.documentElement.setAttribute(SESSION_ATTRIBUTE, "")
    sessionRequest.mockResolvedValue(createMissingAuthSessionResult())
    renderNavigation({ queryClient: createMarkingQueryClient() })

    await waitFor(() => {
      expect(document.documentElement).not.toHaveAttribute(SESSION_ATTRIBUTE)
    })

    expect(sessionRequest).toHaveBeenCalledOnce()
    expect(
      accountLink({ href: ROUTES.AUTH.SIGN_IN, scope: screen.getByRole("navigation", { name: navigationMessages.ariaLabel }) }),
    ).toBeVisible()
  })

  it("keeps sign-in, and asks for no session, on a page the Worker left unmarked", () => {
    sessionRequest.mockResolvedValue(createAuthSessionFixture())
    renderNavigation()

    expect(
      accountLink({ href: ROUTES.AUTH.SIGN_IN, scope: screen.getByRole("navigation", { name: navigationMessages.ariaLabel }) }),
    ).toBeVisible()
    expect(sessionRequest).not.toHaveBeenCalled()
  })
})
