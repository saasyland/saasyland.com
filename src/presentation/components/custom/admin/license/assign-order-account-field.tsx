import { type JSX, useId, useState } from "react"

import { useQuery } from "@tanstack/react-query"
import { useTranslations } from "use-intl/react"

import { fieldErrorMessage, isFieldInvalid } from "~/src/integrations/tanstack-form/form.fields"
import type { Form } from "~/src/integrations/tanstack-form/form.types"

import { searchUsersQuery } from "~/src/modules/user/use-cases/search-users"

import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "~/src/presentation/components/shadcn/combobox"
import { Field, FieldDescription, FieldLabel } from "~/src/presentation/components/shadcn/field"

import { ValidationFieldError } from "~/src/presentation/components/custom/feedback/validation-field-error"

const NAMESPACE = "dashboard.license.unlicensedOrders.assign"

export const AssignOrderAccountField = ({ field }: { readonly field: Form["stringField"] }): JSX.Element => {
  const t = useTranslations(NAMESPACE)
  const id = useId()
  const [text, setText] = useState("")

  const { data = [] } = useQuery(searchUsersQuery({ text }))

  return (
    <Field data-invalid={isFieldInvalid(field)}>
      <Combobox
        allowsEmptyCollection
        className="flex flex-col gap-2"
        inputValue={text}
        items={data}
        menuTrigger="input"
        onBlur={field.handleBlur}
        onChange={(key) => {
          field.handleChange(typeof key === "string" ? key : "")
        }}
        onInputChange={setText}
      >
        <FieldLabel>{t("account")}</FieldLabel>
        <ComboboxInput
          aria-describedby={`${id}-hint ${id}-error`}
          aria-invalid={isFieldInvalid(field)}
          name={field.name}
          placeholder={t("placeholder")}
          showTrigger={false}
        />
        <FieldDescription id={`${id}-hint`}>{t("hint")}</FieldDescription>
        {isFieldInvalid(field) && (
          <ValidationFieldError
            id={`${id}-error`}
            message={fieldErrorMessage(field.state.meta.errors)}
            namespace={`${NAMESPACE}.validations`}
          />
        )}
        <ComboboxContent>
          <ComboboxList items={data} renderEmptyState={() => <ComboboxEmpty>{t("empty")}</ComboboxEmpty>}>
            {(account) => (
              <ComboboxItem id={account.id} textValue={account.title}>
                <span className="flex min-w-0 flex-col">
                  <span className="truncate">{account.title}</span>
                  <span className="truncate text-spec text-muted-foreground">{account.detail}</span>
                </span>
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    </Field>
  )
}
