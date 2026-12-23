import { PolarEmbedCheckout } from "@polar-sh/checkout/embed"
import { afterEach, assert, describe, expect, it, vi } from "vite-plus/test"

import { CHECKOUT_OVERLAY_GRACE_MS } from "~/src/modules/order/order.constants"

import { openCheckoutOverlay } from "~/src/lib/checkout-overlay"

const embedCheckout = vi.hoisted(() => vi.fn<() => typeof PolarEmbedCheckout>())

vi.mock(import("@polar-sh/checkout/embed"), async (importOriginal) => {
  const original = await importOriginal()
  embedCheckout.mockReturnValue(original.PolarEmbedCheckout)

  return {
    ...original,

    get PolarEmbedCheckout() {
      return embedCheckout()
    },
  }
})

const CHECKOUT_URL = "https://sandbox.polar.sh/checkout/polar_c_overlay"
const TITLE = "Polar checkout"

const PAID_HASH = "#paid"

const polarReports = (message: { readonly event: string; readonly redirect?: boolean; readonly successURL?: string }): void => {
  globalThis.dispatchEvent(
    new MessageEvent("message", { data: { ...message, type: "POLAR_CHECKOUT" }, origin: new URL(CHECKOUT_URL).origin }),
  )
}

const appendFrame = (src: string): HTMLIFrameElement => {
  const frame = document.createElement("iframe")
  frame.src = src
  document.body.replaceChildren(...document.body.children, frame)

  return frame
}

const outcome = () => ({ onClose: vi.fn<() => void>(), onPaid: vi.fn<() => void>(), onUnavailable: vi.fn<() => void>() })

const overlayFrame = (): HTMLIFrameElement | null => document.querySelector(`iframe[src^="${CHECKOUT_URL}?"]`)

const overlayTheme = (): string | null => new URL(overlayFrame()?.src ?? CHECKOUT_URL).searchParams.get("theme")

const page = (): HTMLElement => {
  const main = document.createElement("main")
  main.replaceChildren(Object.assign(document.createElement("button"), { textContent: "Get Core" }))
  document.body.replaceChildren(...document.body.children, main)

  return main
}

const openOverlay = async () => {
  const callbacks = outcome()
  const opening = openCheckoutOverlay({ ...callbacks, title: TITLE, url: CHECKOUT_URL })
  await vi.waitFor(() => {
    expect(overlayFrame()).not.toBeNull()
  })
  polarReports({ event: "loaded" })
  await opening

  return callbacks
}

afterEach(() => {
  polarReports({ event: "close" })
  vi.useRealTimers()
  document.body.replaceChildren()
  document.documentElement.classList.remove("dark")
})

describe("opening Polar's checkout over the page", () => {
  it("asks Polar for its checkout in the light theme of the site, names the frame and moves focus into it", async () => {
    await openOverlay()

    expect(overlayTheme()).toBe("light")
    expect(overlayFrame()).toHaveAttribute("title", TITLE)
    expect(document.activeElement).toBe(overlayFrame())
  })

  it("asks Polar for its checkout in the dark theme while the site shows its dark theme", async () => {
    document.documentElement.classList.add("dark")

    await openOverlay()

    expect(overlayTheme()).toBe("dark")
  })

  it("names the overlay's own frame, not another frame on the page", async () => {
    const other = appendFrame("https://sandbox.polar.sh/checkout/polar_c_other?embed=true")

    await openOverlay()

    expect(other).not.toHaveAttribute("title")
    expect(overlayFrame()).toHaveAttribute("title", TITLE)
  })

  it("hides the page behind the overlay from screen readers while it is open, without making it inert, and gives back only what it hid", async () => {
    const main = page()
    const alreadyHidden = document.createElement("aside")
    alreadyHidden.setAttribute("aria-hidden", "false")
    const drawing = document.createElementNS("http://www.w3.org/2000/svg", "svg")
    document.body.replaceChildren(...document.body.children, alreadyHidden, drawing)

    await openOverlay()

    expect(main).toHaveAttribute("aria-hidden", "true")
    expect(drawing).toHaveAttribute("aria-hidden", "true")
    expect(alreadyHidden).toHaveAttribute("aria-hidden", "false")
    expect(overlayFrame()).not.toHaveAttribute("aria-hidden")
    expect(document.querySelectorAll("[inert]")).toHaveLength(0)

    polarReports({ event: "close" })

    expect(main).not.toHaveAttribute("aria-hidden")
    expect(drawing).not.toHaveAttribute("aria-hidden")
    expect(alreadyHidden).toHaveAttribute("aria-hidden", "false")
  })

  it("returns the focus to the frame when it moves to the page behind, until the checkout closes", async () => {
    const main = page()
    const button = main.querySelector("button")
    await openOverlay()

    button?.focus()

    expect(document.activeElement).toBe(overlayFrame())

    polarReports({ event: "close" })
    button?.focus()

    expect(document.activeElement).toBe(button)
  })

  it("leaves the focus alone when it moves into the frame", async () => {
    await openOverlay()
    const frame = overlayFrame()
    assert(frame !== null)
    const focus = vi.spyOn(frame, "focus")

    frame.dispatchEvent(new FocusEvent("focusin", { bubbles: true }))

    expect(focus).not.toHaveBeenCalled()
  })

  it("lifts the hiding and the focus guard when Polar reports the payment", async () => {
    const main = page()
    const button = main.querySelector("button")
    await openOverlay()

    polarReports({ event: "confirmed" })
    polarReports({ event: "success" })
    button?.focus()

    expect(main).not.toHaveAttribute("aria-hidden")
    expect(document.activeElement).toBe(button)
  })
})

