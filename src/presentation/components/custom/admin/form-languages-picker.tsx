import type { JSX } from "react"

import { Autocomplete, useFilter } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { localeField } from "~/src/modules/_core/utils/zod-fields"

import type { FormLocale } from "~/src/hooks/use-form-locale"

import {
  Select,
  SelectEmpty,
  SelectInput,
  SelectItem,
  SelectList,
  SelectPopover,
  SelectTrigger,
  SelectValue,
} from "~/src/presentation/components/shadcn/select"

import { FormLanguagesOption } from "~/src/presentation/components/custom/admin/form-languages-option"

export const FormLanguagesPicker = ({ languages }: { readonly languages: FormLocale }): JSX.Element => {
  const t = useTranslations()

  const { contains } = useFilter({ sensitivity: "base" })

  return (
    <Select
      aria-label={t("pages.admin.components.formLanguages.label")}
      className="min-w-0 flex-1 @xl:max-w-80"
      onChange={(key) => {
        languages.setLocale(localeField.catch(languages.locale).parse(key))
      }}
      value={languages.locale}
    >
      <SelectTrigger className="h-8 w-full bg-background">
        <SelectValue className="min-w-0">
          {() =>
            languages.statuses
              .filter((status) => status.id === languages.locale)
              .map((status) => <FormLanguagesOption key={status.id} status={status} />)
          }
        </SelectValue>
      </SelectTrigger>
      <SelectPopover className="flex max-h-80 min-w-72 flex-col" placement="bottom start">
        <Autocomplete filter={contains}>
          <SelectInput aria-label={t("pages.admin.components.formLanguages.search")} autoFocus />
          <SelectList
            className="p-1"
            items={languages.statuses}
            renderEmptyState={() => <SelectEmpty className="flex">{t("pages.admin.components.formLanguages.noMatch")}</SelectEmpty>}
          >
            {(status) => {
              const name = t(`locales.${status.id}`)

              return (
                <SelectItem id={status.id} textValue={`${name} ${status.id}`}>
                  <FormLanguagesOption status={status} />
                </SelectItem>
              )
            }}
          </SelectList>
        </Autocomplete>
      </SelectPopover>
    </Select>
  )
}
