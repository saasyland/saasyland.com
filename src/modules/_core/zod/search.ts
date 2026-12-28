import * as zod from "zod"

import { SEARCH } from "~/src/modules/_core/constants/search"
import { fieldsZodSchemas } from "~/src/modules/_core/zod/fields"

const search = zod.object({
  text: zod.string().trim().min(SEARCH.TEXT_MIN_LENGTH).max(SEARCH.TEXT_MAX_LENGTH),
})

const localizedSearch = search.extend({ locale: fieldsZodSchemas.locale })

export const searchZodSchemas = { localizedSearch, search }
