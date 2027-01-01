import { act, screen, waitFor, within } from "@testing-library/react"
import { toast } from "sonner"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import type { Auth } from "~/src/integrations/better-auth/auth.types"
import { openCheckoutOverlay } from "~/src/integrations/polar/polar.checkout-overlay"
import { formattedText, matchedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { FEATURE } from "~/src/modules/_core/constants/feature"
import { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"
import { AppError } from "~/src/modules/_core/utils/errors"
import { catalogueQuery } from "~/src/modules/course/use-cases/get-catalogue"
import { buyNoticeText, featureText, forTier, paragraphOf } from "~/src/modules/license/__test__/fixtures/license-texts"
import { LICENSE } from "~/src/modules/license/license.constants"
import { tierFeatureStatuses } from "~/src/modules/license/license.pricing"
import type { License } from "~/src/modules/license/license.types"
import { upgradePriceQuery } from "~/src/modules/license/use-cases/get-upgrade-price"
import { startCheckoutMutation } from "~/src/modules/license/use-cases/start-checkout"

import { AGENCY_LICENSE, CORE_LICENSE, LICENSE_KEY, answerLicense, seedApp, seedLicense } from "~/src/routes/__test__/data/app-pages"
import { CATALOGUE } from "~/src/routes/__test__/data/course-pages"

import { present } from "~/src/lib/testing/lib/present"
import { renderPage } from "~/src/lib/testing/render/page"

import checkoutButtonMessages from "~/messages/en-US/components.custom.checkout-button.json"
import pricingMessages from "~/messages/en-US/components.custom.pricing.json"
import errorsMessages from "~/messages/en-US/errors.json"
import licenseMessages from "~/messages/en-US/pages.license.json"
import plCheckoutButtonMessages from "~/messages/pl-PL/components.custom.checkout-button.json"
import plPricingMessages from "~/messages/pl-PL/components.custom.pricing.json"
import plErrorsMessages from "~/messages/pl-PL/errors.json"
import plLicenseMessages from "~/messages/pl-PL/pages.license.json"
import ukLicenseMessages from "~/messages/uk-UA/pages.license.json"
import { CONTACT_EMAIL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const CHECKOUT = { checkoutId: "4b1f1a63-6d4e-4c3f-9d8e-2f6a0b7c9d10", url: "#checkout" }
const { buy, chosen, copy, summary, upgrade } = licenseMessages
const { tiers } = pricingMessages

vi.mock(import("~/src/integrations/polar/polar.checkout-overlay"), { spy: true })

const renderWithoutLicense = ({
  locale = I18N.SUPPORTED_LOCALE.EN_US,
  path = ROUTES.APP.LICENSE,
}: { readonly locale?: I18n["locale"]; readonly path?: string } = {}) => renderPage({ account: {}, locale, path, seed: seedApp })

const renderWithLicense = ({
  account = {},
  license,
  path = ROUTES.APP.LICENSE,
}: {
  readonly account?: Auth["sessionUser"]
  readonly license: License["select"]
  readonly path?: string
}) =>
  renderPage({
    account,
    path,

    seed: (queryClient) => {
      seedLicense({ license, queryClient })
      queryClient.setQueryData(upgradePriceQuery({ tier: LICENSE.TIER.COMPLETE }).queryKey, {
        outcome: READ_OUTCOME.READY,
        upgrade: { amount: 150, credit: 249, fromTier: LICENSE.TIER.CORE, price: 399 },
      })
    },
  })

const offer = () => screen.getByRole("region", { name: buy.title })

const startPolishCheckout = async () => {
  const { user } = await renderWithoutLicense({ locale: I18N.SUPPORTED_LOCALE.PL_PL })
  const region = screen.getByRole("region", { name: plLicenseMessages.buy.title })

  await user.click(within(region).getByRole("button", { name: plPricingMessages.tiers.agency.cta }))

  return region
}

beforeEach(() => {
  vi.mocked(openCheckoutOverlay).mockResolvedValue()
  vi.spyOn(startCheckoutMutation, "mutationFn").mockReturnValue(Promise.withResolvers<never>().promise)
  vi.spyOn(toast, "error").mockReturnValue(0)
})

describe("buying a licence", () => {
  it("offers every tier with its price and features on the licence page", async () => {
    await renderWithoutLicense()

    const items = within(offer())
      .getAllByRole("listitem")
      .map((item) => matchedText(item.textContent))

    for (const tier of Object.values(tiers)) {
      expect(within(offer()).getByRole("heading", { level: 3, name: tier.name })).toBeVisible()
      expect(within(offer()).getByRole("button", { name: tier.cta })).toBeEnabled()

      for (const feature of Object.values(tier.features)) {
        expect(items).toContain(featureText(feature))
      }
    }

    const arrivingTiers = Object.values(LICENSE.TIER).filter((tier) => tierFeatureStatuses(tier).includes(FEATURE.STATUS.ARRIVING))

    expect(within(offer()).getAllByText(pricingMessages.status.available)).toHaveLength(Object.keys(tiers).length)
    expect(within(offer()).getAllByText(pricingMessages.status.arriving)).toHaveLength(arrivingTiers.length)
    expect(within(offer()).getAllByText(pricingMessages.recommended)).toHaveLength(1)
    expect(screen.queryByRole("region", { name: forTier({ message: chosen.title, tier: LICENSE.TIER.COMPLETE }) })).toBeNull()
  })

  it("ends the offer with the courses a licence unlocks", async () => {
    await renderPage({
      account: {},
      path: ROUTES.APP.LICENSE,

      seed: (queryClient) => {
        seedApp(queryClient)
        queryClient.setQueryData(catalogueQuery({ locale: I18N.SUPPORTED_LOCALE.EN_US }).queryKey, CATALOGUE)
      },
    })

    const { title } = present(CATALOGUE.courses.find(({ paid }) => paid > 0))

    expect(within(offer()).getByRole("link", { name: (name) => name.startsWith(title) })).toBeVisible()
  })

  it("leaves the tiers off the overview and points an account without a licence to the pricing", async () => {
    await renderWithoutLicense({ path: ROUTES.APP.INDEX })

    const banner = present(screen.getByRole("heading", { level: 2, name: summary.none.title }).closest<HTMLElement>("[data-slot=card]"))

    expect(within(banner).getByRole("link", { name: summary.none.action })).toHaveAttribute("href", `${ROUTES.HOME}#pricing`)
    expect(screen.queryByRole("region", { name: buy.title })).toBeNull()
  })

  it("says next to the buttons that Polar asks for the consent, when the refund ends and which terms apply", async () => {
    await renderWithoutLicense()
    const isRefundNotice = paragraphOf(buyNoticeText("refund"))

    expect(within(offer()).getByText(buyNoticeText("consent"))).toBeVisible()
    expect(within(offer()).getByText(isRefundNotice)).toBeVisible()

    const refundPolicies = within(offer()).getAllByRole("link", { name: "Refund Policy" })

    expect(refundPolicies.map((link) => link.getAttribute("href"))).toStrictEqual([ROUTES.REFUNDS, ROUTES.REFUNDS])
    expect(within(offer()).getByRole("link", { name: "Terms of Service" })).toHaveAttribute("href", ROUTES.TERMS)
    expect(within(offer()).getByRole("link", { name: "Commercial Licence" })).toHaveAttribute("href", ROUTES.LICENCE)
    expect(within(offer()).queryByText(buy.notice.english, { exact: false })).toBeNull()
  })

  it("warns a reader of a language Polar does not translate that the payment page opens in English", async () => {
    await renderWithoutLicense({ locale: I18N.SUPPORTED_LOCALE.UK_UA })

    const region = screen.getByRole("region", { name: ukLicenseMessages.buy.title })

    expect(within(region).getByText(ukLicenseMessages.buy.notice.english, { exact: false })).toBeVisible()
  })

  it("opens the checkout straight away, with no dialog, in the page's language and back to this page", async () => {
    await startPolishCheckout()

    expect(screen.queryByRole("dialog")).toBeNull()
    expect(startCheckoutMutation.mutationFn).toHaveBeenCalledExactlyOnceWith(
      { locale: I18N.SUPPORTED_LOCALE.PL_PL, returnPath: `/pl-PL${ROUTES.APP.LICENSE}`, tier: LICENSE.TIER.AGENCY },
      expect.anything(),
    )
  })

  it("keeps every tier button off while the checkout starts and recovers after a failure", async () => {
    const checkout = Promise.withResolvers<typeof CHECKOUT>()
    vi.spyOn(startCheckoutMutation, "mutationFn").mockReturnValue(checkout.promise)
    const region = await startPolishCheckout()

    expect(within(region).getByRole("button", { name: (name) => name.endsWith(plCheckoutButtonMessages.pending) })).toHaveAttribute(
      "aria-disabled",
      "true",
    )
    expect(within(region).getByRole("button", { name: plPricingMessages.tiers.core.cta })).toBeDisabled()

    await act(async () => {
      checkout.reject(new Error("Checkout unavailable"))
      await Promise.allSettled([checkout.promise])
    })

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(plErrorsMessages.codes.INTERNAL_ERROR)
    })

    expect(within(region).getByRole("button", { name: plPricingMessages.tiers.agency.cta })).toBeEnabled()
    expect(within(region).getByRole("button", { name: plPricingMessages.tiers.core.cta })).toBeEnabled()
  })

  it("marks the licence as old, without waiting to read it again, before it opens Polar's checkout over the page", async () => {
    vi.spyOn(startCheckoutMutation, "mutationFn").mockResolvedValue(CHECKOUT)
    const { queryClient, router, user } = await renderWithoutLicense()
    const refresh = vi.spyOn(queryClient, "invalidateQueries")

    await user.click(screen.getByRole("button", { name: tiers.core.cta }))

    await waitFor(() => {
      expect(openCheckoutOverlay).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ title: checkoutButtonMessages.overlay, url: CHECKOUT.url }),
      )
    })

    expect(refresh).toHaveBeenCalledWith({ queryKey: LICENSE.QUERY_KEYS.ALL, refetchType: "none" })
    expect(refresh).toHaveBeenCalledBefore(vi.mocked(openCheckoutOverlay))
    expect(router.state.location.href).toBe(ROUTES.APP.LICENSE)
  })

  it("explains a refused checkout and switches a stale page to the licence it already owns", async () => {
    vi.spyOn(startCheckoutMutation, "mutationFn").mockRejectedValue(new AppError(ERROR_CODES.LICENSE_ACTIVE))
    const { user } = await renderWithoutLicense()
    answerLicense(AGENCY_LICENSE)

    await user.click(screen.getByRole("button", { name: tiers.complete.cta }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(
        formattedText({ message: errorsMessages.codes.LICENSE_ACTIVE, values: { email: CONTACT_EMAIL } }),
      )
    })

    await expect(screen.findByRole("heading", { name: licenseMessages.issued })).resolves.toBeVisible()
    expect(screen.queryByRole("region", { name: buy.title })).toBeNull()
  })
})

