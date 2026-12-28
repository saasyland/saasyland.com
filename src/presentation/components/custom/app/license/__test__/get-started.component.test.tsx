import { QueryClient, defaultScheduler, notifyManager } from "@tanstack/react-query"
import { act, fireEvent, screen, within } from "@testing-library/react"
import { IntlProvider } from "use-intl/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { formattedText, getTestMessages, nameMatching } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { CLI } from "~/src/modules/_core/constants/cli"
import { LICENSE } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"
import { currentLicenseQuery } from "~/src/modules/license/use-cases/get-current-license"
import { currentLicenseKeyQuery } from "~/src/modules/license/use-cases/get-current-license-key"
import { type getCurrentSession, getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { present } from "~/src/lib/testing/lib/present"
import { renderWithRouter } from "~/src/lib/testing/render/render"

import { GetStarted } from "~/src/presentation/components/custom/app/license/get-started"

import pricingMessages from "~/messages/en-US/components.custom.pricing.json"
import pagesLicenseMessages from "~/messages/en-US/pages.license.json"
import { ROUTES } from "~/src/routes"

const LICENSE_KEY = "SAASY-TEST-KEY-0001"
const { copy, setup } = pagesLicenseMessages

const currentLicenseMock = vi.hoisted(() => vi.fn<() => Promise<{ license: License["select"] | undefined }>>())
const licenseKeyMock = vi.hoisted(() => vi.fn<() => Promise<{ isPending: boolean; key?: string }>>())
const sessionRequest = vi.hoisted(() => vi.fn<typeof getCurrentSession>())
const writeText = vi.fn<(value: string) => Promise<void>>()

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

const confirmedSession = createAuthSessionFixture()

const unconfirmedSession = createAuthSessionFixture({ emailVerified: false })

const NO_KEY = { isPending: false }
const PENDING_KEY = { isPending: true }

const license = (fields: Partial<License["select"]> = {}): License["select"] => ({
  activatedAt: null,
  createdAt: new Date("2026-11-13T10:00:00Z"),
  deliveredAt: null,
  id: "license-1",
  key: LICENSE_KEY,
  lessonOpenedAt: null,
  openedLessonId: null,
  polarCustomerId: "customer-1",
  polarLicenseKeyId: "polar-license-1",
  polarOrderId: "order-1",
  purchaseCreatedAt: new Date("2026-11-13T10:00:00Z"),
  status: LICENSE.STATUS.ACTIVE,
  tier: LICENSE.TIER.COMPLETE,
  updatedAt: new Date("2026-11-13T10:00:00Z"),
  userId: "user-1",
  withdrawalConsentAt: null,
  ...fields,
})

const renderChecklist = ({
  includesKey = true,
  licenseKey = { isPending: false, key: LICENSE_KEY },
  owned,
  session = confirmedSession,
}: {
  readonly includesKey?: boolean
  readonly licenseKey?: { readonly isPending: boolean; readonly key?: string }
  readonly owned: License["select"] | undefined
  readonly session?: typeof confirmedSession
}) => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  queryClient.setQueryData(currentLicenseQuery.queryKey, { license: owned })
  queryClient.setQueryData(currentLicenseKeyQuery.queryKey, licenseKey)
  queryClient.setQueryData(getCurrentSessionQuery.queryKey, session)

  return renderWithRouter({
    queryClient,
    ui: (
      <IntlProvider
        locale={I18N.SUPPORTED_LOCALE.EN_US}
        messages={getTestMessages(I18N.SUPPORTED_LOCALE.EN_US)}
        timeZone={I18N.DEFAULT_TIMEZONE}
      >
        <GetStarted includesKey={includesKey} />
      </IntlProvider>
    ),
  })
}

const advance = async (milliseconds: number): Promise<void> => {
  await act(() => vi.advanceTimersByTimeAsync(milliseconds))
}

const checklist = () => screen.getByRole("region", { name: setup.title })

const stepStates = () =>
  within(checklist())
    .getAllByRole("listitem")
    .map((item) => Boolean(within(item).queryByText(setup.done)))

