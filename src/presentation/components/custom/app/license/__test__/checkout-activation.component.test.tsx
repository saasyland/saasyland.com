import { QueryClient, defaultScheduler, notifyManager } from "@tanstack/react-query"
import { act, fireEvent, screen } from "@testing-library/react"
import { IntlProvider } from "use-intl/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { formattedText, getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { LICENSE } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"
import { currentLicenseQuery } from "~/src/modules/license/use-cases/get-current-license"
import { currentLicenseKeyQuery } from "~/src/modules/license/use-cases/get-current-license-key"
import { type getCurrentSession, getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { createTestRouter, renderWithRouter } from "~/src/lib/testing/render/render"

import { CheckoutActivation } from "~/src/presentation/components/custom/app/license/checkout-activation"

import pricingMessages from "~/messages/en-US/components.custom.pricing.json"
import pagesLicenseMessages from "~/messages/en-US/pages.license.json"
import { CONTACT_EMAIL } from "~/src/presentation/branding"

const CHECKOUT_ID = "4b1f1a63-6d4e-4c3f-9d8e-2f6a0b7c9d10"
const { activation } = pagesLicenseMessages

const currentLicenseMock = vi.hoisted(() => vi.fn<() => Promise<{ license: License["select"] | undefined }>>())
const licenseKeyMock = vi.hoisted(() => vi.fn<() => Promise<{ isPending: boolean; key?: string }>>())
const sessionRequest = vi.hoisted(() => vi.fn<typeof getCurrentSession>())
const stopConfettiMock = vi.hoisted(() => vi.fn<() => void>())
const triggerConfettiMock = vi.hoisted(() => vi.fn<() => () => void>())

vi.mock(import("~/src/modules/license/use-cases/get-current-license"), async (importOriginal) => {
  const actual = await importOriginal()

  return {
    ...actual,
    currentLicenseQuery: { ...actual.currentLicenseQuery, queryFn: currentLicenseMock },
    licenseSetupQuery: { ...actual.licenseSetupQuery, queryFn: currentLicenseMock },
  }
})
vi.mock(import("~/src/modules/license/use-cases/get-current-license-key"), async (importOriginal) => {
  const actual = await importOriginal()

  return {
    ...actual,
    currentLicenseKeyQuery: { ...actual.currentLicenseKeyQuery, queryFn: licenseKeyMock },
    licenseKeySetupQuery: { ...actual.licenseKeySetupQuery, queryFn: licenseKeyMock },
  }
})
vi.mock(import("~/src/modules/session/use-cases/get-current-session"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ...actual, getCurrentSessionQuery: { ...actual.getCurrentSessionQuery, queryFn: sessionRequest } }
})
vi.mock(import("~/src/lib/browser/confetti"), () => ({ triggerConfetti: triggerConfettiMock }))

const session = createAuthSessionFixture()

const grantedLicense: License["select"] = {
  activatedAt: null,
  createdAt: new Date("2026-11-13T10:00:00Z"),
  deliveredAt: null,
  id: "license-1",
  key: null,
  lessonOpenedAt: null,
  openedLessonId: null,
  polarCustomerId: "customer-1",
  polarLicenseKeyId: null,
  polarOrderId: "order-1",
  purchaseCreatedAt: new Date("2026-11-13T10:00:00Z"),
  status: LICENSE.STATUS.ACTIVE,
  tier: LICENSE.TIER.COMPLETE,
  updatedAt: new Date("2026-11-13T10:00:00Z"),
  userId: "user-1",
  withdrawalConsentAt: null,
}

const NOW = new Date("2026-11-13T10:00:00Z")
const SERVER_CLOCK_AHEAD_MS = 300_000

