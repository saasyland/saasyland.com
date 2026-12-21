import type { APIRequestContext, Page } from "@playwright/test"
import { STACK_DEFAULTS } from "@saasyland/stack"
import { ACTIVATION_KIND, API_ENDPOINT, PLATFORM, apiRequest, deriveMachineId, readApiResponse } from "@saasyland/stack/api"
import assert from "node:assert/strict"
import * as zod from "zod"

import { POLAR_CHECKOUT_DEFAULT_LANGUAGE, POLAR_CUSTOMER_SESSION_TOKEN_PARAM } from "~/src/integrations/polar/polar.constants"

import { COUNTRY_HEADER, HTTP_STATUS, IP_ADDRESS_HEADER } from "~/src/modules/_core/constants/api"
import { DEFAULT_CURRENCY_CODE } from "~/src/modules/_core/constants/pricing"
import { toMinorUnits } from "~/src/modules/_core/utils/currency"
import { LICENSE_TEST_PRICES, testRegionalPrice } from "~/src/modules/license/__test__/fixtures/polar-product"
import { LICENSE_ACTIVATION_LIMITS, LICENSE_KEY_WAIT_MS, LICENSE_TIER, LICENSE_TIERS } from "~/src/modules/license/license.constants"
import { CHECKOUT_OVERLAY_GRACE_MS, ORDER_CHECKOUT_METADATA } from "~/src/modules/order/order.constants"

import { CLI_INIT_COMMAND, CLI_KEY_LINES, CLI_SETUP_LINES } from "~/src/data/cli"

