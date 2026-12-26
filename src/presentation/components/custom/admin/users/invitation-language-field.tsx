import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { getLocaleName } from "~/src/modules/_core/utils/locale"

import { selectedOption } from "~/src/lib/forms/select-option"

import { Field } from "~/src/presentation/components/shadcn/field"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "~/src/presentation/components/shadcn/select"

interface InvitationLanguageFieldProps {
  readonly onChange: (locale: SupportedLocale) => void
  readonly value: SupportedLocale
}

export const InvitationLanguageField = ({ onChange, value }: InvitationLanguageFieldProps): JSX.Element => {
  const t = useTranslations("pages.admin.users.invitations.dialog")

  return (
    <Field>
      <Select
        className="w-full"
        fieldLabel={t("language")}
        onChange={(key) => {
          onChange(selectedOption({ fallback: value, key, options: I18N.SUPPORTED_LOCALES }))
        }}
        value={value}
      >
        <SelectTrigger className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {I18N.SUPPORTED_LOCALES.map((option) => (
            <SelectItem id={option} key={option} lang={option}>
              {getLocaleName(option)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  )
}
