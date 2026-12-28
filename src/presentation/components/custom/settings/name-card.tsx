import type { JSX } from "react"

import { useForm } from "@tanstack/react-form"
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { useRouter } from "@tanstack/react-router"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { fieldErrorMessage, isFieldInvalid, validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"
import { submitForm } from "~/src/integrations/tanstack-form/form.submit"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { accountZodSchemas } from "~/src/modules/account/account.zod"
import { changeNameMutation } from "~/src/modules/account/use-cases/change-name"
import { SESSION } from "~/src/modules/session/session.constants"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Field, FieldContent, FieldDescription, FieldLabel, FieldTitle } from "~/src/presentation/components/shadcn/field"
import { Input } from "~/src/presentation/components/shadcn/input"

import { ValidationFieldError } from "~/src/presentation/components/custom/feedback/validation-field-error"

import { SETTINGS_CONTROL_CLASS, SETTINGS_ROW_CLASS } from "~/src/presentation/styles/classes/settings"

const NAME_FIELD_ID = "account-name"

const NAME_ERROR_ID = "account-name-error"

export const NameCard = (): JSX.Element => {
  const t = useTranslations("auth.security.name")
  const queryClient = useQueryClient()
  const router = useRouter()
  const errorMessage = useErrorMessage()

  const name = useSuspenseQuery(getCurrentSessionQuery).data?.user.name ?? ""

  const changeName = useMutation({
    ...changeNameMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: SESSION.QUERY_KEYS.CURRENT })
      await router.invalidate()
      toast.success(t("saved"))
    },
  })

  const form = useForm({
    defaultValues: { name },
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ value }) => {
      changeName.mutate(value)
    },

    validators: { onChange: accountZodSchemas.changeName },
  })

  return (
    <form
      method="post"
      noValidate
      onSubmit={(event) => {
        void submitForm({ event, form })
      }}
    >
      <Field className={SETTINGS_ROW_CLASS} orientation="responsive">
        <FieldContent>
          <FieldTitle>
            <h3>{t("title")}</h3>
          </FieldTitle>
          <FieldDescription>{t("description")}</FieldDescription>
        </FieldContent>
        <div className={SETTINGS_CONTROL_CLASS}>
          <form.Field name="name">
            {(field) => {
              const isInvalid = isFieldInvalid(field)

              return (
                <Field data-invalid={isInvalid}>
                  <FieldLabel className="sr-only" htmlFor={NAME_FIELD_ID}>
                    {t("label")}
                  </FieldLabel>
                  <Input
                    aria-describedby={NAME_ERROR_ID}
                    aria-invalid={isInvalid}
                    autoComplete="name"
                    id={NAME_FIELD_ID}
                    name={field.name}
                    onBlur={field.handleBlur}
                    onChange={(event) => {
                      field.handleChange(event.target.value)
                    }}
                    value={field.state.value}
                  />
                  {isInvalid && (
                    <ValidationFieldError
                      id={NAME_ERROR_ID}
                      message={fieldErrorMessage(field.state.meta.errors)}
                      namespace={NAMESPACES.AUTH.VALIDATIONS}
                      values={AUTH.LIMITS}
                    />
                  )}
                </Field>
              )
            }}
          </form.Field>
          <Button className="self-end" isPending={changeName.isPending} size="sm" type="submit">
            {t("save")}
          </Button>
        </div>
      </Field>
    </form>
  )
}
