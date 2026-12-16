import * as zod from "zod"

import { SEARCH_TEXT_MAX_LENGTH, SEARCH_TEXT_MIN_LENGTH } from "~/src/modules/_core/constants/search"
import { localeField } from "~/src/modules/_core/utils/zod-fields"

export const searchSchema = zod.object({
  text: zod.string().trim().min(SEARCH_TEXT_MIN_LENGTH).max(SEARCH_TEXT_MAX_LENGTH),
})

export const localizedSearchSchema = searchSchema.extend({ locale: localeField })

export interface SearchHit {
  readonly detail: string
  readonly id: string
  readonly title: string
  readonly to: string
}
