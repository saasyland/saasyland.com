import { type ComponentProps, type JSX, useMemo } from "react"

import { useTranslations } from "use-intl/react"

import type { Form } from "~/src/integrations/tanstack-form/form.types"

import { TIMEZONES } from "~/src/modules/_core/constants/timezone"
import type { User } from "~/src/modules/user/user.types"

import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "~/src/presentation/components/shadcn/combobox"
import { FieldLabel } from "~/src/presentation/components/shadcn/field"

interface TimezoneComboboxProps extends Pick<ComponentProps<typeof ComboboxInput>, "aria-describedby"> {
  readonly field: Form<User["select"]["timezone"]>["choiceField"]
}

export const TimezoneCombobox = ({ field, ...props }: TimezoneComboboxProps): JSX.Element => {
  const t = useTranslations()
  const options = useMemo(() => TIMEZONES.map(({ iana }) => ({ id: iana, name: t(`timezones.${iana}`) })), [t])

  return (
    <Combobox
      allowsEmptyCollection
      className="flex flex-col"
      defaultInputValue={t(`timezones.${field.state.value}`)}
      menuTrigger="focus"
      onBlur={field.handleBlur}
      onChange={(key) => {
        const timezone = TIMEZONES.find(({ iana }) => iana === key)

        if (timezone) {
          field.handleChange(timezone.iana)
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
