import type { JSX } from "react"

import { useForm } from "@tanstack/react-form"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { fieldErrorMessage, isFieldInvalid, validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"
import { showFieldError, submitForm } from "~/src/integrations/tanstack-form/form.submit"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { INVITATION } from "~/src/modules/invitation/invitation.constants"
import type { Invitation } from "~/src/modules/invitation/invitation.types"
import { invitationZodSchemas } from "~/src/modules/invitation/invitation.zod"
import { acceptInvitationMutation } from "~/src/modules/invitation/use-cases/accept-invitation"

import { useFinishSignIn } from "~/src/hooks/auth/use-finish-sign-in"
import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Field, FieldGroup, FieldLabel } from "~/src/presentation/components/shadcn/field"
import { Input } from "~/src/presentation/components/shadcn/input"

import { PasswordInput } from "~/src/presentation/components/custom/auth/password-input"
import { PasswordRequirements } from "~/src/presentation/components/custom/auth/password-requirements"
import { ValidationFieldError } from "~/src/presentation/components/custom/feedback/validation-field-error"

import { AUTH_FIELD_CLASSES } from "~/src/presentation/styles/classes/auth"

import { APP_NAME } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const route = getRouteApi(ROUTES.AUTH.INVITE)

export const AcceptInvitationForm = ({ email }: { readonly email: Invitation["select"]["email"] }): JSX.Element => {
  const t = useTranslations()
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()

  const { token = "" } = route.useSearch()
  const finishSignIn = useFinishSignIn()

  const accept = useMutation({
    ...acceptInvitationMutation,
    onError: () => queryClient.invalidateQueries({ queryKey: INVITATION.QUERY_KEYS.DETAIL }),

    onSuccess: async () => {
      await finishSignIn()
      toast.success(t("pages.auth.invite.welcome", { appName: APP_NAME }))
    },
  })

  const form = useForm({
    defaultValues: { name: "", password: "" },
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ formApi, value }) => {
      accept.mutate(
        { ...value, token },
        {
          onError: (error) => {
            if (error.message === ERROR_CODES.PASSWORD_COMPROMISED.code) {
              showFieldError({
                fieldError: { controlId: "invite-password", field: "password", message: AUTH.ERROR_MESSAGES.PASSWORD_COMPROMISED },
                form: formApi,
              })

              return
            }

            toast.error(errorMessage(error))
          },
        },
      )
    },

    validators: { onChange: invitationZodSchemas.acceptInvitationForm },
  })

  return (
    <form
      className="flex flex-col gap-6"
      method="post"
      noValidate
      onSubmit={(event) => {
        void submitForm({ event, form })
      }}
    >
      <FieldGroup>
        <Field>
          <FieldLabel className="text-body-sm text-foreground" htmlFor="invite-email">
            {t("pages.auth.invite.form.email")}
          </FieldLabel>
          <Input className="h-11 px-3 text-foreground" id="invite-email" readOnly type="email" value={email} />
        </Field>
        <form.Field name="name">
          {(field) => {
            const isInvalid = isFieldInvalid(field)

            return (
              <Field data-invalid={isInvalid}>
                <FieldLabel className="text-body-sm text-foreground" htmlFor="invite-name">
                  {t("pages.auth.invite.form.name")}
                </FieldLabel>
                <Input
                  aria-describedby="invite-name-error"
                  aria-invalid={isInvalid}
                  autoComplete="name"
                  className={AUTH_FIELD_CLASSES.INPUT}
                  id="invite-name"
                  name={field.name}
                  onBlur={field.handleBlur}
                  onChange={(event) => {
                    field.handleChange(event.target.value)
                  }}
                  placeholder={t("auth.form.placeholders.name")}
                  value={field.state.value}
                />
                {isInvalid && (
                  <ValidationFieldError
                    id="invite-name-error"
                    message={fieldErrorMessage(field.state.meta.errors)}
                    namespace={NAMESPACES.AUTH.VALIDATIONS}
                    values={AUTH.LIMITS}
                  />
                )}
              </Field>
            )
          }}
        </form.Field>
        <form.Field name="password">
          {(field) => {
            const isInvalid = isFieldInvalid(field)

            return (
              <Field data-invalid={isInvalid}>
                <FieldLabel className="text-body-sm text-foreground" htmlFor="invite-password">
                  {t("pages.auth.invite.form.password")}
                </FieldLabel>
                <PasswordInput
                  aria-describedby="invite-password-error invite-password-requirements"
                  aria-invalid={isInvalid}
                  autoComplete="new-password"
                  id="invite-password"
                  name={field.name}
                  onBlur={field.handleBlur}
                  onChange={(event) => {
                    field.handleChange(event.target.value)
                  }}
                  value={field.state.value}
                />
                {isInvalid && (
                  <ValidationFieldError
                    id="invite-password-error"
                    message={fieldErrorMessage(field.state.meta.errors)}
                    namespace={NAMESPACES.AUTH.VALIDATIONS}
                    values={AUTH.LIMITS}
                  />
                )}
              </Field>
            )
          }}
        </form.Field>
      </FieldGroup>

      <form.Subscribe selector={(state) => state.values.password}>
        {(password) => <PasswordRequirements id="invite-password-requirements" password={password} />}
      </form.Subscribe>

      <Button className={AUTH_FIELD_CLASSES.SUBMIT} isPending={accept.isPending} type="submit">
        {accept.isPending && <Loader2 aria-hidden className="size-4 animate-spin" strokeWidth={1.5} />}
        {accept.isPending ? t("pages.auth.invite.form.submitting") : t("pages.auth.invite.form.submit")}
      </Button>
    </form>
  )
}
