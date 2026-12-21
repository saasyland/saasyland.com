import { type ComponentProps, type JSX, useMemo } from "react"

import { useTranslations } from "use-intl/react"

import { TIMEZONE_CODES } from "~/src/modules/user/user.constants"
import { userZodSchemas } from "~/src/modules/user/user.zod"

import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "~/src/presentation/components/shadcn/combobox"
import { FieldLabel } from "~/src/presentation/components/shadcn/field"

type Timezone = (typeof TIMEZONE_CODES)[number]

interface TimezoneComboboxProps extends Pick<ComponentProps<typeof ComboboxInput>, "aria-describedby"> {
  readonly field: { readonly state: { readonly value: Timezone }; handleBlur: () => void; handleChange: (timezone: Timezone) => void }
}

const timezoneSchema = userZodSchemas.updatePreferences.shape.timezone

export const TimezoneCombobox = ({ field, ...props }: TimezoneComboboxProps): JSX.Element => {
  const t = useTranslations()
  const options = useMemo(() => TIMEZONE_CODES.map((code) => ({ id: code, name: t(`timezones.${code}`) })), [t])

  return (
    <Combobox
      allowsEmptyCollection
      className="flex flex-col"
      defaultInputValue={t(`timezones.${field.state.value}`)}
      menuTrigger="focus"
      onBlur={field.handleBlur}
      onChange={(key) => {
        const selected = timezoneSchema.safeParse(key)
        if (selected.success) {
          field.handleChange(selected.data)
        }
      }}
      value={field.state.value}
    >
      <FieldLabel className="sr-only">{t("components.custom.preferences-card.timezone.label")}</FieldLabel>
      <ComboboxInput placeholder={t("components.custom.preferences-card.timezone.placeholder")} {...props} />
      <ComboboxContent>
        <ComboboxList
          items={options}
          renderEmptyState={() => <ComboboxEmpty>{t("components.custom.preferences-card.timezone.empty")}</ComboboxEmpty>}
        >
          {(option) => <ComboboxItem id={option.id}>{option.name}</ComboboxItem>}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  )
}
