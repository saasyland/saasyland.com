import type { models } from "@polar-sh/sdk/2026-10"
import * as zod from "zod"

import { POLAR_DISCOUNT_METADATA } from "~/src/integrations/polar/polar.constants"

const REGIONAL_COUNTRIES_SEPARATOR = ","

const metadataTextSchema = zod.string()

export const regionalCountries = ({ metadata }: Pick<models.Discount, "metadata">): string[] | undefined =>
  metadataTextSchema
    .safeParse(metadata[POLAR_DISCOUNT_METADATA.REGIONAL_COUNTRIES])
    .data?.split(REGIONAL_COUNTRIES_SEPARATOR)
    .map((country) => country.trim())
