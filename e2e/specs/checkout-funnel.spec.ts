import type { APIRequestContext, Locator, Page } from "@playwright/test"
import assert from "node:assert/strict"

import { POLAR } from "~/src/integrations/polar/polar.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { CLI } from "~/src/modules/_core/constants/cli"
import { HTTP } from "~/src/modules/_core/constants/http"
import { LICENSE } from "~/src/modules/license/license.constants"
import { ORDER } from "~/src/modules/order/order.constants"

import { TEST_ACCOUNTS, TEST_CUSTOMER } from "~/e2e/data/accounts"
import { TEST_PAID_LESSON, testLessonPath } from "~/e2e/data/courses"
import { expectAccessibleInEveryColorScheme } from "~/e2e/fixtures/accessibility"
import { clientHeaders } from "~/e2e/fixtures/address"
import { expect, signedInUserId, test } from "~/e2e/fixtures/auth"
import { checklist, expectSamePage, licenceTier, markPage, pendingKey } from "~/e2e/fixtures/checkout"
import { expectVerificationEmail } from "~/e2e/fixtures/emails"
import { signInWithUnconfirmedGitHub } from "~/e2e/fixtures/github"
import { deliverPaidOrder, startedCheckouts } from "~/e2e/fixtures/license"
import { expectPurchaseConfirmation } from "~/e2e/fixtures/license-emails"
import {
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
import { SIGN_UP_PASSWORD, signUpAndVerify } from "~/e2e/fixtures/sign-up"
import type { AuthPage } from "~/e2e/pages/auth-page"
import { APP_NAVIGATION_WAIT_UNTIL, type BasePage, tabToLinksKey } from "~/e2e/pages/base-page"
import pricingMessages from "~/messages/en-US/components.custom.pricing.json" with { type: "json" }
import purchaseEmailMessages from "~/messages/en-US/emails.purchase-confirmation-email.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const OVERLAY_TITLE = "Polar checkout"
const FOCUSABLE = "a[href], button, input, select, textarea"
const TAB_STEPS_PAST_THE_FRAME = 2
const PAID_LESSON = testLessonPath(TEST_PAID_LESSON.slug)
const COMPLETE_OFFER = `${ROUTES.APP.INDEX}?tier=${LICENSE.TIER.COMPLETE}`

const completeOffer = (page: Page): Locator => page.getByRole("region", { name: "Continue with Complete" })

const confirmToWatch = (page: Page): Locator => page.getByRole("heading", { name: "Confirm your email to watch" })

const keyAfterConfirming = (scope: Locator): Locator =>
  scope.getByText("Your key appears here once you confirm your email address.", { exact: false })

const pageRootHidden = (page: Page): Promise<string | null> =>
  page.evaluate(() => document.querySelector("main")?.closest("body > *")?.getAttribute("aria-hidden") ?? null)

const isPageInert = (page: Page): Promise<boolean> =>
  page.evaluate(
    () =>
      [...document.body.children].some((element) => element instanceof HTMLElement && element.inert) ||
      Boolean(document.querySelector("main")?.closest("[inert]")),
  )

const isFocusOffThePage = (page: Page): Promise<boolean> =>
  checkoutOverlay(page).evaluate((frame) => document.activeElement === frame || document.activeElement === document.body)

const signUpHere = async ({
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

  return { email, userId: await signedInUserId(page) }
}

const openOffer = async ({
  appPage,
  authPage,
  page,
}: {
  readonly appPage: BasePage
  readonly authPage: AuthPage
  readonly page: Page
}): Promise<void> => {
  await authPage.signIn(TEST_CUSTOMER.email)
  await expect(page).toHaveURL(ROUTES.APP.INDEX)
  await appPage.open(ROUTES.APP.LICENSE)
}

const requestsCarrying = ({ page, token }: { readonly page: Page; readonly token: string }): string[] => {
  const carriers: string[] = []
  page.on("request", (sent) => {
    if (`${sent.url()} ${sent.headers()["referer"] ?? ""}`.includes(token)) {
      carriers.push(sent.url())
    }
  })

  return carriers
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

      await expect(page).toHaveURL(`/app?tier=${LICENSE.TIER.CORE}`)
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
    const { email, userId } = await test.step("pick Complete on the landing page, sign up and return to its offer", async () => {
      await landingPage.goto()
      await page.locator("#pricing").getByRole("link", { exact: true, name: "Get Complete" }).click()
      await expect(page).toHaveURL(`/auth/sign-up?redirect=${encodeURIComponent(COMPLETE_OFFER)}`)
      await authPage.waitForAppReady()
      const buyer = await signUpHere({ authPage, page, request })
      await expect(page).toHaveURL(COMPLETE_OFFER)
      await appPage.waitForAppReady()
      await expect(page.getByRole("region", { name: "Confirm your email" })).toHaveCount(0)
      await expect(completeOffer(page).getByText(/^You pay on Polar, our Merchant of Record\./u)).toBeVisible()

      return buyer
    })

    await test.step("open Polar's checkout over the page", async () => {
      await markPage(page)
      await completeOffer(page).getByRole("button", { name: "Continue to checkout" }).click()

      await expect(checkoutOverlay(page)).toBeFocused()
      await expect(checkoutOverlay(page)).toHaveAttribute("title", OVERLAY_TITLE)
      await expect(page).toHaveURL(COMPLETE_OFFER)
      await expect(page.locator("dialog, [role=dialog]").filter({ visible: true })).toHaveCount(0)
      const [checkout] = await startedCheckouts({ customer: userId, request })
      expect(checkout).toMatchObject({
        custom_field_data: {},
        embed_origin: new URL(page.url()).origin,
        locale: "en",
        metadata: { [ORDER.CHECKOUT.METADATA.LOCALE]: I18N.SUPPORTED_LOCALE.EN_US },
        return_url: new URL(COMPLETE_OFFER, page.url()).href,
      })
    })

    await test.step("pay, and see the payment received on the same page", async () => {
      await payInCheckoutOverlay(page)

      await expect(page).toHaveURL(new RegExp(String.raw`/app\?checkoutId=[\da-f-]{36}&tier=${LICENSE.TIER.COMPLETE}$`, "u"))
      await expect(checkoutOverlay(page)).toHaveCount(0)
      await expect(page.getByRole("heading", { name: "Payment received" })).toBeVisible()
      await expect(page.getByRole("button", { name: "Get Core" })).toHaveCount(0)
      await expectSamePage(page)
    })

    await test.step("Polar's order makes the licence active and sends the confirmation", async () => {
      await deliverPaidOrder({ order: { tier: LICENSE.TIER.COMPLETE, userId, withdrawalConsent: true }, request })

      await expect(page.getByRole("heading", { name: "Your licence is active" })).toBeVisible()
      await expect(page.getByText("Thank you for buying Complete. These steps take you to your first project.")).toBeVisible()
      await expect(checklist(page)).toBeVisible()
      const confirmation = await expectPurchaseConfirmation({ recipient: email, request })
      expect(confirmation).toContain(purchaseEmailMessages.subject.replace("{tier}", pricingMessages.tiers.complete.name))
      expect(confirmation).toContain("so the right of withdrawal does not apply to this order")
      expect(confirmation).toContain("if you have not generated a project with the CLI or opened a paid lesson")
      expect(confirmation).toContain(CLI.LINE.INIT.command)
    })

    await test.step("the licence page shows Complete while its key is being issued", async () => {
      await appPage.open(ROUTES.APP.LICENSE)
      await expect(licenceTier({ name: "Complete", page })).toBeVisible()
      await expect(pendingKey(page)).toBeVisible()
      await expect(page.getByRole("link", { name: "Invoices and receipts" })).toHaveAttribute("href", ROUTES.APP.BILLING)
      await expectAccessibleInEveryColorScheme(page)
    })
  })

  test("a paid lesson's offer carries the lesson through sign-up and checkout, and comes back to it once the licence is active", async ({
    appPage,
    authPage,
    page,
    request,
  }) => {
    await appPage.open(PAID_LESSON)
    await expect(page.getByText("Complete · $399 one-time", { exact: true })).toBeVisible()
    await page.getByRole("link", { name: "Get Complete" }).click()
    await authPage.waitForAppReady()
    const { userId } = await signUpHere({ authPage, page, request })

    await expect(page).toHaveURL(`/app/license?redirect=${encodeURIComponent(PAID_LESSON)}&tier=${LICENSE.TIER.COMPLETE}`)
    await appPage.waitForAppReady()
    await completeOffer(page).getByRole("button", { name: "Continue to checkout" }).click()
    await payInCheckoutOverlay(page)
    await expect(page).toHaveURL(
      (url) => url.pathname === ROUTES.APP.INDEX && url.searchParams.has("checkoutId") && url.searchParams.get("redirect") === PAID_LESSON,
    )
    await deliverPaidOrder({ order: { tier: LICENSE.TIER.COMPLETE, userId, withdrawalConsent: true }, request })

    await expect(page.getByRole("link", { name: "Continue where you left off" })).toHaveAttribute("href", PAID_LESSON)
  })
})