import { TEST_ACCOUNTS, TEST_CUSTOMER, TEST_PASSWORD } from "~/e2e/data/accounts"
import { TEST_PAID_LESSON, testLessonPath } from "~/e2e/data/courses"
import { TEST_BUNDLE, TEST_CHECKOUT_ID } from "~/e2e/data/licenses"
import { TEST_PRODUCT_IDS } from "~/e2e/data/polar-settings"
import { COLOR_SCHEMES, accessibilityViolations } from "~/e2e/fixtures/accessibility"
import { clientHeaders, ownAddress } from "~/e2e/fixtures/address"
import { expect, signInAsAdmin, signedInUserId, test } from "~/e2e/fixtures/auth"
import { cardTitled } from "~/e2e/fixtures/cards"
import { expectVerificationEmail } from "~/e2e/fixtures/emails"
import { signInWithUnconfirmedGitHub } from "~/e2e/fixtures/github"
import { waitForHydration } from "~/e2e/fixtures/hydration"
import { buyLicense, deliverPaidOrder, orderLicense, payCheckout, showLicenseKey, startedCheckouts } from "~/e2e/fixtures/license"
import { expectPurchaseConfirmation } from "~/e2e/fixtures/license-emails"
import {
  POLAR_CHECKOUT_DOUBLE,
  POLAR_CUSTOMER_SESSION_TOKEN,
  checkoutOverlay,
  checkoutOverlayFrame,
  closeCheckoutOverlay,
  isPolarCheckoutPage,
  payInCheckoutOverlay,
  payOnPolarCheckoutPage,
  refusePolarCheckoutEmbedding,
} from "~/e2e/fixtures/polar-checkout"
import { holdServerFunctions } from "~/e2e/fixtures/server-functions"
import { SIGN_UP_PASSWORD } from "~/e2e/fixtures/sign-up"
import type { AuthPage } from "~/e2e/pages/auth-page"
import { APP_NAVIGATION_WAIT_UNTIL, type BasePage, tabToLinksKey } from "~/e2e/pages/base-page"
import pricingMessages from "~/messages/en-US/components.custom.pricing.json" with { type: "json" }
import purchaseEmailMessages from "~/messages/en-US/emails.purchase-confirmation-email.json" with { type: "json" }
import discountsMessages from "~/messages/en-US/pages.admin.discounts.json" with { type: "json" }
import polishPricingMessages from "~/messages/pl-PL/components.custom.pricing.json" with { type: "json" }
import polishPurchaseEmailMessages from "~/messages/pl-PL/emails.purchase-confirmation-email.json" with { type: "json" }
import { CONTACT_EMAIL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const BROWSER_CLOCK_BEHIND_MS = 300_000
const PAGE_MARKER = "__pageBeforeCheckout"
const OVERLAY_TITLE = "Polar checkout"
const FOCUSABLE = "a[href], button, input, select, textarea"
const TAB_STEPS_PAST_THE_FRAME = 2

const droppedSchema = zod.object({ dropped: zod.number() })

const COURSE_TIERS: ReadonlySet<string> = new Set([LICENSE_TIER.COMPLETE, LICENSE_TIER.AGENCY])

const IMMEDIATE_SUPPLY = /^You asked for immediate supply at checkout, so the right of withdrawal ended/u

const checklist = (page: Page) => page.getByRole("region", { name: "Get started" })

const licenceSummary = (page: Page) => cardTitled({ page, title: "Licence" })

const stepDone = ({ page, title }: { readonly page: Page; readonly title: string }) =>
  checklist(page).getByRole("listitem").filter({ hasText: title }).getByText("Done")

const markPage = async (page: Page): Promise<void> => {
  await page.evaluate((marker) => Reflect.set(globalThis, marker, true), PAGE_MARKER)
}

const isSamePage = (page: Page): Promise<unknown> => page.evaluate((marker): unknown => Reflect.get(globalThis, marker), PAGE_MARKER)

const isPageInert = (page: Page): Promise<boolean> =>
  page.evaluate(
    () =>
      [...document.body.children].some((element) => element instanceof HTMLElement && element.inert) ||
      Boolean(document.querySelector("main")?.closest("[inert]")),
  )

const pageRootHidden = (page: Page): Promise<string | null> =>
  page.evaluate(() => document.querySelector("main")?.closest("body > *")?.getAttribute("aria-hidden") ?? null)

const isFocusOffThePage = (page: Page): Promise<boolean> =>
  checkoutOverlay(page).evaluate((frame) => document.activeElement === frame || document.activeElement === document.body)

const fromOwnAddress = (request: Request): Request => {
  request.headers.set(IP_ADDRESS_HEADER, ownAddress())

  return request
}

const dropOrderAmounts = async ({ order, request }: { readonly order: string; readonly request: APIRequestContext }): Promise<void> => {
  const response = await request.get("/__test/orders/drop-amounts", { params: { order } })
  expect(response.ok()).toBe(true)
  expect(droppedSchema.parse(await response.json())).toEqual({ dropped: 1 })
}

const signUp = async ({
  authPage,
  page,
  request,
}: {
  readonly authPage: AuthPage
  readonly page: Page
  readonly request: APIRequestContext
}) => {
  await page.setExtraHTTPHeaders(clientHeaders())
  const email = `buyer.${crypto.randomUUID()}@example.test`
  await authPage.nameField().fill("Test Buyer")
  await authPage.emailField().fill(email)
  await authPage.signUpPasswordField().fill(SIGN_UP_PASSWORD)
  await authPage.signUpSubmitButton().click()
  await expect(page).toHaveURL(/\/auth\/verify-email\?email=/u)
  const link = await expectVerificationEmail({ recipient: email, request })
  await page.goto(link.toString(), { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await expect(page).not.toHaveURL(/\/auth\//u)

  const userId = await signedInUserId(page)

  return { email, userId }
}

const DISCOUNT_PERCENT = 20
const PERCENT = 100

const createDiscountCode = async ({ appPage, page }: { readonly appPage: BasePage; readonly page: Page }): Promise<string> => {
  const code = `E2E${crypto.randomUUID().replaceAll("-", "").slice(0, 8).toUpperCase()}`
  await signInAsAdmin(page)
  await appPage.open(ROUTES.ADMIN.DISCOUNTS)

  await page.getByRole("button", { exact: true, name: discountsMessages.actions.new }).click()
  const creator = page.getByRole("dialog", { name: discountsMessages.form.title })
  await creator.getByLabel(discountsMessages.form.name).fill("Launch week")
  await creator.getByLabel(discountsMessages.form.code).fill(code)
  await creator.getByLabel(discountsMessages.form.amounts.percentage).fill(String(DISCOUNT_PERCENT))
  await creator.getByRole("button", { exact: true, name: discountsMessages.form.create }).click()
  await expect(creator).toBeHidden()
  await page.context().clearCookies()

  return code
}

const discountField = (page: Page) => checkoutOverlayFrame(page).getByLabel(POLAR_CHECKOUT_DOUBLE.DISCOUNT_CODE)

const expectNoDiscountField = async (page: Page): Promise<void> => {
  await expect(checkoutOverlayFrame(page).getByRole("button", { name: "Pay" })).toBeVisible()
  await expect(discountField(page)).toHaveCount(0)
}

test.describe("checkout funnel", () => {
  for (const account of TEST_ACCOUNTS) {
    test(`a signed-in ${account.role} who picks a tier on the landing page skips sign-in and opens the offer`, async ({
      appPage,
      authPage,
      landingPage,
      page,
    }) => {
      const errors: string[] = []
      page.on("pageerror", (error) => errors.push(error.message))
      await authPage.signIn(account.email)
      await expect(page).toHaveURL(/\/(?:admin|app)$/u)

      await landingPage.goto()
      await page.locator("#pricing").getByRole("link", { exact: true, name: "Get Core" }).click()

      await expect(page).toHaveURL(`/app?tier=${LICENSE_TIER.CORE}`)
      await appPage.waitForAppReady()
      await expect(page.locator("#sign-in-form, #sign-up-form")).toHaveCount(0)
      expect(errors).toEqual([])
    })
  }

  test("a tier picked on the landing page carries through sign-up and the confirmation link to the checkout, and the paid licence becomes active", async ({
    appPage,
    authPage,
    landingPage,
    page,
    request,
  }) => {
    await landingPage.goto()
    await page.locator("#pricing").getByRole("link", { exact: true, name: "Get Complete" }).click()
    const redirect = encodeURIComponent(`/app?tier=${LICENSE_TIER.COMPLETE}`)
    await expect(page).toHaveURL(`/auth/sign-up?redirect=${redirect}`)
    await authPage.waitForAppReady()

    const { email, userId } = await signUp({ authPage, page, request })

    await expect(page).toHaveURL(`/app?tier=${LICENSE_TIER.COMPLETE}`)
    await appPage.waitForAppReady()
    await expect(page.getByRole("region", { name: "Confirm your email" })).toHaveCount(0)
    const chosen = page.getByRole("region", { name: "Continue with Complete" })
    await expect(chosen).toBeVisible()

    await expect(chosen.getByText(/^You pay on Polar, our Merchant of Record\./u)).toBeVisible()
    await markPage(page)
    await chosen.getByRole("button", { name: "Continue to checkout" }).click()

    await expect(checkoutOverlay(page)).toBeFocused()
    await expect(checkoutOverlay(page)).toHaveAttribute("title", OVERLAY_TITLE)
    await expect(page).toHaveURL(`/app?tier=${LICENSE_TIER.COMPLETE}`)
    await expect(page.locator("dialog, [role=dialog]").filter({ visible: true })).toHaveCount(0)
    const [checkout] = await startedCheckouts({ customer: userId, request })
    expect(checkout).toMatchObject({
      custom_field_data: {},
      embed_origin: new URL(page.url()).origin,
      locale: "en",
      metadata: { [ORDER_CHECKOUT_METADATA.LOCALE]: "en-US" },
      return_url: new URL(`/app?tier=${LICENSE_TIER.COMPLETE}`, page.url()).href,
    })
    await payInCheckoutOverlay(page)

    await expect(page).toHaveURL(new RegExp(String.raw`/app\?checkoutId=[\da-f-]{36}&tier=${LICENSE_TIER.COMPLETE}$`, "u"))
    await expect(checkoutOverlay(page)).toHaveCount(0)
    await expect(page.getByRole("heading", { name: "Payment received" })).toBeVisible()
    await expect(page.getByRole("button", { name: "Get Core" })).toHaveCount(0)
    expect(await isSamePage(page)).toBe(true)

    await deliverPaidOrder({ order: { tier: LICENSE_TIER.COMPLETE, userId, withdrawalConsent: true }, request })

    await expect(page.getByRole("heading", { name: "Your licence is active" })).toBeVisible()
    await expect(page.getByText("Thank you for buying Complete. These steps take you to your first project.")).toBeVisible()
    await expect(checklist(page)).toBeVisible()
    const confirmation = await expectPurchaseConfirmation({ recipient: email, request })
    expect(confirmation).toContain(purchaseEmailMessages.subject.replace("{tier}", pricingMessages.tiers.complete.name))
    expect(confirmation).toContain("so the right of withdrawal does not apply to this order")
    expect(confirmation).toContain("if you have not generated a project with the CLI or opened a paid lesson")
    expect(confirmation).toContain(CLI_INIT_COMMAND)

    await appPage.open("/app/license")
    await expect(page.getByRole("definition").filter({ hasText: /^Complete$/u })).toBeVisible()
    await expect(page.getByText("Your key is being issued. It appears here by itself in a few seconds.", { exact: true })).toBeVisible()
    await expect(page.getByRole("link", { name: "Invoices and receipts" })).toHaveAttribute("href", ROUTES.APP.BILLING)
    for (const colorScheme of COLOR_SCHEMES) {
      await page.emulateMedia({ colorScheme })
      expect(await accessibilityViolations(page)).toEqual([])
    }
  })

  test("a buyer signed in with a GitHub address GitHub has not confirmed pays, and the key, the billing portal and paid lessons wait for the link", async ({
    appPage,
    authPage,
    page,
    request,
  }) => {
    await page.setExtraHTTPHeaders(clientHeaders())
    const email = `github-buyer.${crypto.randomUUID()}@example.test`
    await signInWithUnconfirmedGitHub({ authPage, email, page })
    const userId = await signedInUserId(page)
    await expect(page.getByRole("region", { name: "Confirm your email" })).toContainText(email)

    await appPage.open(`/app?tier=${LICENSE_TIER.COMPLETE}`)
    await page.getByRole("region", { name: "Continue with Complete" }).getByRole("button", { name: "Continue to checkout" }).click()
    await payInCheckoutOverlay(page)
    await expect(page.getByRole("heading", { name: "Payment received" })).toBeVisible()
    await deliverPaidOrder({ order: { tier: LICENSE_TIER.COMPLETE, userId, withdrawalConsent: true }, request })

    await expect(page.getByRole("heading", { name: "Your licence is active" })).toBeVisible()
    await expect(checklist(page).getByText("Your key appears here once you confirm your email address.", { exact: false })).toBeVisible()
    await expect(checklist(page).getByRole("button", { name: "Copy licence key" })).toHaveCount(0)

    await appPage.open("/app/license")
    await expect(page.getByText("Your key appears here once you confirm your email address.", { exact: false })).toBeVisible()
    await expect(page.getByRole("link", { name: "Invoices and receipts" })).toHaveAttribute("href", ROUTES.APP.BILLING)
    const response = await page.request.get(ROUTES.API.AUTH.CUSTOMER_PORTAL)
    expect(response.status()).toBe(HTTP_STATUS.FORBIDDEN)
    for (const colorScheme of COLOR_SCHEMES) {
      await page.emulateMedia({ colorScheme })
      expect(await accessibilityViolations(page)).toEqual([])
    }

    await appPage.open(testLessonPath(TEST_PAID_LESSON.slug))
    await expect(page.getByRole("heading", { name: "Confirm your email to watch" })).toBeVisible()
    await expect(page.locator("video")).toHaveCount(0)

    const lessonPlaylist = page.waitForResponse((answer) => answer.url().endsWith(".m3u8"))
    const link = await expectVerificationEmail({ recipient: email, request })
    const inbox = await page.context().newPage()
    await inbox.goto(link.toString(), { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await inbox.close()
    await expect(page.getByRole("heading", { name: "Confirm your email to watch" })).toHaveCount(0, { timeout: 15_000 })
    const playlistResponse = await lessonPlaylist
    expect(playlistResponse.status()).toBe(HTTP_STATUS.OK)

    await appPage.open("/app/license")
    await expect(page.getByRole("region", { name: "Confirm your email" })).toHaveCount(0)
    await expect(page.getByText("Your key is being issued. It appears here by itself in a few seconds.", { exact: true })).toBeVisible()
    await expect(page.getByRole("link", { name: "Invoices and receipts" })).toBeVisible()
  })

  test("a paid lesson opens by itself when the address is confirmed while the lesson is still loading", async ({
    appPage,
    authPage,
    page,
    request,
  }) => {
    await page.setExtraHTTPHeaders(clientHeaders())
    const email = `github-reader.${crypto.randomUUID()}@example.test`
    await signInWithUnconfirmedGitHub({ authPage, email, page })
    await deliverPaidOrder({ order: { tier: LICENSE_TIER.COMPLETE, userId: await signedInUserId(page), withdrawalConsent: true }, request })

    const releaseServerFunctions = await holdServerFunctions(page)
    await page.goto(testLessonPath(TEST_PAID_LESSON.slug), { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await appPage.waitForAppReady()
    await expect(page.getByRole("heading", { name: "Confirm your email to watch" })).toBeVisible()

    const inbox = await page.context().newPage()
    const link = await expectVerificationEmail({ recipient: email, request })
    await inbox.goto(link.toString(), { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    releaseServerFunctions()

    await expect(page.locator("video")).toHaveCount(1)
    await expect(page.getByRole("heading", { name: "Confirm your email to watch" })).toHaveCount(0)
  })

  test("a paid lesson's offer carries the lesson through sign-up and checkout, and comes back to it once the licence is active", async ({
    appPage,
    authPage,
    page,
    request,
  }) => {
    const lesson = testLessonPath(TEST_PAID_LESSON.slug)
    await appPage.open(lesson)
    await expect(page.getByText("Complete · $399 one-time", { exact: true })).toBeVisible()
    await page.getByRole("link", { name: "Get Complete" }).click()
    await authPage.waitForAppReady()

    const { userId } = await signUp({ authPage, page, request })

    await expect(page).toHaveURL(`/app/license?redirect=${encodeURIComponent(lesson)}&tier=${LICENSE_TIER.COMPLETE}`)
    await appPage.waitForAppReady()
    await page.getByRole("region", { name: "Continue with Complete" }).getByRole("button", { name: "Continue to checkout" }).click()
    await payInCheckoutOverlay(page)
    await expect(page).toHaveURL(
      (url) => url.pathname === ROUTES.APP.INDEX && url.searchParams.has("checkoutId") && url.searchParams.get("redirect") === lesson,
    )
    await deliverPaidOrder({ order: { tier: LICENSE_TIER.COMPLETE, userId, withdrawalConsent: true }, request })

    await expect(page.getByRole("link", { name: "Continue where you left off" })).toHaveAttribute("href", lesson)
  })

  test("opens Polar's checkout over the page without a dialog of its own, in the buyer's language, with a back button and the consent box left for the buyer", async ({
    appPage,
    authPage,
    page,
    request,
  }) => {
    await authPage.gotoSignUp()
    const { userId } = await signUp({ authPage, page, request })
    await appPage.open(`/pl-PL${ROUTES.APP.LICENSE}`)
    for (const colorScheme of COLOR_SCHEMES) {
      await page.emulateMedia({ colorScheme })
      expect(await accessibilityViolations(page)).toEqual([])
    }

    await page.getByRole("button", { exact: true, name: "Wybierz pakiet Podstawa" }).click()

    await expect(checkoutOverlay(page)).toHaveAttribute("title", "Płatność przez Polar")
    await expect(page).toHaveURL(`/pl-PL${ROUTES.APP.LICENSE}`)
    const [checkout] = await startedCheckouts({ customer: userId, request })
    expect(checkout).toMatchObject({
      custom_field_data: {},
      locale: "pl",
      return_url: new URL(`/pl-PL${ROUTES.APP.LICENSE}`, page.url()).href,
    })

    await appPage.open(`/uk-UA${ROUTES.APP.LICENSE}`)
    await expect(page.getByText("Сторінка оплати відкриється англійською.", { exact: false })).toBeVisible()
    await page.getByRole("button", { exact: true, name: "Придбати Core" }).click()
    await expect(checkoutOverlay(page)).toHaveAttribute("title", "Оплата через Polar")
    const checkouts = await startedCheckouts({ customer: userId, request })
    expect(checkouts.at(-1)).toMatchObject({ locale: POLAR_CHECKOUT_DEFAULT_LANGUAGE })
  })

  test("while Polar's checkout is open, the page behind it is hidden from screen readers without being inert, and Tab never leaves the focus on it", async ({
    appPage,
    authPage,
    browserName,
    page,
  }) => {
    await authPage.signIn(TEST_CUSTOMER.email)
    await expect(page).toHaveURL(ROUTES.APP.INDEX)
    await appPage.open(ROUTES.APP.LICENSE)

    await page.getByRole("button", { exact: true, name: "Get Core" }).click()

    await expect(checkoutOverlay(page)).toBeFocused()
    expect(await pageRootHidden(page)).toBe("true")
    expect(await isPageInert(page)).toBe(false)
    const key = tabToLinksKey(browserName)
    const steps = (await checkoutOverlayFrame(page).locator(FOCUSABLE).count()) + TAB_STEPS_PAST_THE_FRAME
    for (const press of [...Array.from({ length: steps }, () => key), ...Array.from({ length: steps }, () => `Shift+${key}`)]) {
      await page.keyboard.press(press)
      await expect.poll(() => isFocusOffThePage(page), press).toBe(true)
    }

    await closeCheckoutOverlay(page)
    await expect(checkoutOverlay(page)).toHaveCount(0)
    expect(await pageRootHidden(page)).toBeNull()
  })

  test("closing Polar's checkout without paying leaves the buyer where they were, with the button ready and focused", async ({
    appPage,
    authPage,
    page,
  }) => {
    await authPage.signIn(TEST_CUSTOMER.email)
    await expect(page).toHaveURL(ROUTES.APP.INDEX)
    await appPage.open(ROUTES.APP.LICENSE)
    await markPage(page)
    const button = page.getByRole("button", { exact: true, includeHidden: true, name: "Get Core" })

    await button.click()

    await expect(checkoutOverlay(page)).toBeFocused()
    await expect(button).toBeEnabled()
    for (const colorScheme of COLOR_SCHEMES) {
      await page.emulateMedia({ colorScheme })
      expect(await accessibilityViolations(page)).toEqual([])
    }

    await closeCheckoutOverlay(page)

    await expect(checkoutOverlay(page)).toHaveCount(0)
    await expect(button).toBeFocused()
    await expect(button).toBeEnabled()
    await expect(page).toHaveURL(ROUTES.APP.LICENSE)
    await expect(page.getByRole("heading", { name: "Payment received" })).toHaveCount(0)
    expect(await isSamePage(page)).toBe(true)
  })

  test("a browser that cannot show Polar's checkout over the page goes to Polar's checkout page instead", async ({
    appPage,
    authPage,
    context,
    page,
  }) => {
    await refusePolarCheckoutEmbedding(context)
    await authPage.signIn(TEST_CUSTOMER.email)
    await expect(page).toHaveURL(ROUTES.APP.INDEX)
    await appPage.open(ROUTES.APP.LICENSE)

    await page.getByRole("button", { exact: true, name: "Get Core" }).click()

    await page.waitForURL(isPolarCheckoutPage, { timeout: CHECKOUT_OVERLAY_GRACE_MS * 2 })
    await expect(page.getByRole("heading", { name: "Polar checkout test double" })).toBeVisible()
  })

  test("a buyer who pays on Polar's own checkout page comes back without Polar's customer session token in any address, signed in or not", async ({
    appPage,
    authPage,
    context,
    origin,
    page,
    request,
  }) => {
    await refusePolarCheckoutEmbedding(context)
    await authPage.gotoSignUp()
    const { email, userId } = await signUp({ authPage, page, request })
    await appPage.open(ROUTES.APP.LICENSE)
    await page.getByRole("button", { exact: true, name: "Get Core" }).click()
    await page.waitForURL(isPolarCheckoutPage, { timeout: CHECKOUT_OVERLAY_GRACE_MS * 2 })
    const [checkout] = await startedCheckouts({ customer: userId, request })
    assert.ok(checkout)
    const success = `${ROUTES.APP.INDEX}?checkoutId=${checkout.id}&tier=${LICENSE_TIER.CORE}`
    const fromPolar = new URL(`${success}&${POLAR_CUSTOMER_SESSION_TOKEN_PARAM}=${POLAR_CUSTOMER_SESSION_TOKEN}`, origin).href
    const carriers: string[] = []
    page.on("request", (sent) => {
      if (`${sent.url()} ${sent.headers()["referer"] ?? ""}`.includes(POLAR_CUSTOMER_SESSION_TOKEN)) {
        carriers.push(sent.url())
      }
    })

    await payOnPolarCheckoutPage(page)

    await expect(page).toHaveURL(success)
    await expect(page.getByRole("heading", { name: "Payment received" })).toBeVisible()

    await context.clearCookies()
    await authPage.open(fromPolar)

    await expect(page).toHaveURL(`${ROUTES.AUTH.SIGN_IN}?${new URLSearchParams({ redirect: success }).toString()}`)
    expect(await page.content()).not.toContain(POLAR_CUSTOMER_SESSION_TOKEN)
    await authPage.emailField().fill(email)
    await authPage.passwordField().fill(SIGN_UP_PASSWORD)
    await authPage.signInSubmitButton().click()
    await expect(page).toHaveURL(success)
    await expect(page.getByRole("heading", { name: "Payment received" })).toBeVisible()
    expect(carriers).toStrictEqual([fromPolar, fromPolar])
  })

  test("a slow activation ends in an honest message with the contact email and checkout reference", async ({ appPage, authPage, page }) => {
    await page.setExtraHTTPHeaders(clientHeaders())
    await page.clock.install()
    await authPage.gotoSignIn()
    await authPage.emailField().fill(TEST_CUSTOMER.email)
    await authPage.passwordField().fill(TEST_PASSWORD)
    await authPage.signInSubmitButton().click()
    await expect(page).toHaveURL("/app")

    await appPage.open(`/app/license?checkoutId=${TEST_CHECKOUT_ID}`)
    const activation = page.getByRole("region").filter({ has: page.getByRole("heading", { name: "Payment received" }) })
    await expect(activation).toBeVisible()
    await expect(page.getByRole("region", { name: "Get your licence" })).toHaveCount(0)
    await waitForHydration(activation)

    await page.clock.fastForward("01:05")

    await expect(page.getByRole("heading", { name: "Activation is taking longer than usual" })).toBeVisible()
    await expect(page.getByRole("link", { name: CONTACT_EMAIL })).toHaveAttribute("href", `mailto:${CONTACT_EMAIL}`)
    await expect(page.getByText(TEST_CHECKOUT_ID, { exact: true })).toBeVisible()
    await expect(page.getByRole("button", { name: "Check again" })).toBeEnabled()
    for (const colorScheme of COLOR_SCHEMES) {
      await page.emulateMedia({ colorScheme })
      expect(await accessibilityViolations(page)).toEqual([])
    }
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
    await expect(page).toHaveURL("/app")

    await appPage.open(`/app/license?checkoutId=${TEST_CHECKOUT_ID}`)
    const activation = page.getByRole("region").filter({ has: page.getByRole("heading", { level: 2 }) })
    await waitForHydration(activation)

    await expect(activation.getByRole("heading", { level: 2 })).toHaveText("Payment received")
    expect(errors).toEqual([])
  })

  test("a page left open after buying refuses a second checkout and shows the license instead", async ({
    appPage,
    authPage,
    landingPage,
    page,
    request,
  }) => {
    await authPage.gotoSignUp()
    const { userId } = await signUp({ authPage, page, request })
    await expect(page).toHaveURL("/app")
    await appPage.open("/app/license")
    await expect(page.getByRole("button", { exact: true, name: "Get Core" })).toBeEnabled()

    await deliverPaidOrder({ order: { tier: LICENSE_TIER.CORE, userId }, request })
    await page.getByRole("button", { exact: true, name: "Get Core" }).click()

    await expect(
      page.getByText(
        "You already have an active licence. To upgrade, choose a higher tier on your licence page; to move to a lower one, email hello@saasyland.com.",
      ),
    ).toBeVisible()
    await expect(page.getByRole("definition").filter({ hasText: /^Core$/u })).toBeVisible()
    await expect(page.getByRole("region", { name: "Get your licence" })).toHaveCount(0)

    await landingPage.goto()
    await page.locator("#pricing").getByRole("link", { exact: true, name: "Get Complete" }).click()
    await expect(page).toHaveURL(`/app?tier=${LICENSE_TIER.COMPLETE}`)
    await appPage.waitForAppReady()
    await expect(page.getByRole("heading", { exact: true, level: 2, name: "Licence" })).toBeVisible()
    await expect(page.getByRole("button", { name: "Continue to checkout" })).toHaveCount(0)
  })

  for (const tier of LICENSE_TIERS) {
    test(`a ${tier} purchase grants the licence and its key, and its email says how to start`, async ({
      appPage,
      authPage,
      page,
      request,
    }) => {
      await authPage.gotoSignUp()
      const { email, userId } = await signUp({ authPage, page, request })

      await buyLicense({ purchase: { tier, userId }, request })
      await appPage.open(ROUTES.APP.LICENSE)

      await expect(page.getByRole("button", { name: "Copy licence key" })).toBeVisible()
      for (const { command } of CLI_KEY_LINES) {
        await expect(page.getByRole("button", { name: `Copy ${command}` })).toBeVisible()
      }

      const confirmation = await expectPurchaseConfirmation({ recipient: email, request })
      expect(confirmation).toContain("Get started")
      expect(confirmation.includes(`${ROUTES.COURSES}"`)).toBe(COURSE_TIERS.has(tier))
    })
  }

  test("the first steps tick off as the buyer copies the key, activates it and generates a project", async ({
    appPage,
    authPage,
    origin,
    page,
    readClipboard,
    request,
  }) => {
    await authPage.gotoSignUp()
    const { userId } = await signUp({ authPage, page, request })
    await buyLicense({ purchase: { tier: LICENSE_TIER.CORE, userId }, request })
    await appPage.open(ROUTES.APP.LICENSE)
    await waitForHydration(checklist(page))
    await expect(checklist(page).getByRole("progressbar", { name: "1 of 3 done" })).toBeVisible()
    await showLicenseKey(page)
    const copyKey = page.getByRole("button", { name: "Copy licence key" })
    const key = await copyKey.locator("xpath=..").locator("code").innerText()

    await copyKey.click()
    expect(await readClipboard()).toBe(key)
    for (const { command } of CLI_SETUP_LINES) {
      await page.getByRole("button", { name: `Copy ${command}` }).click()
      expect(await readClipboard()).toBe(command)
    }

    const machine = await deriveMachineId(ACTIVATION_KIND.MACHINE, [crypto.randomUUID()])
    const connection = { credentials: { key, machine }, origin }
    const activationRequest = apiRequest(
      API_ENDPOINT.ACTIVATE,
      { body: { cliVersion: "0.1.0", kind: ACTIVATION_KIND.MACHINE, label: "e2e-first-steps", platform: PLATFORM.LINUX } },
      connection,
    )

    const activation = await readApiResponse(API_ENDPOINT.ACTIVATE, await fetch(fromOwnAddress(activationRequest)))
    if (!activation.success) {
      throw new Error("The purchased key did not activate")
    }

    await expect(stepDone({ page, title: "Activate the key on your machine" })).toBeAttached()
    await expect(checklist(page).getByRole("progressbar", { name: "2 of 3 done" })).toBeVisible()

    const bundleRequest = apiRequest(
      API_ENDPOINT.BUNDLE,
      { body: { answers: STACK_DEFAULTS, version: TEST_BUNDLE.version }, params: { activationId: activation.data.activationId } },
      connection,
    )
    const bundle = await readApiResponse(API_ENDPOINT.BUNDLE, await fetch(fromOwnAddress(bundleRequest)))
    expect(bundle.success).toBe(true)
    await expect(stepDone({ page, title: "Generate your first project" })).toBeAttached()
    await expect(checklist(page).getByRole("progressbar", { name: "3 of 3 done" })).toBeVisible()
    for (const colorScheme of COLOR_SCHEMES) {
      await page.emulateMedia({ colorScheme })
      expect(await accessibilityViolations(page)).toEqual([])
    }
  })

  test("a refunded licence says so without its key, commands or a pending key, offers a new one on the licence page and is named on the overview", async ({
    appPage,
    authPage,
    page,
    request,
  }) => {
    await authPage.gotoSignUp()
    const { userId } = await signUp({ authPage, page, request })
    const { refund } = await buyLicense({ purchase: { tier: LICENSE_TIER.CORE, userId }, request })
    await refund()

    await appPage.open(ROUTES.APP.LICENSE)

    await expect(page.getByText("This licence was refunded, so its key no longer works.", { exact: false })).toBeVisible()
    await expect(page.getByRole("link", { name: "Buy a new licence" })).toHaveAttribute("href", "#license-offer")
    await expect(page.getByRole("link", { name: "Email support" })).toHaveAttribute("href", `mailto:${CONTACT_EMAIL}`)
    await expect(page.getByRole("button", { name: "Copy licence key" })).toHaveCount(0)
    await expect(page.getByText("Your key is being issued.", { exact: false })).toHaveCount(0)
    await expect(page.getByRole("region", { name: "Get your licence" })).toBeVisible()
    for (const colorScheme of COLOR_SCHEMES) {
      await page.emulateMedia({ colorScheme })
      expect(await accessibilityViolations(page)).toEqual([])
    }

    await appPage.open(ROUTES.APP.INDEX)
    await expect(checklist(page)).toHaveCount(0)
    await expect(licenceSummary(page).getByText("Refunded", { exact: true })).toBeVisible()
    await expect(page.getByRole("heading", { exact: true, level: 2, name: "Quick start" })).toHaveCount(0)
  })

  test("a Core owner who picks Complete pays the difference and keeps the key, now with Complete's machines", async ({
    appPage,
    authPage,
    page,
    request,
  }) => {
    await authPage.gotoSignUp()
    const { userId } = await signUp({ authPage, page, request })
    await buyLicense({ purchase: { tier: LICENSE_TIER.CORE, userId }, request })
    await appPage.open(ROUTES.APP.LICENSE)
    await showLicenseKey(page)
    const key = await page.getByRole("button", { name: "Copy licence key" }).locator("xpath=..").locator("code").innerText()

    await page.getByRole("link", { name: "Upgrade to Complete" }).click()
    await expect(page).toHaveURL(`${ROUTES.APP.LICENSE}?tier=${LICENSE_TIER.COMPLETE}`)
    const card = page.getByRole("region", { name: "Upgrade to Complete" })
    await expect(card).toBeVisible()
    const difference = LICENSE_TEST_PRICES[LICENSE_TIER.COMPLETE] - LICENSE_TEST_PRICES[LICENSE_TIER.CORE]
    await expect(card.getByText(`$${String(difference)}`, { exact: true })).toBeVisible()
    await expect(card.getByText("Your key stays the same and then activates up to 5 machines instead of 3.")).toBeVisible()
    for (const colorScheme of COLOR_SCHEMES) {
      await page.emulateMedia({ colorScheme })
      expect(await accessibilityViolations(page)).toEqual([])
    }

    await card.getByRole("button", { name: "Upgrade to Complete" }).click()
    await expect(checkoutOverlay(page)).toBeFocused()
    const [upgrade] = await startedCheckouts({ customer: userId, request })
    assert.ok(upgrade)
    expect(upgrade).toMatchObject({
      allow_discount_codes: false,
      total_amount: toMinorUnits({ amount: difference, currency: DEFAULT_CURRENCY_CODE }),
    })
    await expectNoDiscountField(page)
    const sawCoreThanks = await appPage.watchForText("Thank you for buying Core.")
    await payInCheckoutOverlay(page)
    await expect(page).toHaveURL(`/app?checkoutId=${upgrade.id}&tier=${LICENSE_TIER.COMPLETE}`)
    await expect(page.getByRole("heading", { name: "Payment received" })).toBeVisible()
    await expect(page.getByRole("region", { name: "Upgrade to Complete" })).toHaveCount(0)

    await payCheckout({ checkout: upgrade.id, request })

    await expect(page.getByText("Thank you for buying Complete.", { exact: false })).toBeVisible()
    expect(await sawCoreThanks()).toBe(false)
    await appPage.open(ROUTES.APP.LICENSE)
    await expect(page.getByRole("definition").filter({ hasText: /^Complete$/u })).toBeVisible()
    await showLicenseKey(page)
    await expect(page.getByText(key, { exact: true })).toBeVisible()
    await expect(page.getByText("0 of 5", { exact: true })).toBeVisible()
    await expect(page.getByRole("link", { name: "Upgrade to Agency" })).toBeVisible()
    await expect(page.getByRole("link", { name: "Upgrade to Complete" })).toHaveCount(0)
  })

  test("a Core owner whose order was copied before the copy kept its amounts is offered the same upgrade price, read from Polar", async ({
    appPage,
    authPage,
    page,
    request,
  }) => {
    await authPage.gotoSignUp()
    const { userId } = await signUp({ authPage, page, request })
    const { orderId } = await buyLicense({ purchase: { tier: LICENSE_TIER.CORE, userId }, request })
    await dropOrderAmounts({ order: orderId, request })

    await appPage.open(`${ROUTES.APP.LICENSE}?tier=${LICENSE_TIER.COMPLETE}`)
    const card = page.getByRole("region", { name: "Upgrade to Complete" })
    const difference = LICENSE_TEST_PRICES[LICENSE_TIER.COMPLETE] - LICENSE_TEST_PRICES[LICENSE_TIER.CORE]
    await expect(card.getByText(`$${String(difference)}`, { exact: true })).toBeVisible()

    await card.getByRole("button", { name: "Upgrade to Complete" }).click()
    await expect(checkoutOverlay(page)).toBeFocused()
    const [upgrade] = await startedCheckouts({ customer: userId, request })
    assert.ok(upgrade)
    expect(upgrade).toMatchObject({ total_amount: toMinorUnits({ amount: difference, currency: DEFAULT_CURRENCY_CODE }) })
  })

  test("a key that arrives while the licence page is open shows its machine limit at once, without a reload", async ({
    appPage,
    authPage,
    page,
    request,
  }) => {
    await authPage.gotoSignUp()
    const { userId } = await signUp({ authPage, page, request })
    const { issueKey } = await orderLicense({ purchase: { tier: LICENSE_TIER.CORE, userId }, request })
    await appPage.open(ROUTES.APP.LICENSE)
    const pending = page.getByText("Your key is being issued. It appears here by itself in a few seconds.", { exact: true })
    await expect(pending).toBeVisible()
    await waitForHydration(pending)
    await expect(page.getByRole("heading", { name: "Machines" })).toHaveCount(0)
    await markPage(page)
    const sawNoLimit = await appPage.watchForText("0 of 0")

    await issueKey()

    await expect(page.getByRole("button", { name: "Copy licence key" })).toBeVisible()
    await expect(page.getByText(`0 of ${String(LICENSE_ACTIVATION_LIMITS[LICENSE_TIER.CORE])}`, { exact: true })).toBeVisible()
    expect(await sawNoLimit()).toBe(false)
    expect(await isSamePage(page)).toBe(true)
  })

  test("a key that does not arrive ends the wait with the support address, and checking again shows it once it is issued", async ({
    appPage,
    authPage,
    page,
    request,
  }) => {
    await page.clock.install()
    await authPage.gotoSignUp()
    const { userId } = await signUp({ authPage, page, request })
    const { issueKey } = await orderLicense({ purchase: { tier: LICENSE_TIER.CORE, userId }, request })
    await appPage.open(ROUTES.APP.LICENSE)
    const pending = page.getByText("Your key is being issued. It appears here by itself in a few seconds.", { exact: true })
    await expect(pending).toBeVisible()
    await waitForHydration(pending)

    const retry = page.getByRole("button", { name: "Check again" }).first()
    await expect
      .poll(async () => {
        await page.clock.fastForward(LICENSE_KEY_WAIT_MS)

        return retry.isVisible()
      })
      .toBe(true)
    await expect(pending).toHaveCount(0)
    await expect(page.getByRole("link", { name: CONTACT_EMAIL }).first()).toHaveAttribute("href", `mailto:${CONTACT_EMAIL}`)

    await issueKey()
    await retry.click()
    await expect(page.getByRole("button", { name: "Copy licence key" }).first()).toBeVisible()
  })

  for (const tier of LICENSE_TIERS) {
    const { cta, name } = pricingMessages.tiers[tier]

    test(`a ${tier} checkout charges the full price to the signed-in account, and the ticked consent ends in an active ${tier} licence and its confirmation`, async ({
      appPage,
      authPage,
      page,
      request,
    }) => {
      await authPage.gotoSignUp()
      const { email, userId } = await signUp({ authPage, page, request })
      await appPage.open(ROUTES.APP.LICENSE)

      await page.getByRole("button", { exact: true, name: cta }).click()

      await expect(checkoutOverlay(page)).toBeFocused()
      const [checkout] = await startedCheckouts({ customer: userId, request })
      assert.ok(checkout)
      expect(checkout).toMatchObject({
        customer_email: email,
        discount_id: null,
        external_customer_id: userId,
        locale: "en",
        product_id: TEST_PRODUCT_IDS[tier],
        total_amount: toMinorUnits({ amount: LICENSE_TEST_PRICES[tier], currency: DEFAULT_CURRENCY_CODE }),
      })
      await payInCheckoutOverlay(page)
      await expect(page.getByRole("heading", { name: "Payment received" })).toBeVisible()
      await payCheckout({ checkout: checkout.id, request })

      await expect(page.getByRole("heading", { name: "Your licence is active" })).toBeVisible()
      await expect(page.getByText(`Thank you for buying ${name}.`, { exact: false })).toBeVisible()
      const confirmation = await expectPurchaseConfirmation({ recipient: email, request })
      expect(confirmation).toContain(purchaseEmailMessages.subject.replace("{tier}", name))
      expect(confirmation).toContain("so the right of withdrawal does not apply to this order")
      await appPage.open(ROUTES.APP.LICENSE)
      await expect(page.getByRole("definition").filter({ hasText: new RegExp(`^${name}$`, "u") })).toBeVisible()
      await expect(page.getByRole("button", { name: "Copy licence key" })).toBeVisible()
      await expect(page.getByText(IMMEDIATE_SUPPLY)).toBeVisible()
    })
  }

  test("a buyer on the Polish site checks out in Polish and receives the purchase confirmation in Polish", async ({
    appPage,
    authPage,
    page,
    request,
  }) => {
    const { cta, name } = polishPricingMessages.tiers[LICENSE_TIER.CORE]
    await authPage.gotoSignUp()
    const { email, userId } = await signUp({ authPage, page, request })
    await appPage.open(`/pl-PL${ROUTES.APP.LICENSE}`)

    await page.getByRole("button", { exact: true, name: cta }).click()

    await expect(checkoutOverlay(page)).toBeFocused()
    const [checkout] = await startedCheckouts({ customer: userId, request })
    assert.ok(checkout)
    expect(checkout).toMatchObject({ locale: "pl", metadata: { [ORDER_CHECKOUT_METADATA.LOCALE]: "pl-PL" } })
    await payInCheckoutOverlay(page)
    await payCheckout({ checkout: checkout.id, request })

    const confirmation = await expectPurchaseConfirmation({ recipient: email, request })
    expect(confirmation).toContain(polishPurchaseEmailMessages.subject.replace("{tier}", name))
    expect(confirmation).toContain('lang="pl-PL"')
    expect(confirmation).toContain(`/pl-PL${ROUTES.APP.LICENSE}`)
  })

  test("a buyer from a regional-price country pays the whole-dollar price the cards show, or the full price after declining it", async ({
    appPage,
    authPage,
    page,
    request,
  }) => {
    const country = "IN"
    await authPage.gotoSignUp()
    const { userId } = await signUp({ authPage, page, request })
    await page.setExtraHTTPHeaders({ [COUNTRY_HEADER]: country })
    await appPage.open(ROUTES.APP.LICENSE)
    const price = testRegionalPrice({ country, price: LICENSE_TEST_PRICES[LICENSE_TIER.CORE] })
    await expect(page.getByRole("region", { name: "Get your licence" }).locator(".pv-regional:visible").first()).toHaveText(
      `$${String(price)}`,
    )

    await page.getByRole("button", { exact: true, name: "Get Core" }).click()

    await expect(checkoutOverlay(page)).toBeFocused()
    const [checkout] = await startedCheckouts({ customer: userId, request })
    expect(checkout).toMatchObject({
      allow_discount_codes: false,
      total_amount: toMinorUnits({ amount: price, currency: DEFAULT_CURRENCY_CODE }),
    })
    await expectNoDiscountField(page)

    await appPage.open(ROUTES.APP.LICENSE)
    const offer = page.getByRole("checkbox", { name: /with regional pricing\.$/u })
    await page.locator("label").filter({ has: offer }).click()
    await expect(offer).not.toBeChecked()
    await page.getByRole("button", { exact: true, name: "Get Core" }).click()

    await expect(checkoutOverlay(page)).toBeFocused()
    const [, declined] = await startedCheckouts({ customer: userId, request })
    expect(declined).toMatchObject({
      allow_discount_codes: true,
      total_amount: toMinorUnits({ amount: LICENSE_TEST_PRICES[LICENSE_TIER.CORE], currency: DEFAULT_CURRENCY_CODE }),
    })
    await expect(discountField(page)).toBeVisible()
  })

  test("a buyer at the full price enters a discount code created in the admin on Polar's checkout and pays the discounted price", async ({
    appPage,
    authPage,
    page,
    request,
  }) => {
    const code = await createDiscountCode({ appPage, page })
    await authPage.gotoSignUp()
    const { email, userId } = await signUp({ authPage, page, request })
    await appPage.open(ROUTES.APP.LICENSE)
    const fullPrice = toMinorUnits({ amount: LICENSE_TEST_PRICES[LICENSE_TIER.CORE], currency: DEFAULT_CURRENCY_CODE })
    const discounted = fullPrice - (fullPrice * DISCOUNT_PERCENT) / PERCENT
    const money = new Intl.NumberFormat("en-US", { currency: DEFAULT_CURRENCY_CODE, style: "currency" })

    await page.getByRole("button", { exact: true, name: "Get Core" }).click()
    await expect(checkoutOverlay(page)).toBeFocused()
    const frame = checkoutOverlayFrame(page)
    await frame.getByLabel(POLAR_CHECKOUT_DOUBLE.DISCOUNT_CODE).fill("NOSUCHCODE")
    await frame.getByRole("button", { name: POLAR_CHECKOUT_DOUBLE.APPLY }).click()
    await expect(frame.getByRole("alert")).toHaveText(POLAR_CHECKOUT_DOUBLE.REFUSED)
    await frame.getByLabel(POLAR_CHECKOUT_DOUBLE.DISCOUNT_CODE).fill(code.toLowerCase())
    await frame.getByRole("button", { name: POLAR_CHECKOUT_DOUBLE.APPLY }).click()
    await expect(frame.getByText(`${POLAR_CHECKOUT_DOUBLE.TOTAL} ${money.format(discounted / PERCENT)}`)).toBeVisible()

    const [checkout] = await startedCheckouts({ customer: userId, request })
    assert.ok(checkout)
    expect(checkout).toMatchObject({ allow_discount_codes: true, total_amount: discounted })
    await payInCheckoutOverlay(page)
    await expect(page.getByRole("heading", { name: "Payment received" })).toBeVisible()
    await payCheckout({ checkout: checkout.id, request })

    await expect(page.getByText("Thank you for buying Core.", { exact: false })).toBeVisible()
    expect(await expectPurchaseConfirmation({ recipient: email, request })).toContain(money.format(discounted / PERCENT))
  })
})
