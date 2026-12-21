import type { APIRequestContext, BrowserContext, Page } from "@playwright/test"
import * as zod from "zod"

import { POLAR_CUSTOMER_PORTAL_PATH } from "~/src/platform/testing/lib/polar"

import { POLAR_DASHBOARD_HOSTS } from "~/src/integrations/polar/polar.boot"
import { POLAR_CUSTOMER_SESSION_TOKEN_PARAM } from "~/src/integrations/polar/polar.constants"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"

import { TEST_PASSWORD } from "~/e2e/data/accounts"
import { TEST_BILLING_PRODUCTS, TEST_BILLING_SHOWN, TEST_INVOICE, type TEST_INVOICES } from "~/e2e/data/billing"
import { COLOR_SCHEMES, accessibilityViolations } from "~/e2e/fixtures/accessibility"
import { clientHeaders } from "~/e2e/fixtures/address"
import { expect, signedInUserId, test } from "~/e2e/fixtures/auth"
import { expectVerificationEmail } from "~/e2e/fixtures/emails"
import { signInWithUnconfirmedGitHub } from "~/e2e/fixtures/github"
import { deliverAcceptedWebhook, signedWebhookSchema } from "~/e2e/fixtures/polar-webhooks"
import type { AuthPage } from "~/e2e/pages/auth-page"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"
import billingMessages from "~/messages/en-US/pages.billing.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const POLAR_HOSTS: ReadonlySet<string> = new Set(Object.values(POLAR_DASHBOARD_HOSTS))

const isPolarPage = ({ path, url }: { readonly path: string; readonly url: URL }): boolean =>
  url.protocol === "https:" && POLAR_HOSTS.has(url.host) && url.pathname === path

const invoicePath = (orderId: string): string => `/invoices/${orderId}.pdf`
const PORTAL_HEADING = "Polar customer portal test double"
const INVOICE_HEADING = "Polar invoice test double"

const purchaseSchema = zod.object({
  invoiceNumber: zod.string(),
  orderCreated: signedWebhookSchema,
  orderId: zod.string(),
  orderUpdated: signedWebhookSchema,
  subscriptionsCreated: zod.array(signedWebhookSchema),
  subscriptionsUpdated: zod.array(signedWebhookSchema),
})

interface Purchase {
  readonly invoice?: (typeof TEST_INVOICES)[number]
  readonly customer: string
  readonly product: string
}

const placeOrder = async ({
  purchase: { customer, invoice = TEST_INVOICE.ISSUED, product },
  request,
}: {
  readonly purchase: Purchase
  readonly request: APIRequestContext
}) => {
  const response = await request.get("/__test/polar/billing-purchase", {
    params: { customer, invoice, product },
  })
  expect(response.ok()).toBe(true)

  return purchaseSchema.parse(await response.json())
}

const buy = async ({ purchase, request }: { readonly purchase: Purchase; readonly request: APIRequestContext }) => {
  const placed = await placeOrder({ purchase, request })
  await deliverAcceptedWebhook({ request, signedWebhook: placed.orderCreated })
  await deliverAcceptedWebhook({ request, signedWebhook: placed.orderUpdated })
  for (const subscription of placed.subscriptionsCreated) {
    await deliverAcceptedWebhook({ request, signedWebhook: subscription })
  }

  return placed
}

