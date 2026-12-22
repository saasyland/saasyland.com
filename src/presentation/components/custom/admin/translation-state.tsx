import type { JSX } from "react"

import { LOCALE_STATE } from "~/src/modules/_core/constants/locale"

import { type LocaleField, isFilled } from "~/src/lib/localized-form"

import { FormLanguagesStateIcon } from "~/src/presentation/components/custom/admin/form-languages-state-icon"

export const TranslationState = ({ locale, value }: LocaleField): JSX.Element => (
  <span className="pt-0.5">
    <FormLanguagesStateIcon state={isFilled({ locale, value }) ? LOCALE_STATE.COMPLETE : LOCALE_STATE.MISSING} />
  </span>
)
