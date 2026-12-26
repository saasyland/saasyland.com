import type { JSX } from "react"

import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { LOCALE_STATE } from "~/src/modules/_core/constants/locale"

import { type LocalizedValue, isFilled } from "~/src/lib/forms/localized-form"

import { FormLanguagesStateIcon } from "~/src/presentation/components/custom/admin/form-languages-state-icon"

interface TranslationStateProps {
  readonly locale: SupportedLocale
  readonly value: LocalizedValue
}

export const TranslationState = ({ locale, value }: TranslationStateProps): JSX.Element => (
  <span className="pt-0.5">
    <FormLanguagesStateIcon state={isFilled({ locale, value }) ? LOCALE_STATE.COMPLETE : LOCALE_STATE.MISSING} />
  </span>
)
