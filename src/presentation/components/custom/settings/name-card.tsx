import type { JSX } from "react"

import { useForm } from "@tanstack/react-form"
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { useRouter } from "@tanstack/react-router"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { AUTH_VALIDATION_PARAMS } from "~/src/integrations/better-auth/auth.constraints"
import { getCurrentSessionQuery } from "~/src/integrations/better-auth/auth.session"
import { fieldErrorMessage, isFieldInvalid, validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"
import { submitForm } from "~/src/integrations/tanstack-form/form.submit"

import { accountZodSchemas } from "~/src/modules/account/account.zod"
import { updateUserMutation } from "~/src/modules/account/use-cases/update-user"

import { useErrorMessage } from "~/src/hooks/use-error-message"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"
import { Field, FieldLabel } from "~/src/presentation/components/shadcn/field"
import { Input } from "~/src/presentation/components/shadcn/input"

import { ValidationFieldError } from "~/src/presentation/components/custom/validation-field-error"

const NAME_FIELD_ID = "account-name"

const NAME_ERROR_ID = "account-name-error"

export const NameCard = (): JSX.Element => {
  const t = useTranslations("auth.security.name")
  const queryClient = useQueryClient()
  const router = useRouter()
  const errorMessage = useErrorMessage()

  const name = useSuspenseQuery(getCurrentSessionQuery).data?.user.name ?? ""

  const updateUser = useMutation({
    ...updateUserMutation,
    onError: (error) => {
      toast.error(errorMessage(error))
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: getCurrentSessionQuery.queryKey })
      await router.invalidate()
      toast.success(t("saved"))
    },
  })

  const form = useForm({
    defaultValues: { name },
    listeners: { onBlur: validateOnBlur },
    onSubmit: ({ value }) => {
      updateUser.mutate(value)
    },
    validators: { onChange: accountZodSchemas.updateUser },
  })

  return (
    <form
      noValidate
      onSubmit={(event) => {
        void submitForm(event, form)
      }}
    >
      <Card>
        <CardHeader className="border-b">
          <CardTitle>
            <h2>{t("title")}</h2>
          </CardTitle>
          <CardDescription>{t("description")}</CardDescription>
        </CardHeader>
        <CardContent className="pb-(--card-spacing)">
          <form.Field name="name">
            {(field) => {
              const isInvalid = isFieldInvalid(field)

              return (
                <Field data-invalid={isInvalid}>
                  <FieldLabel htmlFor={NAME_FIELD_ID}>{t("label")}</FieldLabel>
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
                      namespace="auth.validations"
                      params={AUTH_VALIDATION_PARAMS}
                    />
                  )}
                </Field>
              )
            }}
          </form.Field>
        </CardContent>
        <CardFooter className="justify-end">
          <Button isPending={updateUser.isPending} size="sm" type="submit">
            {t("save")}
          </Button>
        </CardFooter>
      </Card>
    </form>
  )
}
