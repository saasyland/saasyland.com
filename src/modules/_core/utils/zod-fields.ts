import * as zod from "zod"

import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { COUNTRY_CODES } from "~/src/modules/_core/constants/country"
import { CURRENCY_CODES } from "~/src/modules/_core/constants/currency"
import { FIRST_POSITION } from "~/src/modules/_core/constants/ordering"
import { MIN_FIELD_LENGTH, SLUG_MAX_LENGTH } from "~/src/modules/_core/constants/zod-fields"

export const idField = zod.string().min(MIN_FIELD_LENGTH)

export const positionField = zod.int().min(FIRST_POSITION)

export const localeField = zod.enum(I18N.SUPPORTED_LOCALES)

export const currencyCodeField = zod.string().toUpperCase().pipe(zod.enum(CURRENCY_CODES))

export const countryCodeField = zod.string().toUpperCase().pipe(zod.enum(COUNTRY_CODES))

export const slugField = zod
  .string()
  .max(SLUG_MAX_LENGTH, { error: "slugTooLong" })
  .regex(/^[\da-z]+(?:-[\da-z]+)*$/u, { error: "slugInvalid" })

export const numberRangeField = zod.object({ max: zod.number().optional(), min: zod.number().optional() })

export const dateRangeField = zod.object({ from: zod.int().optional(), to: zod.int().optional() })
