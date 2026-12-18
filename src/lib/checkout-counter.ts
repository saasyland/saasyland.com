import "@tanstack/react-start/server-only"

import { ANALYTICS_EVENT } from "~/src/integrations/cloudflare/analytics-engine.constants"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { licenseTierForProduct } from "~/src/modules/license/license.utils"

import { countryOf, writeAnalyticsEvent } from "~/src/lib/page-view-counter"

interface StartedCheckout {
  readonly locale: SupportedLocale
  readonly productId: string
  readonly request: Request
}

export const countCheckoutStart = ({ locale, productId, request }: StartedCheckout): void => {
  writeAnalyticsEvent({
    event: ANALYTICS_EVENT.CHECKOUT_STARTED,
    fields: {
      country: countryOf(request),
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
