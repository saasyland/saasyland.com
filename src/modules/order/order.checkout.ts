import "@tanstack/react-start/server-only"

import type { models } from "@polar-sh/sdk/2026-10"
import { getRequest } from "@tanstack/react-start/server"
import { getIP } from "better-auth/api"

import { affonsoReferralMetadata } from "~/src/integrations/affonso/affonso.referral"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { countCheckoutStart } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.checkouts"
import { polar } from "~/src/integrations/polar/polar.config"
import { POLAR } from "~/src/integrations/polar/polar.constants"
import { polarCheckoutLanguage } from "~/src/integrations/polar/polar.utils"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { POLAR_PRODUCT_IDS } from "~/src/modules/license/license.server"
import { ORDER } from "~/src/modules/order/order.constants"
import type { Order } from "~/src/modules/order/order.types"
import type { User } from "~/src/modules/user/user.types"

import { trustedRequestOrigin } from "~/src/lib/http/request-origin"

const CHECKOUT_LISTENERS: readonly ((checkout: { readonly locale: I18n["locale"]; readonly productId: models.Product["id"] }) => void)[] = [
  countCheckoutStart,
]

const PRODUCTS_WITH_OWN_CHECKOUT: readonly (readonly string[])[] = [Object.values(POLAR_PRODUCT_IDS)]

export const hasOwnCheckout = (productId: models.Product["id"]): boolean =>
  PRODUCTS_WITH_OWN_CHECKOUT.some((products) => products.includes(productId))

const successUrl = ({ locale, successPath }: { readonly locale: I18n["locale"]; readonly successPath: string }): string => {
  const origin = trustedRequestOrigin()
  const { pathname, search } = new URL(successPath, origin)
  const query = [`checkoutId=${POLAR.CHECKOUT.ID_PLACEHOLDER}`, search.slice(1)].filter(Boolean)

  return `${origin}${localizePathname({ locale, pathname })}?${query.join("&")}`
}

export const createCheckout = async ({
  checkoutRequest: { locale, productId, returnPath, successPath },
  terms,
  user,
}: {
  readonly checkoutRequest: {
    readonly locale: I18n["locale"]
    readonly productId: models.Product["id"]
    readonly returnPath: string
    readonly successPath: string
  }
  readonly terms: Order["checkoutTerms"]
  readonly user: Pick<User["select"], "email" | "id" | "name">
}) => {
  const origin = trustedRequestOrigin()
  const { id, url } = await polar.checkouts.create({
    customer_email: user.email,
    customer_ip_address: getIP(getRequest().headers, auth.options),
    customer_name: user.name,
    embed_origin: origin,
    external_customer_id: user.id,
    locale: polarCheckoutLanguage(locale),
    products: [productId],
    return_url: new URL(returnPath, origin).toString(),
    success_url: successUrl({ locale, successPath }),
    ...terms,
    metadata: { ...affonsoReferralMetadata(), ...terms.metadata, [ORDER.CHECKOUT.METADATA.LOCALE]: locale },
  })

  for (const listen of CHECKOUT_LISTENERS) {
    listen({ locale, productId })
  }

  return { checkoutId: id, url }
}
