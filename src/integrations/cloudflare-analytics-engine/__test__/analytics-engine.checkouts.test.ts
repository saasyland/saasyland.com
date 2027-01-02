import { env } from "cloudflare:workers"

import { getRequest } from "@tanstack/react-start/server"
import { describe, expect, it, vi } from "vite-plus/test"

import { countCheckoutStart } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.checkouts"
import { ANALYTICS_ENGINE } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { HTTP } from "~/src/modules/_core/constants/http"
import { LICENSE } from "~/src/modules/license/license.constants"

import { takeAnalyticsDataPoints } from "~/src/lib/testing/mocks/cloudflare"

const fieldsOf = (blobs: AnalyticsEngineDataPoint["blobs"]) =>
  Object.fromEntries(ANALYTICS_ENGINE.COLUMNS.map((column, index) => [column, blobs?.[index]]))

describe(countCheckoutStart, () => {
  it("counts a started checkout with the tier of its product, its locale and country", () => {
    vi.mocked(getRequest).mockReturnValue(
      new Request("https://saasyland.com/_serverFn/start-checkout", { headers: { [HTTP.HEADER.COUNTRY]: "FR" }, method: HTTP.METHOD.POST }),
    )

    countCheckoutStart({ locale: I18N.SUPPORTED_LOCALE.FR_FR, productId: env.POLAR_PRODUCT_ID_COMPLETE })

    const [point] = takeAnalyticsDataPoints()

    expect(point?.indexes).toStrictEqual(["saasyland.com"])
    expect(fieldsOf(point?.blobs)).toMatchObject({
      country: "FR",
      event: ANALYTICS_ENGINE.EVENT.CHECKOUT_STARTED,
      host: "saasyland.com",
      locale: I18N.SUPPORTED_LOCALE.FR_FR,
      path: "",
      tier: LICENSE.TIER.COMPLETE,
    })
  })

  it("counts a checkout of another product without a tier", () => {
    countCheckoutStart({ locale: I18N.SUPPORTED_LOCALE.EN_US, productId: crypto.randomUUID() })

    expect(fieldsOf(takeAnalyticsDataPoints()[0]?.blobs)).toMatchObject({ tier: "" })
  })
})
