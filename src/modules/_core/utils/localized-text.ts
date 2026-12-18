import * as zod from "zod"

import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import {
  LOCALIZED_LIST_ITEM_MAX_LENGTH,
  LOCALIZED_LIST_MAX_ITEMS,
  LOCALIZED_TEXT_MAX_LENGTH,
} from "~/src/modules/_core/constants/localized-text"
import { MIN_FIELD_LENGTH } from "~/src/modules/_core/constants/zod-fields"
import { localeField } from "~/src/modules/_core/utils/zod-fields"

export type LocalizedText = Partial<Record<SupportedLocale, string>>

export type LocalizedList = Partial<Record<SupportedLocale, string[]>>

export const localizedTextSchema = zod
  .partialRecord(localeField, zod.string().trim().max(LOCALIZED_TEXT_MAX_LENGTH, { error: "textTooLong" }))
  .refine((text) => (text[I18N.DEFAULT_LOCALE] ?? "").length > 0, { error: "defaultLocaleRequired", path: [I18N.DEFAULT_LOCALE] })

export const optionalLocalizedTextSchema = zod.partialRecord(
  localeField,
  zod.string().trim().max(LOCALIZED_TEXT_MAX_LENGTH, { error: "textTooLong" }),
)

export const localizedListSchema = zod.partialRecord(
  localeField,
  zod
    .array(
      zod.string().trim().min(MIN_FIELD_LENGTH, { error: "itemRequired" }).max(LOCALIZED_LIST_ITEM_MAX_LENGTH, { error: "itemTooLong" }),
    )
    .max(LOCALIZED_LIST_MAX_ITEMS, { error: "tooManyItems" }),
)

export const localize = ({ locale, text }: { readonly locale: SupportedLocale; readonly text: LocalizedText }): string => {
  const translation = text[locale]

  if (translation !== undefined && translation.length > 0) {
    return translation
  }

  return text[I18N.DEFAULT_LOCALE] ?? ""
}

export const localizeList = ({ list, locale }: { readonly list: LocalizedList; readonly locale: SupportedLocale }): string[] => {
  const translation = list[locale]

  if (translation !== undefined && translation.length > 0) {
    return translation
  }

  return list[I18N.DEFAULT_LOCALE] ?? []
}
