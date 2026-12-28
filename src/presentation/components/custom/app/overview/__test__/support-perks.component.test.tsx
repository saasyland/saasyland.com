import { QueryClient } from "@tanstack/react-query"
import { screen, within } from "@testing-library/react"
import { IntlProvider } from "use-intl/react"
import { assert, describe, expect, it } from "vite-plus/test"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { LICENSE } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"
import { currentLicenseQuery } from "~/src/modules/license/use-cases/get-current-license"

import { createTestRouter, renderWithRouter } from "~/src/lib/testing/render/render"

import { SupportPerks } from "~/src/presentation/components/custom/app/overview/support-perks"

import licenseMessages from "~/messages/en-US/pages.license.json"
import { CONTACT_EMAIL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const { supportPerks } = licenseMessages

const licenseOf = ({
  status = LICENSE.STATUS.ACTIVE,
  tier,
}: {
  readonly status?: License["select"]["status"]
  readonly tier: License["select"]["tier"]
}) => ({
  activatedAt: new Date("2026-11-20T10:00:00.000Z"),
  createdAt: new Date("2026-11-20T09:00:00.000Z"),
  deliveredAt: new Date("2026-11-20T09:05:00.000Z"),
  id: "license-1",
  lessonOpenedAt: null,
  openedLessonId: null,
  polarCustomerId: "customer-1",
  polarLicenseKeyId: "key-1",
  polarOrderId: "order-1",
  purchaseCreatedAt: new Date("2026-11-20T09:00:00.000Z"),
  status,
  tier,
  updatedAt: new Date("2026-11-20T09:00:00.000Z"),
  userId: "user-1",
  withdrawalConsentAt: null,
})

const renderPerks = (license: ReturnType<typeof licenseOf> | undefined) => {
  const queryClient = new QueryClient()
  queryClient.setQueryData(currentLicenseQuery.queryKey, { license })

  return renderWithRouter({
    queryClient,
    router: createTestRouter({ path: ROUTES.APP.INDEX }),
    ui: (
      <IntlProvider
        formats={I18N.FORMATS}
        locale={I18N.SUPPORTED_LOCALE.EN_US}
        messages={getTestMessages(I18N.SUPPORTED_LOCALE.EN_US)}
        timeZone={I18N.DEFAULT_TIMEZONE}
      >
        <SupportPerks />
      </IntlProvider>
    ),
  }).container
}

describe("support perks", () => {
  it("shows a Complete licence priority support, answered within one business day, with the address and a mail button", async () => {
    renderPerks(licenseOf({ tier: LICENSE.TIER.COMPLETE }))

    const heading = await screen.findByRole("heading", { name: supportPerks.title })

    const card = heading.closest("[data-slot=card]")
    assert(card instanceof HTMLElement, "The support card did not render")

    expect(within(card).getByText(/within one business day\.$/u)).toBeVisible()
    expect(within(card).getByRole("link", { name: CONTACT_EMAIL })).toHaveAttribute("href", `mailto:${CONTACT_EMAIL}`)
    expect(within(card).getByRole("link", { name: supportPerks.priority.action })).toHaveAttribute(
      "href",
      `mailto:${CONTACT_EMAIL}?subject=Priority%20support%2C%20Complete%20licence`,
    )
    expect(within(card).queryByRole("heading", { name: supportPerks.call.title })).toBeNull()
  })

  it("shows an Agency licence how to book the 60-minute architecture call, with the subject the copy names", async () => {
    renderPerks(licenseOf({ tier: LICENSE.TIER.AGENCY }))

    await expect(screen.findByRole("heading", { name: supportPerks.priority.title })).resolves.toBeVisible()
    expect(screen.getByRole("heading", { name: supportPerks.call.title }).closest("li")).toHaveTextContent(
      `one architecture call of 60 minutes: to book it, write to ${CONTACT_EMAIL} with the subject “Architecture call, Agency licence”`,
    )
    expect(screen.getByRole("link", { name: supportPerks.call.action })).toHaveAttribute(
      "href",
      `mailto:${CONTACT_EMAIL}?subject=Architecture%20call%2C%20Agency%20licence`,
    )
  })

  it.each([
    ["a Core licence", licenseOf({ tier: LICENSE.TIER.CORE })],
    ["a refunded Agency licence", licenseOf({ status: LICENSE.STATUS.REFUNDED, tier: LICENSE.TIER.AGENCY })],
    ["an account without a licence", undefined],
  ])("shows nothing for %s", (_case, license) => {
    expect(renderPerks(license).textContent).toBe("")
  })
})
