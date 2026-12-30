import type { ValidationErrorMap } from "@tanstack/react-form"
import type * as zod from "zod"

import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import type { LOCALIZED_TEXT } from "~/src/modules/_core/constants/localized-text"
import type { localizedTextZodSchemas } from "~/src/modules/_core/zod/localized-text"

export interface LocalizedText {
  editableListItem: zod.input<typeof localizedTextZodSchemas.editableListItem>
  formErrors: {
    readonly errorMap: Pick<ValidationErrorMap, "onChange">
    readonly fieldMeta: Readonly<Partial<Record<string, { readonly isBlurred: boolean }>>>
  }
  formValue: Partial<Record<I18n["locale"], string | readonly LocalizedText["editableListItem"][]>>
  localeState: (typeof LOCALIZED_TEXT.STATE)[keyof typeof LOCALIZED_TEXT.STATE]
  localeStatus: {
    readonly id: I18n["locale"]
    readonly state: LocalizedText["localeState"]
  }
  localizedList: zod.output<typeof localizedTextZodSchemas.localizedList>
  localizedText: zod.output<typeof localizedTextZodSchemas.localizedText>
}