test.describe("a buyer with an unconfirmed address", () => {
  test("who signed in with GitHub pays, and the key, the billing portal and paid lessons wait for the link", async ({
    appPage,
    authPage,
    page,
    request,
  }) => {
    const email = `github-buyer.${crypto.randomUUID()}@example.test`

    await test.step("sign in with GitHub and pay for Complete", async () => {
      await page.setExtraHTTPHeaders(clientHeaders())
      await signInWithUnconfirmedGitHub({ authPage, email, page })
      const userId = await signedInUserId(page)
      await expect(page.getByRole("region", { name: "Confirm your email" })).toContainText(email)

      await appPage.open(COMPLETE_OFFER)
      await completeOffer(page).getByRole("button", { name: "Continue to checkout" }).click()
      await payInCheckoutOverlay(page)
      await expect(page.getByRole("heading", { name: "Payment received" })).toBeVisible()
      await deliverPaidOrder({ order: { tier: LICENSE.TIER.COMPLETE, userId, withdrawalConsent: true }, request })
      await expect(page.getByRole("heading", { name: "Your licence is active" })).toBeVisible()
    })

    await test.step("see no key, on the overview or the licence page, and no billing portal", async () => {
      await expect(keyAfterConfirming(checklist(page))).toBeVisible()
      await expect(checklist(page).getByRole("button", { name: "Copy licence key" })).toHaveCount(0)

      await appPage.open(ROUTES.APP.LICENSE)
      await expect(keyAfterConfirming(page.getByRole("main"))).toBeVisible()
      await expect(page.getByRole("link", { name: "Invoices and receipts" })).toHaveAttribute("href", ROUTES.APP.BILLING)
      const response = await page.request.get(ROUTES.API.AUTH.CUSTOMER_PORTAL)
      expect(response.status()).toBe(HTTP.STATUS.FORBIDDEN)
      await expectAccessibleInEveryColorScheme(page)
    })

    await test.step("open the link in another tab, and the paid lesson plays by itself", async () => {
      await appPage.open(PAID_LESSON)
      await expect(confirmToWatch(page)).toBeVisible()
      await expect(page.locator("video")).toHaveCount(0)

      const lessonPlaylist = page.waitForResponse(/\.m3u8$/u)
      const link = await expectVerificationEmail({ recipient: email, request })
      const inbox = await page.context().newPage()
      await inbox.goto(link.toString(), { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
      await inbox.close()
      await expect(confirmToWatch(page)).toHaveCount(0)
      const playlistResponse = await lessonPlaylist
      expect(playlistResponse.status()).toBe(HTTP.STATUS.OK)
    })

    await test.step("the licence page waits for the key alone", async () => {
      await appPage.open(ROUTES.APP.LICENSE)
      await expect(page.getByRole("region", { name: "Confirm your email" })).toHaveCount(0)
      await expect(pendingKey(page)).toBeVisible()
      await expect(page.getByRole("link", { name: "Invoices and receipts" })).toBeVisible()
    })
  })

  test("who confirms it while a paid lesson is still loading sees the lesson open by itself", async ({
    appPage,
    authPage,
    page,
    request,
  }) => {
    await page.setExtraHTTPHeaders(clientHeaders())
    const email = `github-reader.${crypto.randomUUID()}@example.test`
    await signInWithUnconfirmedGitHub({ authPage, email, page })
    await deliverPaidOrder({ order: { tier: LICENSE.TIER.COMPLETE, userId: await signedInUserId(page), withdrawalConsent: true }, request })

    const releaseServerFunctions = await holdServerFunctions(page)
    await page.goto(PAID_LESSON, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await appPage.waitForAppReady()
    await expect(confirmToWatch(page)).toBeVisible()

    const inbox = await page.context().newPage()
    const link = await expectVerificationEmail({ recipient: email, request })
    await inbox.goto(link.toString(), { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    releaseServerFunctions()

    await expect(page.locator("video")).toHaveCount(1)
    await expect(confirmToWatch(page)).toHaveCount(0)
  })
})

test.describe("Polar's checkout over the page", () => {
  test("opens without a dialog of its own, in the buyer's language, with a back button and the consent box left for the buyer", async ({
    appPage,
    authPage,
    page,
    request,
  }) => {
    const { userId } = await signUpAndVerify({ authPage, page, request })

    await test.step("choose Core on the Polish licence page", async () => {
      await appPage.open(`/pl-PL${ROUTES.APP.LICENSE}`)
      await expectAccessibleInEveryColorScheme(page)
      await page.getByRole("button", { exact: true, name: "Wybierz pakiet Podstawa" }).click()

      await expect(checkoutOverlay(page)).toHaveAttribute("title", "Płatność przez Polar")
      await expect(page).toHaveURL(`/pl-PL${ROUTES.APP.LICENSE}`)
      const [polish] = await startedCheckouts({ customer: userId, request })
      expect(polish).toMatchObject({
        custom_field_data: {},
        locale: "pl",
        return_url: new URL(`/pl-PL${ROUTES.APP.LICENSE}`, page.url()).href,
      })
    })

    await test.step("choose Core on the Ukrainian licence page, which says that Polar answers in English", async () => {
      await appPage.open(`/uk-UA${ROUTES.APP.LICENSE}`)
      await expect(page.getByText("Сторінка оплати відкриється англійською.", { exact: false })).toBeVisible()
      await page.getByRole("button", { exact: true, name: "Придбати Core" }).click()

      await expect(checkoutOverlay(page)).toHaveAttribute("title", "Оплата через Polar")
      const [, ukrainian] = await startedCheckouts({ customer: userId, request })
      expect(ukrainian).toMatchObject({ locale: POLAR.CHECKOUT.LANGUAGES[I18N.DEFAULT_LOCALE] })
    })
  })

  test("hides the page behind it from screen readers without making it inert, and Tab never leaves the focus on it", async ({
    appPage,
    authPage,
    browserName,
    page,
  }) => {
    await openOffer({ appPage, authPage, page })

    await page.getByRole("button", { exact: true, name: "Get Core" }).click()

    await expect(checkoutOverlay(page)).toBeFocused()
    await expect.poll(() => pageRootHidden(page)).toBe("true")
    expect(await isPageInert(page)).toBe(false)
    const key = tabToLinksKey(browserName)
    const steps = (await checkoutOverlayFrame(page).locator(FOCUSABLE).count()) + TAB_STEPS_PAST_THE_FRAME
    for (const press of [...Array.from({ length: steps }, () => key), ...Array.from({ length: steps }, () => `Shift+${key}`)]) {
      await page.keyboard.press(press)
      await expect.poll(() => isFocusOffThePage(page), press).toBe(true)
    }

    await closeCheckoutOverlay(page)
    await expect(checkoutOverlay(page)).toHaveCount(0)
    await expect.poll(() => pageRootHidden(page)).toBeNull()
  })

  test("closed without paying leaves the buyer where they were, with the button ready and focused", async ({ appPage, authPage, page }) => {
    await openOffer({ appPage, authPage, page })
    await markPage(page)
    const button = page.getByRole("button", { exact: true, includeHidden: true, name: "Get Core" })

    await button.click()

    await expect(checkoutOverlay(page)).toBeFocused()
    await expect(button).toBeEnabled()
    await expectAccessibleInEveryColorScheme(page)

    await closeCheckoutOverlay(page)

    await expect(checkoutOverlay(page)).toHaveCount(0)
    await expect(button).toBeFocused()
    await expect(button).toBeEnabled()
    await expect(page).toHaveURL(ROUTES.APP.LICENSE)
    await expect(page.getByRole("heading", { name: "Payment received" })).toHaveCount(0)
    await expectSamePage(page)
  })
})

test.describe("Polar's own checkout page", () => {
  test("opens instead in a browser that cannot show the checkout over the page", async ({ appPage, authPage, context, page }) => {
    await refusePolarCheckoutEmbedding(context)
    await openOffer({ appPage, authPage, page })

    await page.getByRole("button", { exact: true, name: "Get Core" }).click()

    await page.waitForURL(isPolarCheckoutPage)
    await expect(page.getByRole("heading", { name: "Polar checkout test double" })).toBeVisible()
  })

  test("sends a buyer who paid back without Polar's customer session token in any address, signed in or not", async ({
    appPage,
    authPage,
    context,
    origin,
    page,
    request,
  }) => {
    await refusePolarCheckoutEmbedding(context)
    const { email, userId } = await signUpAndVerify({ authPage, page, request })
    const carriers = requestsCarrying({ page, token: POLAR_CUSTOMER_SESSION_TOKEN })

    const success = await test.step("pay on Polar's page and come back signed in", async () => {
      await appPage.open(ROUTES.APP.LICENSE)
      await page.getByRole("button", { exact: true, name: "Get Core" }).click()
      await page.waitForURL(isPolarCheckoutPage)
      const [checkout] = await startedCheckouts({ customer: userId, request })
      assert.ok(checkout)
      const path = `${ROUTES.APP.INDEX}?checkoutId=${checkout.id}&tier=${LICENSE.TIER.CORE}`
      await payOnPolarCheckoutPage(page)

      await expect(page).toHaveURL(path)
      await expect(page.getByRole("heading", { name: "Payment received" })).toBeVisible()

      return path
    })

    const fromPolar = new URL(`${success}&${POLAR.CUSTOMER_SESSION_TOKEN_PARAM}=${POLAR_CUSTOMER_SESSION_TOKEN}`, origin).href

    await test.step("come back signed out and sign in to the same payment", async () => {
      await context.clearCookies()
      await authPage.open(fromPolar)

      await expect(page).toHaveURL(`${ROUTES.AUTH.SIGN_IN}?${new URLSearchParams({ redirect: success }).toString()}`)
      expect(await page.content()).not.toContain(POLAR_CUSTOMER_SESSION_TOKEN)
      await authPage.emailField().fill(email)
      await authPage.passwordField().fill(SIGN_UP_PASSWORD)
      await authPage.signInSubmitButton().click()
      await expect(page).toHaveURL(success)
      await expect(page.getByRole("heading", { name: "Payment received" })).toBeVisible()
    })

    expect(carriers).toStrictEqual([fromPolar, fromPolar])
  })
})
