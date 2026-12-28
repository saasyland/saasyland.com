import * as zod from "zod"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { LOCALIZED_TEXT } from "~/src/modules/_core/constants/localized-text"
import { ZOD_FIELDS } from "~/src/modules/_core/constants/zod-fields"
import { fieldsZodSchemas } from "~/src/modules/_core/zod/fields"

const listItem = zod
  .string()
  .trim()
  .min(ZOD_FIELDS.MIN_LENGTH, { error: "itemRequired" })
  .max(LOCALIZED_TEXT.LIST_ITEM_MAX_LENGTH, { error: "itemTooLong" })

const localizedList = zod.partialRecord(
  fieldsZodSchemas.locale,
  zod.array(listItem).max(LOCALIZED_TEXT.LIST_MAX_ITEMS, { error: "tooManyItems" }),
)

const editableListItem = zod.object({ id: zod.string(), text: listItem })

const editableLocalizedList = zod.partialRecord(
  fieldsZodSchemas.locale,
  zod
    .array(editableListItem)
    .max(LOCALIZED_TEXT.LIST_MAX_ITEMS, { error: "tooManyItems" })
    .transform((items) => items.map(({ text }) => text)),
)

const optionalLocalizedText = zod.partialRecord(
  fieldsZodSchemas.locale,
  zod.string().trim().max(LOCALIZED_TEXT.MAX_LENGTH, { error: "textTooLong" }),
)

const localizedText = optionalLocalizedText.refine((text) => Boolean(text[I18N.DEFAULT_LOCALE]), {
  error: "defaultLocaleRequired",
  path: [I18N.DEFAULT_LOCALE],
})

export const localizedTextZodSchemas = {
  editableListItem,
  editableLocalizedList,
  localizedList,
  localizedText,
  optionalLocalizedText,
}
