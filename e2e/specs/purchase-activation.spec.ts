import type { Page } from "@playwright/test"
import { STACK_DEFAULTS } from "@saasyland/stack"
import { API_ENDPOINT } from "@saasyland/stack/api"
import assert from "node:assert/strict"

import { CLI } from "~/src/modules/_core/constants/cli"
import { LICENSE } from "~/src/modules/license/license.constants"

import { TEST_CUSTOMER, TEST_PASSWORD } from "~/e2e/data/accounts"
import { TEST_BUNDLE, TEST_CHECKOUT_ID } from "~/e2e/data/licenses"
import { expectAccessibleInEveryColorScheme } from "~/e2e/fixtures/accessibility"
import { clientHeaders } from "~/e2e/fixtures/address"
import { expect, test } from "~/e2e/fixtures/auth"
import { cardTitled } from "~/e2e/fixtures/cards"
import { checklist, expectSamePage, licenceTier, markPage, pendingKey } from "~/e2e/fixtures/checkout"
import { CLI_ACTIVATION, machineConnection, sendToApi } from "~/e2e/fixtures/cli-api"
import { waitForHydration } from "~/e2e/fixtures/hydration"
import { buyLicense, deliverPaidOrder, orderLicense, showLicenseKey } from "~/e2e/fixtures/license"
import { expectPurchaseConfirmation } from "~/e2e/fixtures/license-emails"
import { signUpAndVerify } from "~/e2e/fixtures/sign-up"
import { CONTACT_EMAIL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const BROWSER_CLOCK_BEHIND_MS = 300_000
const ACTIVATION_PAGE = `${ROUTES.APP.LICENSE}?checkoutId=${TEST_CHECKOUT_ID}`
const COURSE_TIERS: ReadonlySet<string> = new Set([LICENSE.TIER.COMPLETE, LICENSE.TIER.AGENCY])

const expectStepDone = async ({
  page,
  progress,
  title,
}: {
  readonly page: Page
  readonly progress: string
  readonly title: string
}): Promise<void> => {
  await expect(checklist(page).getByRole("listitem").filter({ hasText: title }).getByText("Done")).toBeAttached()
  await expect(checklist(page).getByRole("progressbar", { name: progress })).toBeVisible()
}

test.describe("activation after a payment", () => {
  test("a slow activation ends in an honest message with the contact email and checkout reference", async ({ appPage, authPage, page }) => {
    await page.setExtraHTTPHeaders(clientHeaders())
    await page.clock.install()
    await authPage.gotoSignIn()
    await authPage.emailField().fill(TEST_CUSTOMER.email)
    await authPage.passwordField().fill(TEST_PASSWORD)
    await authPage.signInSubmitButton().click()
    await expect(page).toHaveURL(ROUTES.APP.INDEX)

    await appPage.open(ACTIVATION_PAGE)
    const activation = page.getByRole("region").filter({ has: page.getByRole("heading", { name: "Payment received" }) })
    await expect(activation).toBeVisible()
    await expect(page.getByRole("region", { name: "Get your licence" })).toHaveCount(0)
    await waitForHydration(activation)

    await page.clock.fastForward("01:05")

    await expect(page.getByRole("heading", { name: "Activation is taking longer than usual" })).toBeVisible()
    await expect(page.getByRole("link", { name: CONTACT_EMAIL })).toHaveAttribute("href", `mailto:${CONTACT_EMAIL}`)
    await expect(page.getByText(TEST_CHECKOUT_ID, { exact: true })).toBeVisible()
    await expect(page.getByRole("button", { name: "Check again" })).toBeEnabled()
    await expectAccessibleInEveryColorScheme(page)
  })

  test("a browser clock five minutes behind the server hydrates the activation the server rendered", async ({
    appPage,
    authPage,
    page,
  }) => {
    const errors: string[] = []
    page.on("pageerror", (error) => errors.push(error.message))
    await page.clock.setSystemTime(Date.now() - BROWSER_CLOCK_BEHIND_MS)
    await authPage.signIn(TEST_CUSTOMER.email)
    await expect(page).toHaveURL(ROUTES.APP.INDEX)

    await appPage.open(ACTIVATION_PAGE)
    const activation = page.getByRole("region").filter({ has: page.getByRole("heading", { level: 2 }) })
    await waitForHydration(activation)

    await expect(activation.getByRole("heading", { level: 2 })).toHaveText("Payment received")
    expect(errors).toStrictEqual([])
  })

  test("a page left open after buying refuses a second checkout and shows the license instead", async ({
    appPage,
    authPage,
    landingPage,
    page,
    request,
  }) => {
    const { userId } = await signUpAndVerify({ authPage, page, request })
    await expect(page).toHaveURL(ROUTES.APP.INDEX)
    await appPage.open(ROUTES.APP.LICENSE)
    await expect(page.getByRole("button", { exact: true, name: "Get Core" })).toBeEnabled()

    await deliverPaidOrder({ order: { tier: LICENSE.TIER.CORE, userId }, request })
    await page.getByRole("button", { exact: true, name: "Get Core" }).click()

    await expect(
      page.getByText(
        "You already have an active licence. To upgrade, choose a higher tier on your licence page; to move to a lower one, email hello@saasyland.com.",
      ),
    ).toBeVisible()
    await expect(licenceTier({ name: "Core", page })).toBeVisible()
    await expect(page.getByRole("region", { name: "Get your licence" })).toHaveCount(0)

    await landingPage.goto()
    await page.locator("#pricing").getByRole("link", { exact: true, name: "Get Complete" }).click()
    await expect(page).toHaveURL(`/app?tier=${LICENSE.TIER.COMPLETE}`)
    await appPage.waitForAppReady()
    await expect(page.getByRole("heading", { exact: true, level: 2, name: "Licence" })).toBeVisible()
    await expect(page.getByRole("button", { name: "Continue to checkout" })).toHaveCount(0)
  })
})

test.describe("the key after a purchase", () => {
  for (const tier of LICENSE.TIERS) {
    test(`a ${tier} purchase grants the licence and its key, and its email says how to start`, async ({
      appPage,
      authPage,
      page,
      request,
    }) => {
      const { email, userId } = await signUpAndVerify({ authPage, page, request })

      await buyLicense({ purchase: { tier, userId }, request })
      await appPage.open(ROUTES.APP.LICENSE)

      await expect(page.getByRole("button", { name: "Copy licence key" })).toBeVisible()
      for (const { command } of CLI.KEY_LINES) {
        await expect(page.getByRole("button", { name: `Copy ${command}` })).toBeVisible()
      }

      const confirmation = await expectPurchaseConfirmation({ recipient: email, request })
      expect(confirmation).toContain("Get started")
      expect(confirmation.includes(`${ROUTES.COURSES.INDEX}"`)).toBe(COURSE_TIERS.has(tier))
    })
  }

  test("a key that arrives while the licence page is open shows its machine limit at once, without a reload", async ({
    appPage,
    authPage,
    page,
    request,
  }) => {
    const { userId } = await signUpAndVerify({ authPage, page, request })
    const { issueKey } = await orderLicense({ purchase: { tier: LICENSE.TIER.CORE, userId }, request })
    await appPage.open(ROUTES.APP.LICENSE)
    await expect(pendingKey(page)).toBeVisible()
    await waitForHydration(pendingKey(page))
    await expect(page.getByRole("heading", { name: "Machines" })).toHaveCount(0)
    await markPage(page)
    const sawNoLimit = await appPage.watchForText("0 of 0")

    await issueKey()

    await expect(page.getByRole("button", { name: "Copy licence key" })).toBeVisible()
    await expect(page.getByText(`0 of ${LICENSE.ACTIVATION_LIMITS[LICENSE.TIER.CORE]}`, { exact: true })).toBeVisible()
    expect(await sawNoLimit()).toBe(false)
    await expectSamePage(page)
  })

  test("a key that does not arrive ends the wait with the support address, and checking again shows it once it is issued", async ({
    appPage,
    authPage,
    page,
    request,
  }) => {
    await page.clock.install()
    const { userId } = await signUpAndVerify({ authPage, page, request })
    const { issueKey } = await orderLicense({ purchase: { tier: LICENSE.TIER.CORE, userId }, request })
    await appPage.open(ROUTES.APP.LICENSE)
    await expect(pendingKey(page)).toBeVisible()
    await waitForHydration(pendingKey(page))

    const retry = page.getByRole("button", { name: "Check again" }).first()
    await expect
      .poll(async () => {
        await page.clock.fastForward(LICENSE.KEY.WAIT_MS)

        return retry.isVisible()
      })
      .toBe(true)
    await expect(pendingKey(page)).toHaveCount(0)
    await expect(page.getByRole("link", { name: CONTACT_EMAIL }).first()).toHaveAttribute("href", `mailto:${CONTACT_EMAIL}`)

    await issueKey()
    await retry.click()
    await expect(page.getByRole("button", { name: "Copy licence key" }).first()).toBeVisible()
  })
})

test.describe("the licence page after a purchase", () => {
  test("the first steps tick off as the buyer copies the key, activates it and generates a project", async ({
    appPage,
    authPage,
    origin,
    page,
    readClipboard,
    request,
  }) => {
    const { userId } = await signUpAndVerify({ authPage, page, request })
    const { key } = await buyLicense({ purchase: { tier: LICENSE.TIER.CORE, userId }, request })
    const connection = await machineConnection({ key, origin })

    await test.step("copy the key and every setup command", async () => {
      await appPage.open(ROUTES.APP.LICENSE)
      await waitForHydration(checklist(page))
      await expect(checklist(page).getByRole("progressbar", { name: "1 of 3 done" })).toBeVisible()
      await showLicenseKey(page)
      await expect(page.getByText(key, { exact: true })).toBeVisible()
      await page.getByRole("button", { name: "Copy licence key" }).click()
      await expect.poll(readClipboard).toBe(key)
      for (const { command } of CLI.SETUP_LINES) {
        await page.getByRole("button", { name: `Copy ${command}` }).click()
        await expect.poll(readClipboard).toBe(command)
      }
    })

    const { activationId } = await test.step("activate the key on a machine", async () => {
      const activation = await sendToApi({ connection, endpoint: API_ENDPOINT.ACTIVATE, input: CLI_ACTIVATION })
      assert.ok(activation.success)
      await expectStepDone({ page, progress: "2 of 3 done", title: "Activate the key on your machine" })

      return activation.data
    })

    await test.step("generate a project with it", async () => {
      const bundle = await sendToApi({
        connection,
        endpoint: API_ENDPOINT.BUNDLE,
        input: { body: { answers: STACK_DEFAULTS, version: TEST_BUNDLE.version }, params: { activationId } },
      })
      expect(bundle.success).toBe(true)
      await expectStepDone({ page, progress: "3 of 3 done", title: "Generate your first project" })
      await expectAccessibleInEveryColorScheme(page)
    })
  })

  test("a refunded licence says so without its key, commands or a pending key, offers a new one on the licence page and is named on the overview", async ({
    appPage,
    authPage,
    page,
    request,
  }) => {
    const { userId } = await signUpAndVerify({ authPage, page, request })
    const { refund } = await buyLicense({ purchase: { tier: LICENSE.TIER.CORE, userId }, request })
    await refund()

    await appPage.open(ROUTES.APP.LICENSE)

    await expect(page.getByText("This licence was refunded, so its key no longer works.", { exact: false })).toBeVisible()
    await expect(page.getByRole("link", { name: "Buy a new licence" })).toHaveAttribute("href", "#license-offer")
    await expect(page.getByRole("link", { name: "Email support" })).toHaveAttribute("href", `mailto:${CONTACT_EMAIL}`)
    await expect(page.getByRole("button", { name: "Copy licence key" })).toHaveCount(0)
    await expect(page.getByText("Your key is being issued.", { exact: false })).toHaveCount(0)
    await expect(page.getByRole("region", { name: "Get your licence" })).toBeVisible()
    await expectAccessibleInEveryColorScheme(page)

    await appPage.open(ROUTES.APP.INDEX)
    await expect(checklist(page)).toHaveCount(0)
    await expect(cardTitled({ page, title: "Licence" }).getByText("Refunded", { exact: true })).toBeVisible()
    await expect(page.getByRole("heading", { exact: true, level: 2, name: "Quick start" })).toHaveCount(0)
  })
})