describe("a tier chosen on the pricing page", () => {
  it.each([ROUTES.APP.INDEX, ROUTES.APP.LICENSE])("is highlighted on %s and goes straight to checkout", async (page) => {
    const path = `${page}?tier=${LICENSE.TIER.COMPLETE}`
    const { user } = await renderWithoutLicense({ path })
    const card = screen.getByRole("region", { name: `Continue with ${tiers.complete.name}` })

    expect(within(card).getByText(`You chose ${tiers.complete.name}`, { exact: false })).toBeVisible()
    expect(card.querySelector(".pv-regular")).toBeInTheDocument()
    expect(within(card).getByText(buyNoticeText("consent"))).toBeVisible()

    await user.click(within(card).getByRole("button", { name: chosen.continue }))

    expect(startCheckoutMutation.mutationFn).toHaveBeenCalledExactlyOnceWith(
      { locale: I18N.SUPPORTED_LOCALE.EN_US, returnPath: path, tier: LICENSE.TIER.COMPLETE },
      expect.anything(),
    )
  })

  it("carries the page the buyer came from, such as a lesson, into the checkout", async () => {
    const lesson = `${ROUTES.COURSES.INDEX}/the-walkthrough/billing`
    const path = `${ROUTES.APP.LICENSE}?tier=${LICENSE.TIER.COMPLETE}&redirect=${encodeURIComponent(lesson)}`
    const { user } = await renderWithoutLicense({ path })

    await user.click(screen.getByRole("button", { name: chosen.continue }))

    expect(startCheckoutMutation.mutationFn).toHaveBeenCalledExactlyOnceWith(
      { locale: I18N.SUPPORTED_LOCALE.EN_US, redirect: lesson, returnPath: path, tier: LICENSE.TIER.COMPLETE },
      expect.anything(),
    )
  })

  it("ignores a tier the app does not sell", async () => {
    await renderWithoutLicense({ path: `${ROUTES.APP.LICENSE}?tier=enterprise` })

    expect(offer()).toBeVisible()
    expect(screen.queryByRole("button", { name: chosen.continue })).toBeNull()
  })

  it("folds the comparison of every tier away on the licence page, to open on request", async () => {
    const { user } = await renderWithoutLicense({ path: `${ROUTES.APP.LICENSE}?tier=${LICENSE.TIER.COMPLETE}` })
    const compare = within(offer()).getByRole("button", { name: buy.compare })

    expect(compare).toHaveAttribute("aria-expanded", "false")
    expect(within(offer()).queryByRole("button", { name: tiers.agency.cta })).toBeNull()

    await user.click(compare)

    expect(compare).toHaveAttribute("aria-expanded", "true")
    expect(within(offer()).getByRole("button", { name: tiers.agency.cta })).toBeVisible()
  })

  it("is not offered to an account that already owns the highest licence", async () => {
    await renderWithLicense({ license: AGENCY_LICENSE, path: `${ROUTES.APP.INDEX}?tier=${LICENSE.TIER.COMPLETE}` })

    expect(screen.getByRole("heading", { name: summary.title })).toBeVisible()
    expect(screen.queryByRole("button", { name: chosen.continue })).toBeNull()
    expect(screen.queryByRole("region", { name: buy.title })).toBeNull()
  })
})

