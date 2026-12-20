import "@tanstack/react-start/server-only"

import type { models } from "@polar-sh/sdk/2026-10"
import { getRequest } from "@tanstack/react-start/server"
import { getIP } from "better-auth/api"

import { affonsoReferralMetadata } from "~/src/integrations/affonso/affonso.referral"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { polar } from "~/src/integrations/polar/polar.config"
import { POLAR_CHECKOUT_ID_PLACEHOLDER } from "~/src/integrations/polar/polar.constants"
import { polarCheckoutLanguage } from "~/src/integrations/polar/polar.utils"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { POLAR_PRODUCT_IDS } from "~/src/modules/license/license.utils"
import { ORDER_CHECKOUT_METADATA } from "~/src/modules/order/order.constants"
import type { User } from "~/src/modules/user/user.types"

import { countCheckoutStart } from "~/src/lib/checkout-counter"
import { trustedRequestOrigin } from "~/src/lib/request-origin"

export interface CheckoutTerms
  extends Required<Pick<models.CheckoutCreate, "allow_discount_codes" | "metadata">>, Pick<models.CheckoutCreate, "prices"> {}

export interface CheckoutRequest {
  readonly locale: SupportedLocale
  readonly productId: string
  readonly returnPath: string
  readonly successPath: string
}

interface CheckoutContext {
  readonly auth: { readonly user: Pick<User["select"], "email" | "id" | "name"> }
  readonly requestHeaders: Headers
}

interface StartedCheckout {
  readonly checkoutId: string
  readonly url: string
}

type CheckoutListener = (checkout: { readonly locale: SupportedLocale; readonly productId: string; readonly request: Request }) => void

const CHECKOUT_LISTENERS: readonly CheckoutListener[] = [countCheckoutStart]

const PRODUCTS_WITH_OWN_CHECKOUT: readonly (readonly string[])[] = [Object.values(POLAR_PRODUCT_IDS)]

export const hasOwnCheckout = (productId: string): boolean => PRODUCTS_WITH_OWN_CHECKOUT.some((products) => products.includes(productId))

const successUrl = ({
  locale,
  origin,
  successPath,
}: {
  readonly locale: SupportedLocale
  readonly origin: string
  readonly successPath: string
}): string => {
  const { pathname, search } = new URL(successPath, origin)
  const query = [`checkoutId=${POLAR_CHECKOUT_ID_PLACEHOLDER}`, search.slice(1)].filter((part) => part.length > 0)

  return `${origin}${localizePathname({ locale, pathname })}?${query.join("&")}`
}

export const createCheckout = async ({
  checkoutContext: {
    auth: { user },
    requestHeaders,
  },
  checkoutRequest: { locale, productId, returnPath, successPath },
  terms,
}: {
  readonly checkoutContext: CheckoutContext
  readonly checkoutRequest: CheckoutRequest
  readonly terms: CheckoutTerms
}): Promise<StartedCheckout> => {
  const request = getRequest()
  const origin = trustedRequestOrigin(request)
  const { id, url } = await polar.checkouts.create({
    customer_email: user.email,
    customer_ip_address: getIP(requestHeaders, auth.options),
    customer_name: user.name,
    embed_origin: origin,
    external_customer_id: user.id,
    locale: polarCheckoutLanguage(locale),
    products: [productId],
    return_url: new URL(returnPath, origin).toString(),
    success_url: successUrl({ locale, origin, successPath }),
    ...terms,
    metadata: { ...affonsoReferralMetadata(requestHeaders), ...terms.metadata, [ORDER_CHECKOUT_METADATA.LOCALE]: locale },
  })

  for (const listen of CHECKOUT_LISTENERS) {
    listen({ locale, productId, request })
  }

  return { checkoutId: id, url }
}
