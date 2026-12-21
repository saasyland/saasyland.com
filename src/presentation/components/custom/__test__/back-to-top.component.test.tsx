import type { ReactNode } from "react"

import { act, cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { IntlProvider } from "use-intl"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { endScroll, scrollAnchoring } from "~/src/platform/testing/lib/scroll-anchoring"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { REDUCED_MOTION_QUERY } from "~/src/modules/_core/constants/motion"

import { BackToTop } from "~/src/presentation/components/custom/back-to-top"

import backToTopMessages from "~/messages/en-US/components.custom.back-to-top.json"

interface TestObserver {
  readonly callback: IntersectionObserverCallback
  readonly disconnect: ReturnType<typeof vi.fn<() => void>>
  readonly observe: ReturnType<typeof vi.fn<(element: Element) => void>>
  readonly options: IntersectionObserverInit | undefined
}

const HALF_SCREEN = "50% 0px 0px 0px"
const HIDDEN_CLASSES = ["invisible", "translate-y-2", "opacity-0"]
const TUCKED_CLASSES = ["pointer-events-none", "translate-y-2", "opacity-0"]
const SHOWN_ON_FOCUS_CLASSES = [
  "data-focus-visible:pointer-events-auto",
  "data-focus-visible:translate-y-0",
  "data-focus-visible:opacity-100",
]
const SCREEN_PX = 760
const SCROLL_UP_PX = 40
const JITTER_PX = 10

const browserWindow: Window = globalThis.window
const observers: TestObserver[] = []
const scrollToTop = vi.fn<(options: ScrollToOptions) => void>()

const prefersReducedMotion = (matches: boolean) => {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({ matches: matches && query === REDUCED_MOTION_QUERY })),
  )
}

const TestIntersectionObserver = vi.fn(function intersectionObserver(
  this: Pick<IntersectionObserver, "disconnect" | "observe">,
  callback: IntersectionObserverCallback,
  options?: IntersectionObserverInit,
) {
  const observer: TestObserver = { callback, disconnect: vi.fn<() => void>(), observe: vi.fn<(element: Element) => void>(), options }
  observers.push(observer)
  this.disconnect = observer.disconnect
  this.observe = observer.observe
})

const sentinelObserver = (): TestObserver => {
  const [observer] = observers
  if (!observer) {
    throw new Error("The back-to-top sentinel observer is missing")
  }

  return observer
}

const scrollPastHalfScreen = (isPast: boolean) => {
  act(() => {
    sentinelObserver().callback(
      [
        {
          boundingClientRect: new DOMRect(),
          intersectionRatio: Number(!isPast),
          intersectionRect: new DOMRect(),
          isIntersecting: !isPast,
          rootBounds: null,
          target: document.body,
          time: 0,
        },
      ],
      new IntersectionObserver(vi.fn<IntersectionObserverCallback>()),
    )
  })
}

const scrollTo = (top: number) => {
  act(() => {
    vi.stubGlobal("scrollY", top)
    browserWindow.dispatchEvent(new Event("scroll"))
  })
}

const renderBackToTop = ({ children, locale = "en-US" }: { children?: ReactNode; locale?: SupportedLocale } = {}) =>
  render(
    <IntlProvider locale={locale} messages={getTestMessages(locale)} timeZone="UTC">
      {children}
      <BackToTop />
    </IntlProvider>,
  )

const backToTop = () => screen.getByRole("button", { name: backToTopMessages.label })

beforeEach(() => {
  observers.length = 0
  vi.stubGlobal("IntersectionObserver", TestIntersectionObserver)
  vi.stubGlobal("scrollTo", scrollToTop)
  vi.stubGlobal("scrollY", 0)
  prefersReducedMotion(false)
})

