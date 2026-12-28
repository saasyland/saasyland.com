import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import type { LocalizedText } from "~/src/modules/_core/types/localized-text"

const editableItems = (items: readonly string[]): LocalizedText["editableListItem"][] =>
  items.map((text, index) => ({ id: String(index), text }))

export const editableList = (list: LocalizedText["localizedList"]) =>
  Object.fromEntries(Object.entries(list).map(([locale, items]) => [locale, editableItems(items)]))

export const localize = ({ locale, text }: { readonly locale: I18n["locale"]; readonly text: LocalizedText["localizedText"] }): string => {
  const { [I18N.DEFAULT_LOCALE]: original = "", [locale]: translation = original } = text

  return translation.length === 0 ? original : translation
}

export const localizeList = ({
  list,
  locale,
}: {
  readonly list: LocalizedText["localizedList"]
  readonly locale: I18n["locale"]
}): string[] => {
  const { [I18N.DEFAULT_LOCALE]: original = [], [locale]: translation = original } = list

  return translation.length === 0 ? original : translation
}
