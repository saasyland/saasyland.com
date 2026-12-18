import type { PolarEmbedCheckout } from "@polar-sh/checkout/embed"

import { CHECKOUT_OVERLAY_GRACE_MS } from "~/src/modules/order/order.constants"

type CheckoutTheme = NonNullable<NonNullable<Parameters<typeof PolarEmbedCheckout.create>[1]>["theme"]>

const CHECKOUT_THEME = { DARK: "dark", LIGHT: "light" } as const satisfies Record<string, CheckoutTheme>

interface CheckoutOutcome {
  readonly onClose: () => void
  readonly onPaid: () => void
}

interface CheckoutOverlay extends CheckoutOutcome {
  readonly onUnavailable: () => void
  readonly title: string
  readonly url: string
}

const siteTheme = (): CheckoutTheme =>
  document.documentElement.classList.contains(CHECKOUT_THEME.DARK) ? CHECKOUT_THEME.DARK : CHECKOUT_THEME.LIGHT

const checkoutFrame = (url: string): HTMLIFrameElement | undefined => {
  const { origin, pathname } = new URL(url)

  return [...document.querySelectorAll("iframe")].find(({ src }) => src.startsWith(`${origin}${pathname}?`))
}

const watchForRefusal = ({ frame, onRefused }: { readonly frame: HTMLIFrameElement; readonly onRefused: () => void }): AbortController => {
  const watching = new AbortController()

  frame.addEventListener(
    "load",
    () => {
      const grace = globalThis.setTimeout(onRefused, CHECKOUT_OVERLAY_GRACE_MS)
      watching.signal.addEventListener("abort", () => {
        globalThis.clearTimeout(grace)
      })
    },
    { once: true, signal: watching.signal },
  )

  return watching
}

const isolate = (frame: HTMLIFrameElement): (() => void) => {
  const background = [...document.body.children].filter((element) => element !== frame && !element.hasAttribute("aria-hidden"))
  const keepFocus = ({ target }: FocusEvent): void => {
    if (target !== frame) {
      frame.focus()
    }
  }

  for (const element of background) {
    element.setAttribute("aria-hidden", "true")
  }

  document.addEventListener("focusin", keepFocus)

  return () => {
    document.removeEventListener("focusin", keepFocus)
    for (const element of background) {
      element.removeAttribute("aria-hidden")
    }
  }
}

const follow = ({
  checkout,
  checkoutOutcome: { onClose, onPaid },
  frame,
}: {
  readonly checkout: PolarEmbedCheckout
  readonly checkoutOutcome: CheckoutOutcome
  readonly frame: HTMLIFrameElement
}): void => {
  const restore = isolate(frame)
  let isConfirmed = false

  const finish = ({ event, isPaid }: { readonly event: Event; readonly isPaid: boolean }): void => {
    event.preventDefault()
    checkout.close()
    restore()

    if (isPaid) {
      onPaid()

      return
    }

    onClose()
  }

  checkout.addEventListener("confirmed", () => {
    isConfirmed = true
  })
  checkout.addEventListener("close", (event) => {
    finish({ event, isPaid: isConfirmed })
  })
  checkout.addEventListener("success", (event) => {
    finish({ event, isPaid: true })
  })
  frame.focus()
}

const showOverlay = async ({ onUnavailable, title, url, ...outcome }: CheckoutOverlay): Promise<void> => {
  const { PolarEmbedCheckout } = await import("@polar-sh/checkout/embed")
  const opening = PolarEmbedCheckout.create(url, { theme: siteTheme() })
  const frame = checkoutFrame(url)

  if (frame === undefined) {
    throw new Error(`Polar's script showed no frame for ${url}`)
  }

  frame.title = title
  const watching = watchForRefusal({ frame, onRefused: onUnavailable })
  const checkout = await opening
  watching.abort()
  follow({ checkout, checkoutOutcome: outcome, frame })
}

export const openCheckoutOverlay = async (overlay: CheckoutOverlay): Promise<void> => {
  try {
    await showOverlay(overlay)
  } catch {
    overlay.onUnavailable()
  }
}
