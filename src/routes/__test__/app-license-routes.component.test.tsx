import { CLI_VARIABLE } from "@saasyland/stack/cli"
import { act, screen, waitFor, within } from "@testing-library/react"
import { toast } from "sonner"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import type { Auth } from "~/src/integrations/better-auth/auth.types"
import { formattedText, matchedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"

import { CLI } from "~/src/modules/_core/constants/cli"
import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"
import { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"
import { signOutUserMutation } from "~/src/modules/account/use-cases/sign-out-user"
import { forTier, unusedMachinesText } from "~/src/modules/license/__test__/fixtures/license-texts"
import { LICENSE } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"
import { deactivateLicenseMutation } from "~/src/modules/license/use-cases/deactivate-license"
import { currentLicenseQuery } from "~/src/modules/license/use-cases/get-current-license"
import { licenseActivationsQuery } from "~/src/modules/license/use-cases/get-current-license-activations"
import { currentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { AGENCY_LICENSE, CORE_LICENSE, LICENSE_KEY, answerLicenseKey, seedApp, seedLicense } from "~/src/routes/__test__/data/app-pages"

import { triggerConfetti } from "~/src/lib/browser/confetti"
import { controlTimers, passTime } from "~/src/lib/testing/lib/clock"
import { present } from "~/src/lib/testing/lib/present"
import { renderPage } from "~/src/lib/testing/render/page"

import authSessionMessages from "~/messages/en-US/auth.session.json"
import bannerMessages from "~/messages/en-US/components.custom.email-verification-banner.json"
import pricingMessages from "~/messages/en-US/components.custom.pricing.json"
import navigationMessages from "~/messages/en-US/navigation.license.json"
import sidebarMessages from "~/messages/en-US/pages.app.sidebar.json"
import messages from "~/messages/en-US/pages.license.json"
import { CONTACT_EMAIL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

vi.mock(import("~/src/lib/browser/confetti"), { spy: true })

const CHECKOUT_ID = "4b1f1a63-6d4e-4c3f-9d8e-2f6a0b7c9d10"
const ISSUED = { isPending: false, key: LICENSE_KEY }
const { activation, buy, copy, quickStart, setup, statusCard } = messages

const renderWithLicense = ({
  account = {},
  license = AGENCY_LICENSE,
  licenseKey = ISSUED,
  path = ROUTES.APP.LICENSE,
}: {
  readonly account?: Auth["sessionUser"]
  readonly license?: License["select"]
  readonly licenseKey?: License["currentKey"]
  readonly path?: string
} = {}) =>
  renderPage({
    account,
    path,

    seed: (queryClient) => {
      seedLicense({ license, queryClient })
      answerLicenseKey(licenseKey)
    },
  })

beforeEach(() => {
  vi.mocked(triggerConfetti).mockReturnValue(vi.fn<() => void>())
})

describe("returning from checkout", () => {
  it("says the payment arrived and keeps the buy buttons away while the licence activates", async () => {
    await renderPage({ account: {}, path: `${ROUTES.APP.INDEX}?checkoutId=${CHECKOUT_ID}`, seed: seedApp })

    expect(screen.getByRole("heading", { name: activation.activating.title })).toBeVisible()
    expect(screen.getByRole("status")).toHaveTextContent(activation.activating.body)
    expect(screen.queryByRole("region", { name: buy.title })).toBeNull()
  })

  it("thanks the buyer once the licence is active and shows it", async () => {
    await renderWithLicense({
      license: { ...AGENCY_LICENSE, key: null },
      licenseKey: { isPending: true },
      path: `${ROUTES.APP.LICENSE}?checkoutId=${CHECKOUT_ID}`,
    })

    expect(screen.getByRole("heading", { name: activation.active.title })).toBeVisible()
    expect(screen.getByText(forTier({ message: activation.active.body, tier: LICENSE.TIER.AGENCY }))).toBeVisible()
    expect(screen.getByRole("region", { name: setup.title })).toBeVisible()
    expect(screen.getByText(pricingMessages.tiers.agency.name, { selector: "dd" })).toBeVisible()
    expect(screen.getByText(messages.pending)).toBeVisible()
    expect(triggerConfetti).toHaveBeenCalledOnce()
  })

  it("hides a refunded licence while its replacement activates", async () => {
    await renderWithLicense({
      license: { ...AGENCY_LICENSE, status: LICENSE.STATUS.REFUNDED },
      path: `${ROUTES.APP.LICENSE}?checkoutId=${CHECKOUT_ID}`,
    })

    expect(screen.getByRole("heading", { name: activation.activating.title })).toBeVisible()
    expect(screen.queryByText(messages.refunded)).toBeNull()
  })

  it.each([ROUTES.APP.INDEX, ROUTES.APP.LICENSE])("waits on %s for the paid upgrade, never thanking for the old tier", async (page) => {
    await renderWithLicense({ license: CORE_LICENSE, path: `${page}?checkoutId=${CHECKOUT_ID}&tier=${LICENSE.TIER.COMPLETE}` })

    expect(screen.getByRole("heading", { name: activation.activating.title })).toBeVisible()
    expect(screen.queryByText(forTier({ message: activation.active.body, tier: LICENSE.TIER.CORE }))).toBeNull()
  })

  it("ignores a checkout reference that is not a Polar checkout id", async () => {
    await renderPage({ account: {}, path: `${ROUTES.APP.LICENSE}?checkoutId=not-a-checkout`, seed: seedApp })

    expect(screen.getByRole("region", { name: buy.title })).toBeVisible()
    expect(screen.queryByRole("heading", { name: activation.activating.title })).toBeNull()
  })
})

describe("the licence on the overview", () => {
  it.each([
    { license: AGENCY_LICENSE, licenseKey: ISSUED, status: statusCard.active },
    { license: { ...AGENCY_LICENSE, key: null, polarLicenseKeyId: null }, licenseKey: { isPending: true }, status: statusCard.pending },
  ])("shows the purchased tier, its $status state and the next command, without the offer or the full steps", async (owned) => {
    await renderWithLicense({ license: owned.license, licenseKey: owned.licenseKey, path: ROUTES.APP.INDEX })

    expect(screen.getByText(pricingMessages.tiers.agency.name)).toBeVisible()
    expect(screen.getByText(owned.status)).toBeVisible()
    expect(screen.getByRole("link", { name: statusCard.action })).toHaveAttribute("href", ROUTES.APP.LICENSE)
    expect(screen.getByRole("heading", { level: 2, name: quickStart.title })).toBeVisible()
    expect(screen.getByRole("link", { name: quickStart.guide })).toHaveAttribute("href", ROUTES.DOCS.CLI)
    expect(screen.queryByRole("region", { name: setup.title })).toBeNull()
    expect(screen.queryByRole("region", { name: buy.title })).toBeNull()
  })

  it.each([LICENSE.STATUS.REFUNDED, LICENSE.STATUS.REVOKED])("names a %s licence, without the next command", async (status) => {
    await renderWithLicense({ license: { ...AGENCY_LICENSE, key: null, status }, path: ROUTES.APP.INDEX })

    expect(screen.getByText(statusCard[status])).toBeVisible()
    expect(screen.getByText(messages[status])).toBeVisible()
    expect(screen.queryByRole("heading", { name: quickStart.title })).toBeNull()
  })
})

describe("the licence page of an owner", () => {
  it("withholds the key until the buyer confirms their email, says where the link went and still leads to the invoices", async () => {
    const email = "buyer@example.test"
    await renderWithLicense({ account: { email, emailVerified: false }, licenseKey: { isPending: false } })

    expect(screen.getAllByText(email, { selector: "p > strong" })).toHaveLength(2)
    expect(
      screen.getByText((_, element) => present(element).textContent.startsWith("Your key appears here"), { selector: "p" }),
    ).toBeVisible()
    expect(screen.queryByText(LICENSE_KEY)).toBeNull()
    expect(screen.getByRole("link", { name: messages.manage })).toHaveAttribute("href", ROUTES.APP.BILLING)
    expect(screen.getByRole("region", { name: bannerMessages.title })).toBeVisible()
  })

  it("shows the key on request, with the way to the invoices and to the support", async () => {
    const { user } = await renderWithLicense()

    expect(screen.queryByText(LICENSE_KEY)).toBeNull()

    await user.click(screen.getByRole("button", { name: messages.reveal }))

    expect(screen.getByText(LICENSE_KEY)).toBeVisible()
    expect(screen.getByRole("link", { name: messages.manage })).toHaveAttribute("href", ROUTES.APP.BILLING)
    expect(screen.getByRole("link", { name: CONTACT_EMAIL })).toHaveAttribute("href", `mailto:${CONTACT_EMAIL}`)
    expect(screen.queryByRole("region", { name: buy.title })).toBeNull()
  })

  it("frees the machine a customer picks and takes it off the list", async () => {
    const machine = "Development laptop"
    vi.spyOn(deactivateLicenseMutation, "mutationFn").mockResolvedValue({ deactivated: true })
    vi.spyOn(toast, "success").mockReturnValue(0)
    const { user } = await renderPage({
      account: {},
      path: ROUTES.APP.LICENSE,

      seed: (queryClient) => {
        seedLicense({ license: AGENCY_LICENSE, queryClient })
        queryClient.setQueryData(licenseActivationsQuery({ polarLicenseKeyId: "polar-license-1", tier: LICENSE.TIER.AGENCY }).queryKey, {
          activations: [
            {
              created_at: "2026-09-08T10:00:00.000Z",
              id: "activation-1",
              label: machine,
              license_key_id: "polar-license-1",
              meta: {},
              modified_at: null,
            },
          ],
          limitActivations: 2,
          outcome: READ_OUTCOME.READY,
        })
      },
    })

    expect(screen.getByText("Sep 8, 2026, 12:00 PM GMT+2")).toBeVisible()

    await user.click(
      screen.getByRole("button", { name: formattedText({ message: messages.activations.deactivateLabel, values: { machine } }) }),
    )
    await user.click(screen.getByRole("button", { name: messages.activations.confirm.action }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(messages.activations.success)
    })

    expect(deactivateLicenseMutation.mutationFn).toHaveBeenCalledExactlyOnceWith({ activationId: "activation-1" }, expect.anything())
    expect(screen.queryByText(machine)).toBeNull()
    expect(screen.getByText(messages.activations.none)).toBeVisible()
  })

  it("shows the key with the setup steps, and the commands that show and free a machine, each to copy", async () => {
    await renderWithLicense()

    expect(screen.getByText(matchedText(messages.usage))).toBeVisible()
    expect(screen.getByRole("button", { name: copy.key })).toBeEnabled()

    const steps = screen.getByRole("region", { name: setup.title })

    for (const { command } of CLI.SETUP_LINES) {
      expect(within(steps).getByRole("button", { name: formattedText({ message: copy.command, values: { command } }) })).toBeEnabled()
    }

    const setupIds = new Set<string>(CLI.SETUP_LINES.map(({ id }) => id))
    const references = CLI.KEY_LINES.filter(({ id }) => !setupIds.has(id)).map(({ command }) => command)
    const commands = within(present(screen.getByRole("heading", { name: messages.commandsTitle }).closest<HTMLElement>("[data-slot=card]")))

    expect(commands.getAllByRole("term").map((term) => references.find((command) => term.textContent.includes(command)))).toStrictEqual(
      references,
    )
    expect(commands.getAllByRole("definition").map((definition) => definition.textContent)).toStrictEqual([
      messages.commands.whoami,
      messages.commands.deactivate,
    ])

    const variable = screen.getByText(CLI_VARIABLE.LICENSE_KEY, { selector: "code" })

    expect(variable.parentElement).toHaveTextContent(
      formattedText({ message: messages.ci, values: { code: (chunks) => chunks, variable: CLI_VARIABLE.LICENSE_KEY } }),
    )
  })

  it.each([LICENSE.STATUS.REFUNDED, LICENSE.STATUS.REVOKED])(
    "explains a %s licence without its key, commands or machines, and offers a new one or support",
    async (status) => {
      await renderWithLicense({ license: { ...AGENCY_LICENSE, status } })

      expect(screen.getByText(messages[status])).toBeVisible()
      expect(screen.getByRole("link", { name: messages.inactive.buyAgain })).toHaveAttribute("href", `#${ELEMENT_IDS.LICENSE_OFFER}`)
      expect(screen.getByRole("link", { name: messages.inactive.support })).toHaveAttribute("href", `mailto:${CONTACT_EMAIL}`)
      expect(screen.queryByText(LICENSE_KEY)).toBeNull()
      expect(screen.queryByText(messages.pending)).toBeNull()
      expect(screen.queryByText(messages.usage)).toBeNull()
      expect(screen.queryByRole("heading", { name: messages.activations.title })).toBeNull()
      expect(screen.getByRole("region", { name: buy.title })).toHaveAttribute("id", ELEMENT_IDS.LICENSE_OFFER)
    },
  )

  it("shows a key that arrives without a refresh, with its machine limit at once and again after an upgrade", async () => {
    controlTimers()
    const { queryClient, user } = await renderWithLicense({
      license: { ...CORE_LICENSE, key: null, polarLicenseKeyId: null },
      licenseKey: { isPending: true },
    })

    expect(screen.getByText(messages.pending)).toBeVisible()
    expect(screen.queryByRole("heading", { name: messages.activations.title })).toBeNull()

    seedLicense({ license: CORE_LICENSE, queryClient })
    await passTime(LICENSE.POLL_MS.KEY)
    await user.click(await screen.findByRole("button", { name: messages.reveal }))

    expect(screen.getByText(LICENSE_KEY)).toBeVisible()
    await expect(screen.findByText(unusedMachinesText(LICENSE.ACTIVATION_LIMITS.core))).resolves.toBeVisible()

    seedLicense({ license: { ...CORE_LICENSE, tier: LICENSE.TIER.COMPLETE }, queryClient })
    await act(() => queryClient.invalidateQueries({ queryKey: currentLicenseQuery.queryKey }))

    await expect(screen.findByText(unusedMachinesText(LICENSE.ACTIVATION_LIMITS.complete))).resolves.toBeVisible()
  })
})

describe("the licence in the customer workspace", () => {
  it("marks the licence active in the navigation and looks the licence up once", async () => {
    await renderWithLicense()

    const navigation = screen.getByRole("navigation", { name: sidebarMessages.navigation.label })

    expect(screen.getByRole("heading", { level: 1, name: messages.metadata.title })).toBeVisible()
    expect(screen.getByText(messages.metadata.description)).toBeVisible()
    expect(within(navigation).getByRole("link", { name: navigationMessages.app.license })).toHaveAttribute("aria-current", "page")
    expect(currentLicenseQuery.queryFn).toHaveBeenCalledOnce()
  })

  it("forgets the licence when the customer signs out", async () => {
    vi.spyOn(signOutUserMutation, "mutationFn").mockResolvedValue({ redirect: undefined, success: true, url: undefined })
    const { queryClient, router, user } = await renderWithLicense()

    expect(queryClient.getQueryData(currentLicenseQuery.queryKey)).toStrictEqual({ license: AGENCY_LICENSE })

    vi.spyOn(currentSessionQuery, "queryFn").mockResolvedValue(null)
    await user.click(screen.getByRole("button", { name: authSessionMessages.signOut }))

    await waitFor(() => {
      expect(queryClient.getQueryData(currentLicenseQuery.queryKey)).toBeUndefined()
    })

    expect(router.state.location.pathname).toBe(ROUTES.AUTH.SIGN_IN)
  })
})
