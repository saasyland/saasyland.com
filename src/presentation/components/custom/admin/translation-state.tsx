import type { JSX } from "react"

import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { LOCALIZED_TEXT } from "~/src/modules/_core/constants/localized-text"
import type { LocalizedText } from "~/src/modules/_core/types/localized-text"

import { isFilled } from "~/src/lib/forms/localized-form"

import { FormLanguagesStateIcon } from "~/src/presentation/components/custom/admin/form-languages-state-icon"

interface TranslationStateProps {
  readonly locale: I18n["locale"]
  readonly value: LocalizedText["formValue"]
}

export const TranslationState = ({ locale, value }: TranslationStateProps): JSX.Element => (
  <span className="pt-0.5">
    <FormLanguagesStateIcon state={isFilled({ locale, value }) ? LOCALIZED_TEXT.STATE.COMPLETE : LOCALIZED_TEXT.STATE.MISSING} />
  </span>
)