const stepMarkers = () =>
  within(checklist())
    .getAllByRole("listitem")
    .map((item) => present(item.firstElementChild).textContent)

const stepPositions = () =>
  within(checklist())
    .getAllByText(/^Step\s/u)
    .map((position) => position.textContent.replaceAll(/\s+/gu, " ").trim())

beforeEach(() => {
  vi.useFakeTimers()
  notifyManager.setScheduler(queueMicrotask)
  vi.stubGlobal("navigator", { clipboard: { writeText } })
  writeText.mockReset().mockResolvedValue(undefined)
  currentLicenseMock.mockReset()
  licenseKeyMock.mockReset().mockResolvedValue({ isPending: false, key: LICENSE_KEY })
  sessionRequest.mockReset().mockResolvedValue(confirmedSession)
})

afterEach(() => {
  notifyManager.setScheduler(defaultScheduler)
})

describe("the steps from a licence to a first project", () => {
  it("leaves the key out where the page shows it already, and numbers the commands after the purchase", () => {
    renderChecklist({ includesKey: false, owned: license(), session: confirmedSession })

    expect(stepStates()).toStrictEqual([true, false, false])
    expect(screen.getByRole("progressbar", { name: nameMatching("1 of 3 done") })).toHaveAttribute("aria-valuenow", "1")
    expect(screen.queryByText(LICENSE_KEY)).toBeNull()
    expect(stepMarkers()).toStrictEqual(["", "2", "3"])
    expect(stepPositions()).toStrictEqual(["Step 1 of 3:", "Step 2 of 3:", "Step 3 of 3:"])
  })

  it("numbers every step by its place among the steps it counts, and keeps the numbers when a later step is done first", () => {
    const positions = ["Step 1 of 4:", "Step 2 of 4:", "Step 3 of 4:", "Step 4 of 4:"]
    const { unmount } = renderChecklist({ owned: license() })

    expect(stepMarkers()).toStrictEqual(["", "2", "3", "4"])
    expect(stepPositions()).toStrictEqual(positions)

    unmount()
    renderChecklist({ owned: license({ deliveredAt: new Date("2026-11-13T10:07:00Z") }) })

    expect(stepStates()).toStrictEqual([true, false, false, true])
    expect(stepMarkers()).toStrictEqual(["", "2", "3", ""])
    expect(stepPositions()).toStrictEqual(positions)
  })

  it("marks the purchase done and lists the key and the commands that activate it and generate a project, each to copy", () => {
    renderChecklist({ owned: license() })

    expect(
      within(checklist()).getByText(
        formattedText({ message: setup.steps.purchase, values: { tier: pricingMessages.tiers.complete.name } }),
      ),
    ).toBeVisible()
    expect(screen.getByRole("progressbar", { name: nameMatching("1 of 4 done") })).toHaveAttribute("aria-valuenow", "1")
    expect(stepStates()).toStrictEqual([true, false, false, false])
    expect(screen.getByText(LICENSE_KEY)).toBeVisible()
    expect(screen.getByRole("button", { name: copy.key })).toBeEnabled()

    for (const { command } of CLI.SETUP_LINES) {
      expect(screen.getByText(command)).toBeVisible()
      expect(screen.getByRole("button", { name: formattedText({ message: copy.command, values: { command } }) })).toBeEnabled()
    }

    expect(within(checklist()).getByRole("link", { name: "Refund Policy" })).toHaveAttribute("href", ROUTES.REFUNDS)
  })

  it("ticks the key once it is copied, then each command once the licence server records it, and stops checking", async () => {
    currentLicenseMock.mockResolvedValue({ license: license() })
    renderChecklist({ owned: license() })

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: copy.key }))
      await Promise.resolve()
    })

    expect(writeText).toHaveBeenCalledExactlyOnceWith(LICENSE_KEY)
    expect(stepStates()).toStrictEqual([true, true, false, false])

    currentLicenseMock.mockResolvedValue({ license: license({ activatedAt: new Date("2026-11-13T10:05:00Z") }) })
    await advance(LICENSE.POLL_MS.SETUP)

    expect(stepStates()).toStrictEqual([true, true, true, false])

    const done = license({ activatedAt: new Date("2026-11-13T10:05:00Z"), deliveredAt: new Date("2026-11-13T10:07:00Z") })
    currentLicenseMock.mockResolvedValue({ license: done })
    await advance(LICENSE.POLL_MS.SETUP)

    expect(stepStates()).toStrictEqual([true, true, true, true])
    expect(screen.getByRole("progressbar", { name: nameMatching("4 of 4 done") })).toHaveAttribute("aria-valuenow", "4")

    const calls = currentLicenseMock.mock.calls.length
    const keyCalls = licenseKeyMock.mock.calls.length
    await advance(LICENSE.POLL_MS.SETUP * 2)

    expect(currentLicenseMock).toHaveBeenCalledTimes(calls)
    expect(licenseKeyMock).toHaveBeenCalledTimes(keyCalls)
  })

  it("says the key is on its way and shows it as soon as it is issued", async () => {
    const pending = license({ key: null, polarLicenseKeyId: null })
    currentLicenseMock.mockResolvedValue({ license: pending })
    licenseKeyMock.mockResolvedValue(PENDING_KEY)
    renderChecklist({ licenseKey: PENDING_KEY, owned: pending })

    expect(within(checklist()).getByText(setup.steps.key.pending)).toBeVisible()
    expect(screen.queryByRole("button", { name: copy.key })).toBeNull()

    currentLicenseMock.mockResolvedValue({ license: license() })
    licenseKeyMock.mockResolvedValue({ isPending: false, key: LICENSE_KEY })
    await advance(LICENSE.POLL_MS.KEY)

    expect(screen.getByText(LICENSE_KEY)).toBeVisible()
    expect(screen.getByRole("button", { name: copy.key })).toBeEnabled()
  })

  it("stops waiting for a key that does not arrive and offers to check again", async () => {
    const pending = license({ key: null, polarLicenseKeyId: null })
    currentLicenseMock.mockResolvedValue({ license: pending })
    licenseKeyMock.mockResolvedValue(PENDING_KEY)
    renderChecklist({ licenseKey: PENDING_KEY, owned: pending })

    await advance(LICENSE.KEY.WAIT_MS)

    expect(within(checklist()).getByRole("button", { name: pagesLicenseMessages.keyDelayed.retry })).toBeVisible()
    expect(within(checklist()).queryByText(setup.steps.key.pending)).toBeNull()
  })

  it("asks for the confirmed email in the key's step, without the key, while the commands stay listed", () => {
    renderChecklist({ licenseKey: NO_KEY, owned: license(), session: unconfirmedSession })

    const keyStep = present(within(checklist()).getAllByRole("listitem")[1])

    expect(within(keyStep).getByText(confirmedSession.user.email, { selector: "p > strong" })).toBeVisible()
    expect(
      within(keyStep).getByText((_, element) => present(element).textContent.startsWith("Your key appears here"), { selector: "p" }),
    ).toBeVisible()
    expect(screen.queryByText(LICENSE_KEY)).toBeNull()
    expect(screen.queryByRole("button", { name: copy.key })).toBeNull()
    expect(stepStates()).toStrictEqual([true, false, false, false])

    for (const { command } of CLI.SETUP_LINES) {
      expect(screen.getByRole("button", { name: formattedText({ message: copy.command, values: { command } }) })).toBeEnabled()
    }
  })

  it.each([LICENSE.STATUS.REFUNDED, LICENSE.STATUS.REVOKED])("shows nothing for a %s licence", (status) => {
    const { container } = renderChecklist({ owned: license({ status }) })

    expect(container).toBeEmptyDOMElement()
  })

  it("shows nothing to an account without a licence", () => {
    const { container } = renderChecklist({ licenseKey: NO_KEY, owned: undefined })

    expect(container).toBeEmptyDOMElement()
  })
})
