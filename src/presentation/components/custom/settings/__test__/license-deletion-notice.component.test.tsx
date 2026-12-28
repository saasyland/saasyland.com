import { QueryClient } from "@tanstack/react-query"
import { screen } from "@testing-library/react"
import { IntlProvider } from "use-intl/react"
import { describe, expect, it, vi } from "vite-plus/test"

import { formattedText, getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { LICENSE } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"
import { currentLicenseQuery } from "~/src/modules/license/use-cases/get-current-license"

import { renderWithRouter } from "~/src/lib/testing/render/render"

import { ACCOUNT_DELETION_NOTICES } from "~/src/presentation/components/custom/settings/account-deletion-consequences"
import { LicenseDeletionNotice } from "~/src/presentation/components/custom/settings/license-deletion-notice"

import pricingMessages from "~/messages/en-US/components.custom.pricing.json"
import pagesLicenseMessages from "~/messages/en-US/pages.license.json"
import { ROUTES } from "~/src/routes"

type CurrentLicense = Omit<License["select"], "key">

const messages = getTestMessages(I18N.SUPPORTED_LOCALE.EN_US)
const PURCHASED_AT = new Date("2026-11-13T10:00:00Z")
const PLAIN_TAGS = { strong: (chunks: string) => chunks, withdrawal: (chunks: string) => chunks }
const MARKED_TAGS = {
  strong: (chunks: string) => `<strong>${chunks}</strong>`,
  withdrawal: (chunks: string) => `<withdrawal>${chunks}</withdrawal>`,
}

const tagged = ({ tag, tier }: { readonly tag: string; readonly tier: string }): string => {
  const marked = formattedText({ message: pagesLicenseMessages.deletion, values: { ...MARKED_TAGS, tier } })

  return new RegExp(`<${tag}>(?<text>.*)</${tag}>`, "u").exec(marked)?.groups?.["text"] ?? ""
}

const license = (fields: Partial<CurrentLicense> = {}): CurrentLicense => ({
  activatedAt: null,
  createdAt: PURCHASED_AT,
  deliveredAt: null,
  id: "license-1",
  lessonOpenedAt: null,
  openedLessonId: null,
  polarCustomerId: "customer-1",
  polarLicenseKeyId: "polar-license-1",
  polarOrderId: "order-1",
  purchaseCreatedAt: PURCHASED_AT,
  status: LICENSE.STATUS.ACTIVE,
  tier: LICENSE.TIER.COMPLETE,
  updatedAt: PURCHASED_AT,
  userId: "user-1",
  withdrawalConsentAt: null,
  ...fields,
})

const renderNotice = (owned: CurrentLicense | undefined) => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } })
  queryClient.setQueryData(currentLicenseQuery.queryKey, { license: owned })

  return renderWithRouter({
    queryClient,
    ui: (
      <IntlProvider locale={I18N.SUPPORTED_LOCALE.EN_US} messages={messages} timeZone={I18N.DEFAULT_TIMEZONE}>
        <ul>
          <LicenseDeletionNotice />
        </ul>
      </IntlProvider>
    ),
  })
}

describe("licence deletion notice", () => {
  it.each(LICENSE.TIERS)("warns that the active %s licence ends with the account and links the withdrawal", (tier) => {
    renderNotice(license({ tier }))
    const tierName = pricingMessages.tiers[tier].name

    const notice = formattedText({ message: pagesLicenseMessages.deletion, values: { ...PLAIN_TAGS, tier: tierName } })

    expect(screen.getByRole("listitem")).toHaveTextContent(notice)
    expect(screen.getByText(tagged({ tag: "strong", tier: tierName }), { selector: "strong" })).toBeVisible()
    expect(screen.getByRole("link", { name: tagged({ tag: "withdrawal", tier: tierName }) })).toHaveAttribute("href", ROUTES.WITHDRAWAL)
  })

  it.each([
    { owned: license({ status: LICENSE.STATUS.REVOKED }), state: LICENSE.STATUS.REVOKED },
    { owned: license({ status: LICENSE.STATUS.REFUNDED }), state: LICENSE.STATUS.REFUNDED },
    { owned: undefined, state: "absent" },
  ])("says nothing when the licence is $state", ({ owned }) => {
    renderNotice(owned)

    expect(screen.queryByRole("listitem")).not.toBeInTheDocument()
  })
})

describe("licence notice on the account deletion card", () => {
  it("loads the licence the notice reads", async () => {
    const queryClient = new QueryClient()
    vi.spyOn(currentLicenseQuery, "queryFn").mockResolvedValue({ license: undefined })
    const notice = ACCOUNT_DELETION_NOTICES.find(({ Notice }) => Notice === LicenseDeletionNotice)

    await notice?.load({ queryClient })

    expect(queryClient.getQueryData(currentLicenseQuery.queryKey)).toStrictEqual({ license: undefined })
  })
})
