import type { JSX } from "react"

import { QueryClient } from "@tanstack/react-query"
import { screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { IntlProvider } from "use-intl/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { licenseRow } from "~/src/modules/license/__test__/fixtures/license-row"
import { LICENSE_KEY_WAIT_MS, LICENSE_QUERY_KEYS, LICENSE_STATUS, LICENSE_TIER } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"
import { currentLicenseQuery } from "~/src/modules/license/use-cases/get-current-license"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { controlTimers, passTime } from "~/src/lib/testing/lib/clock"
import { renderWithRouter } from "~/src/lib/testing/lib/render"

import { LicenseCard } from "~/src/presentation/components/custom/app/license/license-card"
import { LicenseCommands } from "~/src/presentation/components/custom/app/license/license-commands"
import { LicenseDetails } from "~/src/presentation/components/custom/app/license/license-details"

import pricingMessages from "~/messages/en-US/components.custom.pricing.json"
import pagesLicenseMessages from "~/messages/en-US/pages.license.json"

const LICENSE_KEY = "SAASY-TEST-0000-0001"
const MASKED_KEY = "•••••-••••-••••-0001"

const currentLicenseMock = vi.hoisted(() => vi.fn<() => Promise<{ license: License["select"] | undefined }>>())
const licenseKeyMock = vi.hoisted(() => vi.fn<() => Promise<{ isPending: boolean; key?: string }>>())

vi.mock(import("~/src/modules/license/use-cases/get-current-license"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ...actual, licenseSetupQuery: { ...actual.licenseSetupQuery, queryFn: currentLicenseMock } }
})
vi.mock(import("~/src/modules/license/use-cases/get-current-license-key"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ...actual, licenseKeySetupQuery: { ...actual.licenseKeySetupQuery, queryFn: licenseKeyMock } }
})

const renderCard = ({
  isPending = false,
  key,
  license,
  ui,
}: {
  readonly isPending?: boolean
  readonly key?: string
  readonly license?: License["select"]
  readonly ui: JSX.Element
}) => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  queryClient.setQueryData(currentLicenseQuery.queryKey, { license })
  queryClient.setQueryData(LICENSE_QUERY_KEYS.KEY, { isPending, key })
  queryClient.setQueryData(getCurrentSessionQuery.queryKey, createAuthSessionFixture())

  return renderWithRouter({
    queryClient,
    ui: (
      <IntlProvider formats={I18N.FORMATS} locale="en-US" messages={getTestMessages("en-US")} timeZone="UTC">
        {ui}
      </IntlProvider>
    ),
  })
}

beforeEach(() => {
  currentLicenseMock.mockReset().mockResolvedValue({ license: licenseRow() })
  licenseKeyMock.mockReset().mockResolvedValue({ isPending: false, key: LICENSE_KEY })
})

afterEach(() => {
  vi.useRealTimers()
})

describe("licence cards", () => {
  it.each([
    ["license card", LicenseCard],
    ["license details", LicenseDetails],
    ["license commands", LicenseCommands],
  ] as const)("renders no %s for an account without a license", (_, Card) => {
    const { container } = renderCard({ ui: <Card /> })

    expect(container).toBeEmptyDOMElement()
  })

  it("hides every character of the key but the last four until the holder shows it", async () => {
    renderCard({ key: LICENSE_KEY, license: licenseRow(), ui: <LicenseCard /> })
    const user = userEvent.setup({ delay: null })

    expect(screen.getByText(MASKED_KEY)).toBeVisible()
    expect(screen.queryByText(LICENSE_KEY)).toBeNull()

    await user.click(screen.getByRole("button", { name: pagesLicenseMessages.reveal }))

    expect(screen.getByText(LICENSE_KEY)).toBeVisible()

    await user.click(screen.getByRole("button", { name: pagesLicenseMessages.reveal }))

    expect(screen.getByText(MASKED_KEY)).toBeVisible()
  })

  it("names the tier and its machine limit beside the invoices", () => {
    renderCard({ key: LICENSE_KEY, license: licenseRow({ tier: LICENSE_TIER.CORE }), ui: <LicenseDetails /> })

    expect(screen.getByText(pagesLicenseMessages.details.limit)).toBeVisible()
    expect(screen.getByText(pricingMessages.tiers.core.name)).toBeVisible()
    expect(screen.getByRole("link", { name: pagesLicenseMessages.manage })).toBeVisible()
  })

  it("leaves the commands out of a refunded licence", () => {
    const { container } = renderCard({ isPending: true, license: licenseRow({ status: LICENSE_STATUS.REFUNDED }), ui: <LicenseCommands /> })

    expect(container).toBeEmptyDOMElement()
  })

  it("tells a buyer whose key has not arrived after the wait to check again or email support", async () => {
    licenseKeyMock.mockResolvedValue({ isPending: true })
    currentLicenseMock.mockResolvedValue({ license: licenseRow({ polarLicenseKeyId: null }) })
    controlTimers()
    renderCard({ isPending: true, license: licenseRow({ polarLicenseKeyId: null }), ui: <LicenseCard /> })

    await expect(screen.findByText(pagesLicenseMessages.pending)).resolves.toBeVisible()

    await passTime(LICENSE_KEY_WAIT_MS)

    await expect(screen.findByRole("button", { name: pagesLicenseMessages.keyDelayed.retry })).resolves.toBeVisible()
  })
})