const renderActivation = ({
  search = { tier: LICENSE.TIER.COMPLETE },
  serverReadAt = NOW.getTime(),
}: {
  readonly search?: Readonly<Record<string, string>>
  readonly serverReadAt?: number
} = {}) => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  queryClient.setQueryData(currentLicenseQuery.queryKey, { license: undefined }, { updatedAt: serverReadAt })
  queryClient.setQueryData(currentLicenseKeyQuery.queryKey, { isPending: false })
  queryClient.setQueryData(getCurrentSessionQuery.queryKey, session)

  return renderWithRouter({
    queryClient,
    router: createTestRouter({ path: `/app?${new URLSearchParams({ checkoutId: CHECKOUT_ID, ...search }).toString()}` }),
    ui: (
      <IntlProvider
        locale={I18N.SUPPORTED_LOCALE.EN_US}
        messages={getTestMessages(I18N.SUPPORTED_LOCALE.EN_US)}
        timeZone={I18N.DEFAULT_TIMEZONE}
      >
        <CheckoutActivation />
      </IntlProvider>
    ),
  })
}

const advance = async (milliseconds: number): Promise<void> => {
  await act(() => vi.advanceTimersByTimeAsync(milliseconds))
}

beforeEach(() => {
  vi.useFakeTimers({ now: NOW })
  notifyManager.setScheduler(queueMicrotask)
  currentLicenseMock.mockReset().mockResolvedValue({ license: undefined })
  licenseKeyMock.mockReset().mockResolvedValue({ isPending: true })
  sessionRequest.mockReset().mockResolvedValue(session)
  stopConfettiMock.mockReset()
  triggerConfettiMock.mockReset().mockReturnValue(stopConfettiMock)
})

afterEach(() => {
  notifyManager.setScheduler(defaultScheduler)
})

