import "@tanstack/react-start/server-only"

import type { models } from "@polar-sh/sdk/2026-10"
import { getRequest } from "@tanstack/react-start/server"

import { ANALYTICS_ENGINE } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.constants"
import { writeAnalyticsEvent } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.page-views"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { requestCountry } from "~/src/modules/_core/utils/country"
import { licenseTierForProduct } from "~/src/modules/license/license.server"

export const countCheckoutStart = ({
  locale,
  productId,
}: {
  readonly locale: I18n["locale"]
  readonly productId: models.Product["id"]
}): void => {
  const request = getRequest()

  writeAnalyticsEvent({
    event: ANALYTICS_ENGINE.EVENT.CHECKOUT_STARTED,
    fields: {
      country: requestCountry(request.headers) ?? "",
      entrance: "",
      host: new URL(request.url).host,
      locale,
      path: "",
      referrer: "",
      tier: licenseTierForProduct(productId) ?? "",
      utmCampaign: "",
      utmMedium: "",
      utmSource: "",
    },
  })
}