describe("upgrading a licence", () => {
  const upgradeTitle = forTier({ message: upgrade.title, tier: LICENSE.TIER.COMPLETE })
  const upgradeButton = forTier({ message: upgrade.cta, tier: LICENSE.TIER.COMPLETE })

  it.each([ROUTES.APP.INDEX, ROUTES.APP.LICENSE])(
    "offers a Core owner who picks Complete on %s the difference to pay, the key it keeps and a checkout for it",
    async (page) => {
      const path = `${page}?tier=${LICENSE.TIER.COMPLETE}`
      const { user } = await renderWithLicense({ license: CORE_LICENSE, path })
      const card = screen.getByRole("region", { name: upgradeTitle })

      expect(within(card).getByText("$150")).toBeVisible()
      expect(within(card).getByText(`${tiers.complete.name} costs you $399, less the $249 you have paid for your licence.`)).toBeVisible()
      expect(within(card).getByText("Your key stays the same and then activates up to 5 machines instead of 3.")).toBeVisible()

      await user.click(within(card).getByRole("button", { name: upgradeButton }))

      expect(startCheckoutMutation.mutationFn).toHaveBeenCalledExactlyOnceWith(
        { locale: I18N.SUPPORTED_LOCALE.EN_US, returnPath: path, tier: LICENSE.TIER.COMPLETE },
        expect.anything(),
      )
    },
  )

  it("lets an owner who has not confirmed their email upgrade, without showing the key", async () => {
    const path = `${ROUTES.APP.LICENSE}?tier=${LICENSE.TIER.COMPLETE}`
    const { user } = await renderWithLicense({ account: { emailVerified: false }, license: CORE_LICENSE, path })
    const card = screen.getByRole("region", { name: upgradeTitle })

    expect(screen.queryByText(LICENSE_KEY)).toBeNull()
    expect(screen.queryByRole("button", { name: copy.key })).toBeNull()

    await user.click(within(card).getByRole("button", { name: upgradeButton }))

    expect(startCheckoutMutation.mutationFn).toHaveBeenCalledExactlyOnceWith(
      { locale: I18N.SUPPORTED_LOCALE.EN_US, returnPath: path, tier: LICENSE.TIER.COMPLETE },
      expect.anything(),
    )
  })

  it("shows no upgrade card when the chosen tier is not above the licence's", async () => {
    await renderPage({
      account: {},
      path: `${ROUTES.APP.LICENSE}?tier=${LICENSE.TIER.COMPLETE}`,

      seed: (queryClient) => {
        seedLicense({ license: AGENCY_LICENSE, queryClient })
      },
    })

    expect(screen.getByText(tiers.agency.name, { selector: "dd" })).toBeVisible()
    expect(screen.queryByRole("region", { name: upgradeTitle })).toBeNull()
  })

  it("links an owner to every tier above theirs", async () => {
    await renderWithLicense({ license: CORE_LICENSE })

    for (const tier of [LICENSE.TIER.COMPLETE, LICENSE.TIER.AGENCY]) {
      expect(screen.getByRole("link", { name: forTier({ message: upgrade.link, tier }) })).toHaveAttribute(
        "href",
        `${ROUTES.APP.LICENSE}?tier=${tier}`,
      )
    }
  })

  it("links the owner of the highest tier to none", async () => {
    await renderWithLicense({ license: AGENCY_LICENSE })

    expect(screen.getByText(tiers.agency.name, { selector: "dd" })).toBeVisible()
    expect(screen.queryByRole("link", { name: /^Upgrade to /u })).toBeNull()
  })
})
