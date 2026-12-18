import { QueryClient } from "@tanstack/react-query"
import { screen } from "@testing-library/react"
import { IntlProvider } from "use-intl/react"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { JSON_NULL } from "~/src/platform/testing/lib/json-null"
import { createTestRouter, renderWithRouter } from "~/src/platform/testing/lib/render"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { LICENSE_STATUS, LICENSE_TIER } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"
import { currentLicenseQuery } from "~/src/modules/license/use-cases/get-current-license"
import type { getCurrentLicenseActivations } from "~/src/modules/license/use-cases/get-current-license-activations"

import { MARKETING_SECTION_IDS } from "~/src/data/navigation.constants"

import { LicenseSummary, loadLicenseSummary } from "~/src/presentation/components/custom/app/license-summary"

import pricingMessages from "~/messages/en-US/components.custom.pricing.json"
import licenseMessages from "~/messages/en-US/pages.license.json"
import { ROUTES } from "~/src/routes"

const activationsMock = vi.hoisted(() => vi.fn<() => ReturnType<typeof getCurrentLicenseActivations>>())

vi.mock(import("~/src/modules/license/use-cases/get-current-license-activations"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ...actual, licenseActivationsQuery: (input) => ({ ...actual.licenseActivationsQuery(input), queryFn: activationsMock }) }
})

const { summary, statusCard } = licenseMessages
const LIMIT = 5

const machine = (id: string) => ({
  created_at: "2026-09-08T10:00:00.000Z",
  id,
  label: id,
  license_key_id: "key-1",
  meta: {},
  modified_at: JSON_NULL,
})

const licenseOf = (overrides: Partial<Pick<License["select"], "polarLicenseKeyId" | "status">> = {}) => ({
  activatedAt: JSON_NULL,
  createdAt: new Date("2026-11-20T09:00:00.000Z"),
  deliveredAt: JSON_NULL,
  id: "license-1",
  lessonOpenedAt: JSON_NULL,
  openedLessonId: JSON_NULL,
  polarCustomerId: "customer-1",
  polarLicenseKeyId: "key-1",
  polarOrderId: "order-1",
  purchaseCreatedAt: new Date("2026-11-20T09:00:00.000Z"),
  status: LICENSE_STATUS.ACTIVE,
  tier: LICENSE_TIER.COMPLETE,
  updatedAt: new Date("2026-11-20T09:00:00.000Z"),
  userId: "user-1",
  withdrawalConsentAt: JSON_NULL,
  ...overrides,
})

const renderSummary = (license: ReturnType<typeof licenseOf> | undefined) => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  queryClient.setQueryData(currentLicenseQuery.queryKey, { license })

  return renderWithRouter({
    queryClient,
    router: createTestRouter({ path: ROUTES.APP.INDEX }),
    ui: (
      <IntlProvider formats={I18N.FORMATS} locale="en-US" messages={getTestMessages("en-US")} timeZone={I18N.DEFAULT_TIMEZONE}>
        <LicenseSummary />
      </IntlProvider>
    ),
  })
}

beforeEach(() => {
  activationsMock.mockReset().mockResolvedValue({ activations: [machine("laptop"), machine("ci")], limitActivations: LIMIT })
})

describe("licence summary", () => {
  it("shows the tier, its status and the machines in use of the limit, with a link to the licence page", async () => {
    renderSummary(licenseOf())

    expect(screen.getByRole("heading", { level: 2, name: summary.title })).toBeVisible()
    expect(screen.getByText(pricingMessages.tiers.complete.name)).toBeVisible()
    expect(screen.getByText(statusCard.active)).toBeVisible()
    expect(await screen.findByRole("progressbar", { name: summary.machines })).toHaveAttribute("aria-valuenow", "2")
    expect(screen.getByText(`2 of ${String(LIMIT)}`)).toBeVisible()
    expect(screen.getByRole("link", { name: statusCard.action })).toHaveAttribute("href", ROUTES.APP.LICENSE)
  })

  it("says how many machines use a licence without a limit, and when Polar cannot say", async () => {
    activationsMock.mockResolvedValueOnce({ activations: [machine("laptop")], limitActivations: JSON_NULL })
    const { unmount } = renderSummary(licenseOf())
    expect(await screen.findByText(/^1\smachine in use, no limit$/u)).toBeVisible()
    unmount()

    activationsMock.mockResolvedValueOnce({ activations: [], limitActivations: LIMIT, unavailable: true })
    renderSummary(licenseOf())
    expect(await screen.findByText(summary.machinesUnavailable)).toBeVisible()
  })

  it("says a key is being issued and names a refunded licence", () => {
    const { unmount } = renderSummary(licenseOf({ polarLicenseKeyId: JSON_NULL }))
    expect(screen.getByText(statusCard.pending)).toBeVisible()
    expect(screen.getByText(licenseMessages.pending)).toBeVisible()
    unmount()

    renderSummary(licenseOf({ status: LICENSE_STATUS.REFUNDED }))
    expect(screen.getByText(statusCard.refunded)).toBeVisible()
    expect(screen.getByText(licenseMessages.refunded)).toBeVisible()
    expect(activationsMock).not.toHaveBeenCalled()
  })

  it("points an account without a licence to the pricing", () => {
    renderSummary(undefined)

    expect(screen.getByRole("heading", { level: 2, name: summary.none.title })).toBeVisible()
    expect(screen.getByRole("link", { name: summary.none.action })).toHaveAttribute(
      "href",
      `${ROUTES.HOME}#${MARKETING_SECTION_IDS.PRICING}`,
    )
  })

  it("loads the licence and starts loading the machines only once a key is issued", async () => {
    const queryClient = new QueryClient()
    const query = vi.spyOn(queryClient, "query")
    queryClient.setQueryData(currentLicenseQuery.queryKey, { license: licenseOf({ polarLicenseKeyId: JSON_NULL }) })
    await loadLicenseSummary({ queryClient })
    expect(query).toHaveBeenCalledOnce()

    queryClient.setQueryData(currentLicenseQuery.queryKey, { license: licenseOf() })
    await loadLicenseSummary({ queryClient })
    expect(query).toHaveBeenCalledTimes(3)
  })
})
