import type { Environment, models } from "@polar-sh/sdk/2026-10"
import * as zod from "zod"

import { polarCheckoutOrigin } from "~/src/integrations/polar/polar.boot"
import {
  POLAR_CHECKOUT_DEFAULT_LANGUAGE,
  POLAR_CHECKOUT_LANGUAGES,
  POLAR_DISCOUNT_METADATA,
  POLAR_ORGANIZATION_SLUG,
} from "~/src/integrations/polar/polar.constants"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

export const polarDashboardUrl = ({ path = [], server }: { readonly path?: readonly string[]; readonly server: Environment }): string =>
  new URL(
    ["", "dashboard", POLAR_ORGANIZATION_SLUG, ...path].map((segment) => encodeURIComponent(segment)).join("/"),
    polarCheckoutOrigin(server),
  ).toString()

export const polarCheckoutLanguage = (locale: SupportedLocale): string =>
  POLAR_CHECKOUT_LANGUAGES[locale] ?? POLAR_CHECKOUT_DEFAULT_LANGUAGE

export const isPolarCheckoutTranslated = (locale: SupportedLocale): boolean => locale in POLAR_CHECKOUT_LANGUAGES

const REGIONAL_COUNTRIES_SEPARATOR = ","

const metadataTextSchema = zod.string()

export const regionalCountries = ({ metadata }: Pick<models.Discount, "metadata">): string[] | undefined =>
  metadataTextSchema
    .safeParse(metadata[POLAR_DISCOUNT_METADATA.REGIONAL_COUNTRIES])
    .data?.split(REGIONAL_COUNTRIES_SEPARATOR)
    .map((country) => country.trim())
