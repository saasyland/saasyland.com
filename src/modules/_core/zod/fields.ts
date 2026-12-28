import * as zod from "zod"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { COUNTRIES } from "~/src/modules/_core/constants/country"
import { ZOD_FIELDS } from "~/src/modules/_core/constants/zod-fields"
import { currencyCodes } from "~/src/modules/_core/utils/currency"

const countryCode = zod
  .string()
  .toUpperCase()
  .pipe(zod.enum(COUNTRIES.map(({ alpha2 }) => alpha2)))

const currencyCode = zod.string().toUpperCase().pipe(zod.enum(currencyCodes()))

const dateRange = zod.object({ from: zod.int().optional(), to: zod.int().optional() })

const digits = zod.string().regex(/^\d+$/u).transform(Number)

const id = zod.string().min(ZOD_FIELDS.MIN_LENGTH)

const laterPage = zod
  .string()
  .regex(/^(?:[2-9]|[1-9]\d+)$/u)
  .transform(Number)

const locale = zod.enum(I18N.SUPPORTED_LOCALES)

const numberRange = zod.object({ max: zod.number().optional(), min: zod.number().optional() })

const requiredFile = zod.file({ error: "fileRequired" }).min(ZOD_FIELDS.MIN_LENGTH, { error: "fileRequired" })

const slug = zod
  .string()
  .max(ZOD_FIELDS.SLUG_MAX_LENGTH, { error: "slugTooLong" })
  .regex(/^[\da-z]+(?:-[\da-z]+)*$/u, { error: "slugInvalid" })

export const fieldsZodSchemas = {
  countryCode,
  currencyCode,
  dateRange,
  digits,
  id,
  laterPage,
  locale,
  numberRange,
  requiredFile,
  slug,
}