afterEach(() => {
  endScroll()
  cleanup()
  vi.clearAllMocks()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe("back to top visibility", () => {
  it("stays hidden near the top, watches a sentinel half a screen deep and listens to scrolling passively", () => {
    const addListener = vi.spyOn(browserWindow, "addEventListener")
    const { container } = renderBackToTop()

    expect(backToTop()).toHaveClass(...HIDDEN_CLASSES)
    expect(sentinelObserver().options).toEqual({ rootMargin: HALF_SCREEN })
    expect(sentinelObserver().observe).toHaveBeenCalledExactlyOnceWith(container.firstElementChild)
    expect(container.firstElementChild).toHaveAttribute("aria-hidden", "true")
    expect(addListener.mock.calls.filter(([type]) => type === "scroll")).toEqual([["scroll", expect.any(Function), { passive: true }]])
  })

  it("stays out of the way while the visitor scrolls down past half a screen and appears once they scroll up", () => {
    renderBackToTop()

    scrollTo(SCREEN_PX)
    scrollPastHalfScreen(true)
    expect(backToTop()).toHaveClass(...TUCKED_CLASSES)
    expect(backToTop()).not.toHaveClass("invisible")

    scrollTo(SCREEN_PX * 2)
    scrollTo(SCREEN_PX * 2 - SCROLL_UP_PX)
    expect(backToTop()).not.toHaveClass(...HIDDEN_CLASSES)
    expect(backToTop()).not.toHaveClass("pointer-events-none")

    scrollPastHalfScreen(false)
    expect(backToTop()).toHaveClass(...HIDDEN_CLASSES)
  })

  it("hides again once the visitor scrolls back down, and ignores a few pixels of jitter either way", () => {
    renderBackToTop()
    scrollPastHalfScreen(true)

    scrollTo(SCREEN_PX * 2)
    scrollTo(SCREEN_PX * 2 - JITTER_PX)
    expect(backToTop()).toHaveClass(...TUCKED_CLASSES)

    scrollTo(SCREEN_PX)
    expect(backToTop()).not.toHaveClass(...TUCKED_CLASSES)

    scrollTo(SCREEN_PX + JITTER_PX)
    expect(backToTop()).not.toHaveClass(...TUCKED_CLASSES)

    scrollTo(SCREEN_PX + SCROLL_UP_PX)
    expect(backToTop()).toHaveClass(...TUCKED_CLASSES)
  })

  it("stays in the tab order and the accessibility tree while tucked away, and shows itself when the keyboard focuses it", () => {
    renderBackToTop()
    scrollPastHalfScreen(true)

    expect(backToTop()).toHaveClass(...TUCKED_CLASSES, ...SHOWN_ON_FOCUS_CLASSES)
    expect(backToTop()).toBeVisible()
  })

  it("disconnects its observer and stops listening to scrolling when the layout unmounts", () => {
    const removeListener = vi.spyOn(browserWindow, "removeEventListener")
    const { unmount } = renderBackToTop()

    unmount()
    expect(sentinelObserver().disconnect).toHaveBeenCalledOnce()
    expect(removeListener.mock.calls.filter(([type]) => type === "scroll")).toHaveLength(1)
  })
})

describe("back to top label", () => {
  it.each(I18N.SUPPORTED_LOCALES)("names the button from the %s messages", (locale) => {
    renderBackToTop({ locale })

    const label = screen.getByRole("button").getAttribute("aria-label")
    expect(getTestMessages(locale)).toHaveProperty(["components", "custom", "back-to-top", "label"], label)
  })

  it("is translated in every locale", () => {
    const labels = I18N.SUPPORTED_LOCALES.map((locale) => {
      renderBackToTop({ locale })
      const label = screen.getByRole("button").getAttribute("aria-label")
      cleanup()

      return label
    })

    expect(new Set(labels).size).toBe(I18N.SUPPORTED_LOCALES.length)
  })
})

describe("back to top press", () => {
  it("travels smoothly to the top with scroll anchoring held off until it arrives, and moves focus to the page heading", async () => {
    const user = userEvent.setup({ delay: null })
    renderBackToTop({ children: <h1>Ship it</h1> })
    scrollPastHalfScreen(true)
    scrollTo(SCREEN_PX * 2)
    scrollTo(SCREEN_PX)

    await user.click(backToTop())

    const heading = screen.getByRole("heading", { level: 1, name: "Ship it" })
    expect(scrollToTop).toHaveBeenCalledExactlyOnceWith({ behavior: "smooth", top: 0 })
    expect(scrollAnchoring()).toBe("none")
    expect(heading).toHaveFocus()
    expect(heading).toHaveAttribute("tabindex", "-1")
  })

  it("jumps straight to the top from the keyboard when the visitor prefers reduced motion", async () => {
    const user = userEvent.setup({ delay: null })
    prefersReducedMotion(true)
    renderBackToTop()
    scrollPastHalfScreen(true)

    backToTop().focus()
    await user.keyboard("{Enter}")

    expect(scrollToTop).toHaveBeenCalledExactlyOnceWith({ behavior: "instant", top: 0 })
  })

  it("keeps focus on the button when the page has no heading", async () => {
    const user = userEvent.setup({ delay: null })
    renderBackToTop()
    scrollPastHalfScreen(true)

    await user.click(backToTop())

    expect(scrollToTop).toHaveBeenCalledOnce()
    expect(backToTop()).toHaveFocus()
  })
})
