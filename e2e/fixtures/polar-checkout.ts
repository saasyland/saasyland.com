import type { BrowserContext, FrameLocator, Locator, Page, Route } from "@playwright/test"
import type * as zod from "zod"

import { polarCheckoutOrigin } from "~/src/integrations/polar/polar.boot"
import { POLAR } from "~/src/integrations/polar/polar.constants"

import { HTTP } from "~/src/modules/_core/constants/http"

import { toScriptJson } from "~/src/lib/encoding/script-json"

import { TEST_POLAR } from "~/e2e/data/polar-settings"
import { e2eZodSchemas } from "~/e2e/e2e.zod"

const CHECKOUT_PATH = /^\/checkout\/(?<secret>[^/]+)$/u
const CHECKOUT_ORIGIN = polarCheckoutOrigin(TEST_POLAR.POLAR_SERVER)
const REFUSE_FRAMING = { "content-security-policy": "frame-ancestors 'none'" }

export const POLAR_CUSTOMER_SESSION_TOKEN = "polar_cst_e2eCustomerSessionTokenThatMustStayOnPolar"

const DISCOUNT_PARAM = "discount"
const MINOR_UNITS_PER_DOLLAR = 100

export const POLAR_CHECKOUT_DOUBLE = {
  APPLY: "Apply",
  DISCOUNT_CODE: "Discount code",
  REFUSED: "This discount code cannot be applied",
  TOTAL: "Total",
} as const

type CheckoutDouble = zod.infer<typeof e2eZodSchemas.checkoutTerms>

const dollars = (minorUnits: number): string => `$${(minorUnits / MINOR_UNITS_PER_DOLLAR).toFixed(2)}`

const discountForm = ({
  checkoutDouble: { allow_discount_codes: allowed },
  refused,
}: {
  readonly checkoutDouble: CheckoutDouble
  readonly refused: boolean
}): string => {
  if (allowed) {
    const refusal = refused ? `<p role="alert">${POLAR_CHECKOUT_DOUBLE.REFUSED}</p>` : ""

    return `<form method="get">
        <label>${POLAR_CHECKOUT_DOUBLE.DISCOUNT_CODE} <input name="${DISCOUNT_PARAM}" /></label>
        <button type="submit">${POLAR_CHECKOUT_DOUBLE.APPLY}</button>
      </form>
      ${refusal}`
  }

  return ""
}

export const isPolarCheckoutPage = (url: URL): boolean => url.origin === CHECKOUT_ORIGIN && CHECKOUT_PATH.test(url.pathname)

const checkoutPage = ({
  applying,
  checkout,
  refused,
}: {
  readonly applying: boolean
  readonly checkout: CheckoutDouble
  readonly refused: boolean
}): string => {
  const { embed_origin: embedOrigin, success_url: successUrl, total_amount: total } = checkout
  const values = {
    embedOrigin,
    isLoaded: !applying,
    successUrl,
    token: POLAR_CUSTOMER_SESSION_TOKEN,
    tokenParam: POLAR.CUSTOMER_SESSION_TOKEN_PARAM,
  }

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Polar checkout test double</title>
  </head>
  <body>
    <main>
      <h1>Polar checkout test double</h1>
      <p>${POLAR_CHECKOUT_DOUBLE.TOTAL} ${dollars(total)}</p>
      ${discountForm({ checkoutDouble: checkout, refused })}
      <button id="pay" type="button">Pay</button>
      <button id="close" type="button">Close</button>
    </main>
    <script>
      const values = ${toScriptJson(values)}
      const post = (message) => window.parent.postMessage({ ...message, type: "POLAR_CHECKOUT" }, values.embedOrigin)
      document.querySelector("#pay").addEventListener("click", () => {
        if (window.parent === window) {
          const success = new URL(values.successUrl)
          success.searchParams.set(values.tokenParam, values.token)
          window.location.assign(success)
          return
        }
        post({ event: "confirmed" })
        post({ event: "success", redirect: true, successURL: values.successUrl })
      })
      document.querySelector("#close").addEventListener("click", () => {
        post({ event: "close" })
      })
      if (values.isLoaded) {
        post({ event: "loaded" })
      }
    </script>
  </body>
</html>`
}

const applyDiscount = async ({
  checkout,
  code,
  context,
  secret,
}: {
  readonly checkout: CheckoutDouble
  readonly code: string
  readonly context: BrowserContext
  readonly secret: string
}): Promise<{ readonly checkout: CheckoutDouble; readonly refused: boolean }> => {
  const response = await context.request.get("/__test/polar/checkout-discount", { params: { code, secret } })

  if (response.ok()) {
    return { checkout: e2eZodSchemas.checkoutTerms.parse(await response.json()), refused: false }
  }

  return { checkout, refused: true }
}

const serveCheckout = async ({
  context,
  headers,
  route,
}: {
  readonly context: BrowserContext
  readonly headers: Record<string, string>
  readonly route: Route
}): Promise<void> => {
  const url = new URL(route.request().url())
  const secret = CHECKOUT_PATH.exec(url.pathname)?.groups?.["secret"] ?? ""
  const applying = url.searchParams.has(DISCOUNT_PARAM)
  const code = url.searchParams.get(DISCOUNT_PARAM) ?? ""
  const response = await context.request.get("/__test/polar/checkout", { params: { secret } })

  if (response.ok()) {
    const checkout = e2eZodSchemas.checkoutTerms.parse(await response.json())
    const shown = applying ? await applyDiscount({ checkout, code, context, secret }) : { checkout, refused: false }
    const page = checkoutPage({ ...shown, applying })

    await route.fulfill({ body: page, contentType: "text/html", headers })

    return
  }

  await route.fulfill({ status: HTTP.STATUS.NOT_FOUND })
}

export const servePolarCheckout = async (context: BrowserContext): Promise<void> => {
  await context.route(isPolarCheckoutPage, (route) => serveCheckout({ context, headers: {}, route }))
}

export const refusePolarCheckoutEmbedding = async (context: BrowserContext): Promise<void> => {
  await context.route(isPolarCheckoutPage, (route) => serveCheckout({ context, headers: REFUSE_FRAMING, route }))
}

export const checkoutOverlay = (page: Page): Locator => page.locator(`body > iframe[src^="${CHECKOUT_ORIGIN}/checkout/"]`)

export const checkoutOverlayFrame = (page: Page): FrameLocator => checkoutOverlay(page).contentFrame()

export const payInCheckoutOverlay = async (page: Page): Promise<void> => {
  await checkoutOverlayFrame(page).getByRole("button", { name: "Pay" }).click()
}

export const closeCheckoutOverlay = async (page: Page): Promise<void> => {
  await checkoutOverlayFrame(page).getByRole("button", { name: "Close" }).click()
}

export const payOnPolarCheckoutPage = async (page: Page): Promise<void> => {
  await page.getByRole("button", { name: "Pay" }).click()
}
