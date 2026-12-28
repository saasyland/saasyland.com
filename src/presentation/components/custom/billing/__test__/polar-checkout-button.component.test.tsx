import type { PropsWithChildren } from "react"

import { act, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { IntlProvider } from "use-intl/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import type { openCheckoutOverlay } from "~/src/integrations/polar/polar.checkout-overlay"
import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { createTestRouter, renderWithRouter } from "~/src/lib/testing/render/render"

import { PolarCheckoutButton } from "~/src/presentation/components/custom/billing/polar-checkout-button"

import checkoutButtonMessages from "~/messages/en-US/components.custom.checkout-button.json"
import errorsMessages from "~/messages/en-US/errors.json"
import { ROUTES } from "~/src/routes"

const CHECKOUT_ID = "4b1f1a63-6d4e-4c3f-9d8e-2f6a0b7c9d10"
const CHECKOUT_URL = "#polar-checkout"
const STARTER = "starter"
const TEAM = "team"
const BUY_STARTER = "Buy the starter kit"
const BUY_TEAM = "Subscribe to the team plan"
const OFFER_PATH = `${ROUTES.APP.INDEX}?plan=team`
const CHECKOUT_KEY = ["test", "startCheckout"]

const checkoutMock = vi.hoisted(() =>
  vi.fn<
    (input: { readonly locale: I18n["locale"]; readonly offer: string; readonly returnPath: string }) => Promise<{
      readonly checkoutId: string
      readonly url: string
    }>
  >(),
)
const paidMock = vi.hoisted(() => vi.fn<(checkoutId: string) => void>())
const overlayMock = vi.hoisted(() => vi.fn<typeof openCheckoutOverlay>())

vi.mock(import("~/src/integrations/polar/polar.checkout-overlay"), () => ({ openCheckoutOverlay: overlayMock }))

const OfferButton = ({ children, offer }: PropsWithChildren<{ readonly offer: string }>) => (
  <PolarCheckoutButton
    checkout={{ mutationFn: checkoutMock, mutationKey: CHECKOUT_KEY }}
    onPaid={paidMock}
    variables={(place) => ({ ...place, offer })}
  >
    {children}
  </PolarCheckoutButton>
)

const renderOffer = async () => {
  const router = createTestRouter({ path: OFFER_PATH })
  renderWithRouter({
    router,
    ui: (
      <IntlProvider
        formats={I18N.FORMATS}
        locale={I18N.SUPPORTED_LOCALE.EN_US}
        messages={getTestMessages(I18N.SUPPORTED_LOCALE.EN_US)}
        timeZone={I18N.DEFAULT_TIMEZONE}
      >
        <OfferButton offer={STARTER}>{BUY_STARTER}</OfferButton>
        <OfferButton offer={TEAM}>{BUY_TEAM}</OfferButton>
      </IntlProvider>
    ),
  })
  await act(() => router.load())

  return { router, user: userEvent.setup({ delay: null }) }
}

const pressBuy = async () => {
  const rendered = await renderOffer()
  await rendered.user.click(screen.getByRole("button", { name: BUY_STARTER }))

  return rendered
}

beforeEach(() => {
  checkoutMock.mockReset().mockResolvedValue({ checkoutId: CHECKOUT_ID, url: CHECKOUT_URL })
  paidMock.mockReset()
  overlayMock.mockReset().mockResolvedValue(undefined)
  vi.spyOn(toast, "error").mockReturnValue(0)
})

afterEach(() => {
  globalThis.history.replaceState({}, "", "/")
})

describe("starting a feature's Polar checkout", () => {
  it("adds the page's language and address to the feature's input and opens Polar's checkout over the page", async () => {
    await pressBuy()

    expect(checkoutMock).toHaveBeenCalledExactlyOnceWith(
      { locale: I18N.SUPPORTED_LOCALE.EN_US, offer: STARTER, returnPath: OFFER_PATH },
      expect.anything(),
    )

    await waitFor(() => {
      expect(overlayMock).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ title: checkoutButtonMessages.overlay, url: CHECKOUT_URL }),
      )
    })
  })

  it("keeps the button pending and the other offers off until Polar's checkout is open", async () => {
    const opened = Promise.withResolvers<undefined>()
    overlayMock.mockReturnValue(opened.promise)

    await pressBuy()

    await waitFor(() => {
      expect(overlayMock).toHaveBeenCalledOnce()
    })

    expect(screen.getByRole("button", { name: (name) => name.endsWith(checkoutButtonMessages.pending) })).toHaveAttribute(
      "aria-disabled",
      "true",
    )
    expect(screen.getByRole("button", { name: BUY_TEAM })).toBeDisabled()

    await act(async () => {
      opened.resolve(undefined)
      await opened.promise
    })

    await expect(screen.findByRole("button", { name: BUY_STARTER })).resolves.toBeEnabled()
    expect(screen.getByRole("button", { name: BUY_TEAM })).toBeEnabled()
  })

  it("says so when the checkout cannot start", async () => {
    checkoutMock.mockRejectedValue(new Error("Checkout unavailable"))

    await pressBuy()

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errorsMessages.codes.INTERNAL_ERROR)
    })

    expect(overlayMock).not.toHaveBeenCalled()
    expect(screen.getByRole("button", { name: BUY_STARTER })).toBeEnabled()
  })
})

describe("leaving Polar's checkout", () => {
  it("gives the focus back to the button when the buyer closes the checkout without paying", async () => {
    overlayMock.mockImplementation(({ onClose }) => {
      screen.getByRole("button", { name: BUY_TEAM }).focus()
      onClose()

      return Promise.resolve()
    })

    const { router } = await pressBuy()

    await waitFor(() => {
      expect(screen.getByRole("button", { name: BUY_STARTER })).toHaveFocus()
    })

    expect(router.state.location.href).toBe(OFFER_PATH)
    expect(paidMock).not.toHaveBeenCalled()
  })

  it("hands the paid checkout to the feature", async () => {
    overlayMock.mockImplementation(({ onPaid }) => {
      onPaid()

      return Promise.resolve()
    })

    await pressBuy()

    await waitFor(() => {
      expect(paidMock).toHaveBeenCalledExactlyOnceWith(CHECKOUT_ID)
    })
  })

  it("goes to Polar's checkout page when the checkout cannot open over the page", async () => {
    overlayMock.mockImplementation(({ onUnavailable }) => {
      onUnavailable()

      return Promise.resolve()
    })

    await pressBuy()

    await waitFor(() => {
      expect(globalThis.location.hash).toBe(CHECKOUT_URL)
    })
  })
})
