import type { models } from "@polar-sh/sdk/2026-10"

import { polarCheckoutOrigin } from "~/src/integrations/polar/polar.boot"
import { POLAR } from "~/src/integrations/polar/polar.constants"
import { polarZodSchemas } from "~/src/integrations/polar/polar.zod"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

export const polarDashboardUrl = ({ path = [], server }: { readonly path?: readonly string[]; readonly server: string }): string =>
  new URL(
    ["", "dashboard", POLAR.ORGANIZATION_SLUG, ...path].map((segment) => encodeURIComponent(segment)).join("/"),
    polarCheckoutOrigin(server),
  ).toString()

export const polarCheckoutLanguage = (locale: I18n["locale"]): string => POLAR.CHECKOUT.LANGUAGES[locale]

export const isPolarCheckoutTranslated = (locale: I18n["locale"]): boolean => locale.startsWith(polarCheckoutLanguage(locale))

export const regionalCountries = ({ metadata }: Pick<models.Discount, "metadata">): string[] | undefined =>
  polarZodSchemas.metadataText
    .safeParse(metadata[POLAR.DISCOUNT.METADATA.REGIONAL_COUNTRIES])
    .data?.split(POLAR.REGIONAL_COUNTRIES_SEPARATOR)
    .map((country) => country.trim())
