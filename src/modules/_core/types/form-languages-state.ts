import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import type { LocalizedText } from "~/src/modules/_core/types/localized-text"

export interface FormLanguagesState<TText extends string = string> {
  readonly locale: I18n["locale"]
  readonly revalidate: () => void
  readonly showFirstInvalid: () => void
  readonly showLocale: (locale: I18n["locale"]) => void
  readonly statuses: readonly LocalizedText["localeStatus"][]
  readonly texts: Readonly<Record<TText, LocalizedText["localizedText"]>>
}