const signUp = async ({
  authPage,
  confirms,
  page,
  request,
}: {
  readonly authPage: AuthPage
  readonly confirms: boolean
  readonly page: Page
  readonly request: APIRequestContext
}): Promise<string> => {
  const id = crypto.randomUUID()
  const email = `billing.${id}@example.test`
  await page.setExtraHTTPHeaders(clientHeaders())
  if (confirms) {
    await authPage.signUp({ email, password: TEST_PASSWORD })
    await expect(page).toHaveURL(/\/auth\/verify-email\?email=/u)
    const link = await expectVerificationEmail({ recipient: email, request })
    await page.goto(link.toString(), { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await expect(page).toHaveURL(/\/app\/?$/u)
  } else {
    await signInWithUnconfirmedGitHub({ authPage, email, page })
  }

  await authPage.waitForAppReady()

  return signedInUserId(page)
}

const servePolarPages = async (context: BrowserContext): Promise<void> => {
  await context.route(
    (url) => POLAR_HOSTS.has(url.host) && (url.pathname === POLAR_CUSTOMER_PORTAL_PATH || url.pathname.startsWith("/invoices/")),
    async (route) => {
      const { pathname } = new URL(route.request().url())
      const heading = pathname === POLAR_CUSTOMER_PORTAL_PATH ? PORTAL_HEADING : INVOICE_HEADING
      await route.fulfill({
        body: `<!doctype html><html lang="en"><title>${heading}</title><h1>${heading}</h1></html>`,
        contentType: "text/html",
      })
    },
  )
}

const listItem = ({ page, text }: { readonly page: Page; readonly text: string }) => page.getByRole("listitem").filter({ hasText: text })

test.describe("billing", () => {
  test("a customer sees what they bought, opens an invoice and manages billing in Polar's customer portal", async ({
    authPage,
    context,
    page,
    request,
  }) => {
    const errors: string[] = []
    page.on("pageerror", (error) => errors.push(error.message))
    await servePolarPages(context)
    const customer = await signUp({ authPage, confirms: true, page, request })
    const kit = await buy({ purchase: { customer, product: TEST_BILLING_PRODUCTS.KIT.id }, request })
    await buy({ purchase: { customer, product: TEST_BILLING_PRODUCTS.PLAN.id }, request })

    const navigation = page.getByRole("navigation", { exact: true, name: "App navigation" })
    await navigation.getByRole("link", { exact: true, name: "Billing" }).click()
    await expect(page).toHaveURL(/\/app\/billing$/u)
    await authPage.waitForAppReady()
    await expect(navigation.getByRole("link", { exact: true, name: "Billing" })).toHaveAttribute("aria-current", "page")
    await expect(page.getByRole("heading", { exact: true, level: 1, name: "Billing" })).toBeVisible()
    const plan = listItem({ page, text: TEST_BILLING_PRODUCTS.PLAN.name })
    await expect(plan.getByText(TEST_BILLING_SHOWN.planPrice, { exact: true })).toBeVisible()
    await expect(plan.getByText("Active", { exact: true })).toBeVisible()
    await expect(plan.getByText(/^Renews on /u)).toBeVisible()
    const order = listItem({ page, text: TEST_BILLING_PRODUCTS.KIT.name })
    await expect(order.getByText(kit.invoiceNumber, { exact: true })).toBeVisible()
    await expect(order.getByText(TEST_BILLING_SHOWN.kitTotal, { exact: true })).toBeVisible()
    await expect(order.getByText("Paid", { exact: true })).toBeVisible()
    for (const colorScheme of COLOR_SCHEMES) {
      await page.emulateMedia({ colorScheme })
      expect(await accessibilityViolations(page)).toEqual([])
    }

    await order.getByRole("button", { exact: true, name: `Invoice ${kit.invoiceNumber}` }).click()
    await expect(page).toHaveURL((url) => isPolarPage({ path: invoicePath(kit.orderId), url }))
    await expect(page.getByRole("heading", { name: INVOICE_HEADING })).toBeVisible()

    await authPage.open(ROUTES.APP.BILLING)
    await page.getByRole("button", { exact: true, name: "Manage billing" }).click()
    await expect(page).toHaveURL((url) => isPolarPage({ path: POLAR_CUSTOMER_PORTAL_PATH, url }))
    expect(new URL(page.url()).searchParams.get(POLAR_CUSTOMER_SESSION_TOKEN_PARAM)).toMatch(/^polar_cst_/u)
    await expect(page.getByRole("heading", { name: PORTAL_HEADING })).toBeVisible()
    expect(errors).toEqual([])
  })

  test("a customer asks for an invoice Polar has not generated yet and opens it once Polar has, or learns where to add the billing details Polar needs", async ({
    authPage,
    context,
    page,
    request,
  }) => {
    await servePolarPages(context)
    const customer = await signUp({ authPage, confirms: true, page, request })
    const kit = await buy({ purchase: { customer, invoice: TEST_INVOICE.ON_REQUEST, product: TEST_BILLING_PRODUCTS.KIT.id }, request })
    const plan = await buy({
      purchase: { customer, invoice: TEST_INVOICE.NO_BILLING_DETAILS, product: TEST_BILLING_PRODUCTS.PLAN.id },
      request,
    })
    await authPage.open(ROUTES.APP.BILLING)

    await page.getByRole("button", { exact: true, name: `Invoice ${plan.invoiceNumber}` }).click()
    await expect(page.getByText(billingMessages.orders.invoiceNeedsDetails, { exact: true })).toBeVisible()
    await expect(page).toHaveURL(/\/app\/billing$/u)

    await page.getByRole("button", { exact: true, name: `Invoice ${kit.invoiceNumber}` }).click()
    await expect(page).toHaveURL((url) => isPolarPage({ path: invoicePath(kit.orderId), url }))
    await expect(page.getByRole("heading", { name: INVOICE_HEADING })).toBeVisible()
  })

  test("a customer who has not confirmed the address sees the orders and invoices, but not the portal, which refuses them", async ({
    authPage,
    page,
    request,
  }) => {
    const customer = await signUp({ authPage, confirms: false, page, request })
    await authPage.open(ROUTES.APP.BILLING)
    await expect(page.getByText("You have not bought anything yet.", { exact: true })).toBeVisible()
    await expect(page.getByRole("button", { name: "Manage billing" })).toHaveCount(0)

    const kit = await buy({ purchase: { customer, product: TEST_BILLING_PRODUCTS.KIT.id }, request })
    await authPage.open(ROUTES.APP.BILLING)

    await expect(
      listItem({ page, text: TEST_BILLING_PRODUCTS.KIT.name }).getByRole("button", { name: `Invoice ${kit.invoiceNumber}` }),
    ).toBeVisible()
    await expect(page.getByRole("button", { name: "Manage billing" })).toHaveCount(0)
    const response = await page.request.get(ROUTES.API.AUTH.CUSTOMER_PORTAL)
    expect(response.status()).toBe(HTTP_STATUS.FORBIDDEN)
  })

  test("a later subscription event changes the one copy of the subscription, and an older one delivered after it changes nothing", async ({
    authPage,
    page,
    request,
  }) => {
    const customer = await signUp({ authPage, confirms: false, page, request })
    const placed = await buy({ purchase: { customer, product: TEST_BILLING_PRODUCTS.PLAN.id }, request })
    await authPage.open(ROUTES.APP.BILLING)
    const plan = listItem({ page, text: TEST_BILLING_PRODUCTS.PLAN.name }).filter({ hasText: TEST_BILLING_SHOWN.planPrice })
    await expect(plan.getByText(/^Renews on /u)).toBeVisible()

    for (const subscription of [...placed.subscriptionsUpdated, ...placed.subscriptionsCreated]) {
      await deliverAcceptedWebhook({ request, signedWebhook: subscription })
    }

    await authPage.open(ROUTES.APP.BILLING)
    await expect(plan).toHaveCount(1)
    await expect(plan.getByText(/^Ends on /u)).toBeVisible()
    await expect(plan.getByText(/^Renews on /u)).toHaveCount(0)
    await expect(plan.getByText("Active", { exact: true })).toBeVisible()
  })

  test("an older order event delivered after a newer one leaves the one copy of the order as the newer event left it", async ({
    authPage,
    page,
    request,
  }) => {
    const customer = await signUp({ authPage, confirms: false, page, request })
    const placed = await placeOrder({ purchase: { customer, product: TEST_BILLING_PRODUCTS.KIT.id }, request })
    await deliverAcceptedWebhook({ request, signedWebhook: placed.orderUpdated })
    await deliverAcceptedWebhook({ request, signedWebhook: placed.orderCreated })
    await deliverAcceptedWebhook({ request, signedWebhook: placed.orderUpdated })

    await authPage.open(ROUTES.APP.BILLING)
    const order = listItem({ page, text: TEST_BILLING_PRODUCTS.KIT.name })
    await expect(order).toHaveCount(1)
    await expect(order.getByText("Paid", { exact: true })).toBeVisible()
    await expect(order.getByText("Pending", { exact: true })).toHaveCount(0)
  })
})
