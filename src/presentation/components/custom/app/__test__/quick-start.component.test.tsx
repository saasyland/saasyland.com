import { QueryClient } from "@tanstack/react-query"
import { act, screen } from "@testing-library/react"
import { IntlProvider } from "use-intl/react"
import { describe, expect, it } from "vite-plus/test"

import { JSON_NULL } from "~/src/platform/testing/lib/json-null"
import { createTestRouter, renderWithRouter } from "~/src/platform/testing/lib/render"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { LICENSE_STATUS, LICENSE_TIER } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"
import { currentLicenseQuery } from "~/src/modules/license/use-cases/get-current-license"

import { CLI_SETUP_LINES } from "~/src/data/cli"
import { LICENSE_SETUP_ID } from "~/src/data/license"

import { QuickStart } from "~/src/presentation/components/custom/app/quick-start"

import licenseMessages from "~/messages/en-US/pages.license.json"
import { ROUTES } from "~/src/routes"

const [ACTIVATE_LINE, INIT_LINE] = CLI_SETUP_LINES
const { quickStart } = licenseMessages
const AT = new Date("2026-11-20T09:00:00.000Z")
const CHECKOUT_ID = "0f3c2b1a-1234-4abc-8def-0123456789ab"

const licenseOf = (overrides: Partial<Pick<License["select"], "activatedAt" | "deliveredAt" | "status">> = {}) => ({
  activatedAt: JSON_NULL,
  createdAt: AT,
  deliveredAt: JSON_NULL,
  id: "license-1",
  lessonOpenedAt: JSON_NULL,
  openedLessonId: JSON_NULL,
  polarCustomerId: "customer-1",
  polarLicenseKeyId: "key-1",
  polarOrderId: "order-1",
  purchaseCreatedAt: AT,
  status: LICENSE_STATUS.ACTIVE,
  tier: LICENSE_TIER.CORE,
  updatedAt: AT,
  userId: "user-1",
  withdrawalConsentAt: JSON_NULL,
  ...overrides,
})

const renderQuickStart = async (license: ReturnType<typeof licenseOf> | undefined, path: string = ROUTES.APP.INDEX) => {
  const queryClient = new QueryClient()
  queryClient.setQueryData(currentLicenseQuery.queryKey, { license })
  const router = createTestRouter(path)
  const view = renderWithRouter(
    <IntlProvider formats={I18N.FORMATS} locale="en-US" messages={getTestMessages("en-US")} timeZone={I18N.DEFAULT_TIMEZONE}>
      <QuickStart />
    </IntlProvider>,
    { queryClient, router },
  )
  await act(() => router.load())
  return view
}

describe("quick start", () => {
  it.each([
    { command: ACTIVATE_LINE.command, license: licenseOf(), text: quickStart.activate },
    { command: INIT_LINE.command, license: licenseOf({ activatedAt: AT }), text: quickStart.init },
    { command: INIT_LINE.command, license: licenseOf({ activatedAt: AT, deliveredAt: AT }), text: quickStart.another },
  ])("shows the next command to run: $command", async ({ command, license, text }) => {
    await renderQuickStart(license)

    expect(screen.getByRole("heading", { level: 2, name: quickStart.title })).toBeVisible()
    expect(screen.getByText(text)).toBeVisible()
    expect(screen.getByText(command)).toBeVisible()
    expect(screen.getByRole("link", { name: quickStart.steps })).toHaveAttribute("href", `${ROUTES.APP.LICENSE}#${LICENSE_SETUP_ID}`)
    expect(screen.getByRole("link", { name: quickStart.guide })).toHaveAttribute("href", ROUTES.DOCS.CLI)
  })

  it.each([
    { license: undefined, path: ROUTES.APP.INDEX },
    { license: licenseOf({ status: LICENSE_STATUS.REVOKED }), path: ROUTES.APP.INDEX },
    { license: licenseOf(), path: `${ROUTES.APP.INDEX}?checkoutId=${CHECKOUT_ID}` },
  ])("stays out of the way without an active licence or while a checkout activates ($path)", async ({ license, path }) => {
    const { container } = await renderQuickStart(license, path)

    expect(container).toBeEmptyDOMElement()
  })
})