describe("checkout activation", () => {
  it("polls the license until the payment webhook grants it, then celebrates once and shows the first steps", async () => {
    renderActivation()

    expect(screen.getByRole("status")).toHaveTextContent(activation.activating.body)

    await advance(LICENSE.POLL_MS.ACTIVATION)

    expect(currentLicenseMock).toHaveBeenCalledOnce()
    expect(triggerConfettiMock).not.toHaveBeenCalled()

    currentLicenseMock.mockResolvedValue({ license: grantedLicense })
    await advance(LICENSE.POLL_MS.ACTIVATION)

    expect(screen.getByRole("heading", { name: activation.active.title })).toBeVisible()
    expect(
      screen.getByText(formattedText({ message: activation.active.body, values: { tier: pricingMessages.tiers.complete.name } })),
    ).toBeVisible()
    expect(screen.queryByRole("link", { name: activation.active.continue })).toBeNull()
    expect(screen.getByRole("region", { name: pagesLicenseMessages.setup.title })).toBeVisible()
    expect(triggerConfettiMock).toHaveBeenCalledOnce()

    currentLicenseMock.mockResolvedValue({
      license: { ...grantedLicense, activatedAt: NOW, deliveredAt: NOW, key: "SAASY-KEY", polarLicenseKeyId: "key-1" },
    })
    licenseKeyMock.mockResolvedValue({ isPending: false, key: "SAASY-KEY" })
    await advance(LICENSE.ACTIVATION_TIMEOUT_MS)
    const polls = currentLicenseMock.mock.calls.length
    await advance(LICENSE.ACTIVATION_TIMEOUT_MS)

    expect(currentLicenseMock).toHaveBeenCalledTimes(polls)
    expect(triggerConfettiMock).toHaveBeenCalledOnce()
  })

  it("stops the confetti when the buyer leaves the page", async () => {
    currentLicenseMock.mockResolvedValue({ license: grantedLicense })
    const { unmount } = renderActivation()
    await advance(LICENSE.POLL_MS.ACTIVATION)

    expect(triggerConfettiMock).toHaveBeenCalledOnce()
    expect(stopConfettiMock).not.toHaveBeenCalled()

    unmount()

    expect(stopConfettiMock).toHaveBeenCalledOnce()
    expect(triggerConfettiMock).toHaveBeenCalledOnce()
  })

  it("keeps waiting after an upgrade until the licence reaches the tier being bought, never thanking the buyer for the old one", async () => {
    const thanks = (tier: keyof typeof pricingMessages.tiers) =>
      formattedText({ message: activation.active.body, values: { tier: pricingMessages.tiers[tier].name } })
    currentLicenseMock.mockResolvedValue({ license: { ...grantedLicense, tier: LICENSE.TIER.CORE } })
    renderActivation({ search: { tier: LICENSE.TIER.COMPLETE } })

    await advance(LICENSE.POLL_MS.ACTIVATION)
    await advance(LICENSE.POLL_MS.ACTIVATION)

    expect(screen.getByRole("status")).toHaveTextContent(activation.activating.body)
    expect(screen.queryByText(thanks(LICENSE.TIER.CORE))).toBeNull()
    expect(triggerConfettiMock).not.toHaveBeenCalled()

    currentLicenseMock.mockResolvedValue({ license: grantedLicense })
    await advance(LICENSE.POLL_MS.ACTIVATION)

    expect(screen.getByRole("heading", { name: activation.active.title })).toBeVisible()
    expect(screen.getByText(thanks(LICENSE.TIER.COMPLETE))).toBeVisible()
    expect(triggerConfettiMock).toHaveBeenCalledOnce()
  })

  it("confirms a return that names no tier as soon as the licence is active", async () => {
    currentLicenseMock.mockResolvedValue({ license: { ...grantedLicense, tier: LICENSE.TIER.CORE } })
    renderActivation({ search: {} })

    await advance(LICENSE.POLL_MS.ACTIVATION)

    expect(
      screen.getByText(formattedText({ message: activation.active.body, values: { tier: pricingMessages.tiers.core.name } })),
    ).toBeVisible()
  })

  it("offers the way back to the page the buyer came from once the licence is active", async () => {
    const lesson = "/courses/the-walkthrough/billing"
    renderActivation({ search: { redirect: lesson, tier: LICENSE.TIER.COMPLETE } })
    currentLicenseMock.mockResolvedValue({ license: grantedLicense })

    await advance(LICENSE.POLL_MS.ACTIVATION)

    expect(screen.getByRole("link", { name: activation.active.continue })).toHaveAttribute("href", lesson)
  })

  it("stops polling after the timeout and tells the buyer how to get help", async () => {
    renderActivation()

    await advance(LICENSE.ACTIVATION_TIMEOUT_MS)

    expect(screen.getByRole("heading", { name: activation.delayed.title })).toBeVisible()
    expect(screen.getByRole("link", { name: CONTACT_EMAIL })).toHaveAttribute("href", `mailto:${CONTACT_EMAIL}`)
    expect(screen.getByText(CHECKOUT_ID)).toBeVisible()

    const polls = currentLicenseMock.mock.calls.length

    expect(polls).toBe(LICENSE.ACTIVATION_TIMEOUT_MS / LICENSE.POLL_MS.ACTIVATION)

    await advance(LICENSE.ACTIVATION_TIMEOUT_MS)

    expect(currentLicenseMock).toHaveBeenCalledTimes(polls)
  })

  it("waits the whole timeout on the browser's own timer when the server's clock runs ahead of it", async () => {
    renderActivation({ serverReadAt: NOW.getTime() + SERVER_CLOCK_AHEAD_MS })

    expect(screen.getByRole("status")).toHaveTextContent(activation.activating.body)

    await advance(LICENSE.ACTIVATION_TIMEOUT_MS - LICENSE.POLL_MS.ACTIVATION)

    expect(screen.getByRole("status")).toHaveTextContent(activation.activating.body)

    await advance(LICENSE.POLL_MS.ACTIVATION)

    expect(screen.getByRole("heading", { name: activation.delayed.title })).toBeVisible()
  })

  it("checks again on request and shows the license once it has arrived", async () => {
    renderActivation()
    await advance(LICENSE.ACTIVATION_TIMEOUT_MS)
    const check = Promise.withResolvers<{ license: License["select"] }>()
    currentLicenseMock.mockReturnValue(check.promise)

    act(() => {
      fireEvent.click(screen.getByRole("button", { name: activation.delayed.retry }))
    })
    await advance(0)

    expect(screen.getByRole("button", { name: (name) => name.endsWith(activation.delayed.retry) })).toBeDisabled()

    await act(async () => {
      check.resolve({ license: grantedLicense })
      await check.promise
    })

    expect(screen.getByRole("heading", { name: activation.active.title })).toBeVisible()
  })
})
