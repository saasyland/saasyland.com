import "@tanstack/react-start/server-only"

import { getRequest } from "@tanstack/react-start/server"

import { ANALYTICS_EVENT } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.constants"
import { writeAnalyticsEvent } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.page-views"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { requestCountry } from "~/src/modules/_core/utils/country"
import { licenseTierForProduct } from "~/src/modules/license/license.utils"

interface StartedCheckout {
  readonly locale: SupportedLocale
  readonly productId: string
}

export const countCheckoutStart = ({ locale, productId }: StartedCheckout): void => {
  const request = getRequest()

  writeAnalyticsEvent({
    event: ANALYTICS_EVENT.CHECKOUT_STARTED,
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