describe("closing Polar's checkout", () => {
  it("closes the overlay without leaving the page when the buyer closes it before paying", async () => {
    const callbacks = await openOverlay()

    polarReports({ event: "close" })

    expect(overlayFrame()).toBeNull()
    expect(callbacks.onClose).toHaveBeenCalledOnce()
    expect(callbacks.onPaid).not.toHaveBeenCalled()
  })

  it("shows the payment in place instead of following Polar's redirect when Polar reports success", async () => {
    const callbacks = await openOverlay()

    polarReports({ event: "confirmed" })
    polarReports({ event: "success", redirect: true, successURL: PAID_HASH })

    expect(globalThis.location.hash).not.toBe(PAID_HASH)
    expect(overlayFrame()).toBeNull()
    expect(callbacks.onPaid).toHaveBeenCalledOnce()
    expect(callbacks.onClose).not.toHaveBeenCalled()
  })

  it("shows the payment once when Polar confirms it again from its confirmation page before it reports success", async () => {
    const callbacks = await openOverlay()

    polarReports({ event: "confirmed" })
    polarReports({ event: "confirmed" })
    polarReports({ event: "success" })

    expect(overlayFrame()).toBeNull()
    expect(callbacks.onPaid).toHaveBeenCalledOnce()
    expect(callbacks.onClose).not.toHaveBeenCalled()
  })

  it("counts a close after Polar confirmed the payment as paid, so the buyer sees the activation", async () => {
    const callbacks = await openOverlay()

    polarReports({ event: "confirmed" })
    polarReports({ event: "close" })

    expect(overlayFrame()).toBeNull()
    expect(callbacks.onPaid).toHaveBeenCalledOnce()
    expect(callbacks.onClose).not.toHaveBeenCalled()
  })
})

describe("when the overlay cannot open", () => {
  it("sends the buyer to Polar's checkout page when Polar's frame loads but never says the checkout is ready", async () => {
    vi.useFakeTimers()
    const callbacks = outcome()

    void openCheckoutOverlay({ ...callbacks, title: TITLE, url: CHECKOUT_URL })
    await vi.waitFor(() => {
      expect(overlayFrame()).not.toBeNull()
    })
    overlayFrame()?.dispatchEvent(new Event("load"))
    vi.advanceTimersByTime(CHECKOUT_OVERLAY_GRACE_MS - 1)

    expect(callbacks.onUnavailable).not.toHaveBeenCalled()

    vi.advanceTimersByTime(1)

    expect(callbacks.onUnavailable).toHaveBeenCalledOnce()
  })

  it("keeps the overlay when Polar says the checkout is ready within the grace period after its frame loads", async () => {
    vi.useFakeTimers()
    const callbacks = outcome()

    const opening = openCheckoutOverlay({ ...callbacks, title: TITLE, url: CHECKOUT_URL })
    await vi.waitFor(() => {
      expect(overlayFrame()).not.toBeNull()
    })
    overlayFrame()?.dispatchEvent(new Event("load"))
    vi.advanceTimersByTime(CHECKOUT_OVERLAY_GRACE_MS - 1)
    polarReports({ event: "loaded" })
    await opening
    vi.advanceTimersByTime(CHECKOUT_OVERLAY_GRACE_MS)

    expect(callbacks.onUnavailable).not.toHaveBeenCalled()
  })

  it("ignores a later load of the frame once Polar has said the checkout is ready", async () => {
    vi.useFakeTimers()
    const callbacks = await openOverlay()

    overlayFrame()?.dispatchEvent(new Event("load"))
    vi.advanceTimersByTime(CHECKOUT_OVERLAY_GRACE_MS)

    expect(callbacks.onUnavailable).not.toHaveBeenCalled()
  })

  it("sends the buyer to Polar's checkout page when Polar's script shows no frame for the checkout", async () => {
    vi.spyOn(PolarEmbedCheckout, "create").mockReturnValueOnce(Promise.withResolvers<PolarEmbedCheckout>().promise)
    const callbacks = outcome()

    await openCheckoutOverlay({ ...callbacks, title: TITLE, url: CHECKOUT_URL })

    expect(callbacks.onUnavailable).toHaveBeenCalledOnce()
  })

  it("sends the buyer to Polar's checkout page when Polar's script cannot be loaded", async () => {
    embedCheckout.mockImplementationOnce(() => {
      throw new TypeError("Failed to fetch dynamically imported module")
    })
    const callbacks = outcome()

    await openCheckoutOverlay({ ...callbacks, title: TITLE, url: CHECKOUT_URL })

    expect(callbacks.onUnavailable).toHaveBeenCalledOnce()
    expect(overlayFrame()).toBeNull()
  })
})
