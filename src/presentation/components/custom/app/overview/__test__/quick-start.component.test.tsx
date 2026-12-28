import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { RouterProvider, createRootRoute, createRoute } from "@tanstack/react-router"
import { act, render, screen } from "@testing-library/react"
import { IntlProvider } from "use-intl/react"
import { describe, expect, it } from "vite-plus/test"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { CLI } from "~/src/modules/_core/constants/cli"
import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"
import { LICENSE } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"
import { licenseZodSchemas } from "~/src/modules/license/license.zod"
import { currentLicenseQuery } from "~/src/modules/license/use-cases/get-current-license"

import { createTestRouter } from "~/src/lib/testing/render/render"

import { QuickStart } from "~/src/presentation/components/custom/app/overview/quick-start"

import licenseMessages from "~/messages/en-US/pages.license.json"
import { ROUTES } from "~/src/routes"

const [ACTIVATE_LINE, INIT_LINE] = CLI.SETUP_LINES
const { quickStart } = licenseMessages
const AT = new Date("2026-11-20T09:00:00.000Z")
const CHECKOUT_ID = "0f3c2b1a-1234-4abc-8def-0123456789ab"

const licenseOf = (overrides: Partial<Pick<License["select"], "activatedAt" | "deliveredAt" | "status">> = {}) => ({
  activatedAt: null,
  createdAt: AT,
  deliveredAt: null,
  id: "license-1",
  lessonOpenedAt: null,
  openedLessonId: null,
  polarCustomerId: "customer-1",
  polarLicenseKeyId: "key-1",
  polarOrderId: "order-1",
  purchaseCreatedAt: AT,
  status: LICENSE.STATUS.ACTIVE,
  tier: LICENSE.TIER.CORE,
  updatedAt: AT,
  userId: "user-1",
  withdrawalConsentAt: null,
  ...overrides,
})

const renderQuickStart = async ({
  license,
  path = ROUTES.APP.INDEX,
}: {
  readonly license: ReturnType<typeof licenseOf> | undefined
  readonly path?: string
}) => {
  const queryClient = new QueryClient()
  queryClient.setQueryData(currentLicenseQuery.queryKey, { license })
  const root = createRootRoute()
  const app = createRoute({ getParentRoute: () => root, path: ROUTES.APP.INDEX })
  const overview = createRoute({
    component: () => (
      <IntlProvider
        formats={I18N.FORMATS}
        locale={I18N.SUPPORTED_LOCALE.EN_US}
        messages={getTestMessages(I18N.SUPPORTED_LOCALE.EN_US)}
        timeZone={I18N.DEFAULT_TIMEZONE}
      >
        <QuickStart />
      </IntlProvider>
    ),

    getParentRoute: () => app,
    path: ROUTES.HOME,
    validateSearch: licenseZodSchemas.licenseSearch,
  })
  const router = createTestRouter({ path, routeTree: root.addChildren([app.addChildren([overview])]) })
  const view = render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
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
    await renderQuickStart({ license })

    expect(screen.getByRole("heading", { level: 2, name: quickStart.title })).toBeVisible()
    expect(screen.getByText(text)).toBeVisible()
    expect(screen.getByText(command)).toBeVisible()
    expect(screen.getByRole("link", { name: quickStart.steps })).toHaveAttribute(
      "href",
      `${ROUTES.APP.LICENSE}#${ELEMENT_IDS.LICENSE_SETUP}`,
    )
    expect(screen.getByRole("link", { name: quickStart.guide })).toHaveAttribute("href", ROUTES.DOCS.CLI)
  })

  it.each([
    { license: undefined, path: ROUTES.APP.INDEX },
    { license: licenseOf({ status: LICENSE.STATUS.REVOKED }), path: ROUTES.APP.INDEX },
    { license: licenseOf(), path: `${ROUTES.APP.INDEX}?checkoutId=${CHECKOUT_ID}` },
  ])("stays out of the way without an active licence or while a checkout activates ($path)", async ({ license, path }) => {
    const { container } = await renderQuickStart({ license, path })

    expect(container).toBeEmptyDOMElement()
  })
})
