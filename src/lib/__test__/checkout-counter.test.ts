import { env } from "cloudflare:workers"

import { describe, expect, it } from "vite-plus/test"

import { takeAnalyticsDataPoints } from "~/src/platform/testing/mocks/cloudflare"

import { ANALYTICS_COLUMNS, ANALYTICS_EVENT } from "~/src/integrations/cloudflare/analytics-engine.constants"

import { COUNTRY_HEADER } from "~/src/modules/_core/constants/api"
import { LICENSE_TIER } from "~/src/modules/license/license.constants"

import { countCheckoutStart } from "~/src/lib/checkout-counter"

const request = new Request("https://saasyland.com/_serverFn/start-checkout", { headers: { [COUNTRY_HEADER]: "FR" }, method: "POST" })

const fieldsOf = (blobs: readonly unknown[] | undefined) =>
  Object.fromEntries(ANALYTICS_COLUMNS.map((column, index) => [column, blobs?.[index]]))

describe("countCheckoutStart", () => {
  it("counts a started checkout with the tier of its product, its locale and country", () => {
    countCheckoutStart({ locale: "fr-FR", productId: env.POLAR_PRODUCT_ID_COMPLETE, request })

    const [point] = takeAnalyticsDataPoints()

    expect(point?.indexes).toStrictEqual([new URL(request.url).host])
    expect(fieldsOf(point?.blobs)).toMatchObject({
      country: "FR",
      event: ANALYTICS_EVENT.CHECKOUT_STARTED,
      host: "saasyland.com",
      locale: "fr-FR",
      path: "",
      tier: LICENSE_TIER.COMPLETE,
    })
  })

  it("counts a checkout of another product without a tier", () => {
    countCheckoutStart({ locale: "en-US", productId: crypto.randomUUID(), request })

    const [checkoutStart] = takeAnalyticsDataPoints()

    expect(fieldsOf(checkoutStart?.blobs)).toMatchObject({ tier: "" })
  })
})
