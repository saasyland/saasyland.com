import { env } from "cloudflare:workers"

import { getRequest } from "@tanstack/react-start/server"
import { describe, expect, it, vi } from "vite-plus/test"

import { countCheckoutStart } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.checkouts"
import { ANALYTICS_COLUMNS, ANALYTICS_EVENT } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.constants"

import { COUNTRY_HEADER } from "~/src/modules/_core/constants/api"
import { LICENSE_TIER } from "~/src/modules/license/license.constants"

import { takeAnalyticsDataPoints } from "~/src/lib/testing/mocks/cloudflare"

const fieldsOf = (blobs: readonly unknown[] | undefined) =>
  Object.fromEntries(ANALYTICS_COLUMNS.map((column, index) => [column, blobs?.[index]]))

describe("countCheckoutStart", () => {
  it("counts a started checkout with the tier of its product, its locale and country", () => {
    vi.mocked(getRequest).mockReturnValue(
      new Request("https://saasyland.com/_serverFn/start-checkout", { headers: { [COUNTRY_HEADER]: "FR" }, method: "POST" }),
    )

    countCheckoutStart({ locale: "fr-FR", productId: env.POLAR_PRODUCT_ID_COMPLETE })

    const [point] = takeAnalyticsDataPoints()

    expect(point?.indexes).toStrictEqual(["saasyland.com"])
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
    countCheckoutStart({ locale: "en-US", productId: crypto.randomUUID() })

    expect(fieldsOf(takeAnalyticsDataPoints()[0]?.blobs)).toMatchObject({ tier: "" })
  })
})
