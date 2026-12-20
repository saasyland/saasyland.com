import { type JSX, useId } from "react"

import { useForm } from "@tanstack/react-form"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"
import { submitForm } from "~/src/integrations/tanstack-form/form.submit"

import { SESSION_QUERY_KEYS } from "~/src/modules/session/session.constants"
import { TWO_FACTOR_INTENT, TWO_FACTOR_METHOD, type TwoFactorIntent } from "~/src/modules/two-factor/two-factor.constants"
import { twoFactorZodSchemas } from "~/src/modules/two-factor/two-factor.zod"
import { disableTwoFactorMutation } from "~/src/modules/two-factor/use-cases/disable-two-factor"
import { enableTwoFactorMutation } from "~/src/modules/two-factor/use-cases/enable-two-factor"
import { generateBackupCodesMutation } from "~/src/modules/two-factor/use-cases/generate-backup-codes"

import { useErrorMessage } from "~/src/hooks/use-error-message"

import { Button } from "~/src/presentation/components/shadcn/button"
import { FieldGroup } from "~/src/presentation/components/shadcn/field"

import { PasswordField } from "~/src/presentation/components/custom/settings/password-field"

interface TwoFactorPasswordStepProps {
  readonly intent: TwoFactorIntent
  readonly onBackupCodes: (backupCodes: readonly string[]) => void
  readonly onDisabled: () => void
  readonly onEnabled: (setup: { readonly backupCodes: readonly string[]; readonly totpUri: string }) => void
}

export const TwoFactorPasswordStep = ({ intent, onBackupCodes, onDisabled, onEnabled }: TwoFactorPasswordStepProps): JSX.Element => {
  const t = useTranslations("auth.security.twoFactor")
  const passwordId = useId()

  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()

  const onError = (error: Error): void => {
    toast.error(errorMessage(error))
  }
  const enableTwoFactor = useMutation({ ...enableTwoFactorMutation, onError })
  const disableTwoFactor = useMutation({
    ...disableTwoFactorMutation,
    onError,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEYS.ALL }),
  })
  const generateBackupCodes = useMutation({ ...generateBackupCodesMutation, onError })

  const form = useForm({
    defaultValues: { password: "" },
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ value }) => {
      if (intent === TWO_FACTOR_INTENT.DISABLE) {
        disableTwoFactor.mutate(value, {
          onSuccess: () => {
            toast.success(t("disabled"))
            onDisabled()
          },
        })

        return
      }

      if (intent === TWO_FACTOR_INTENT.REGENERATE) {
        generateBackupCodes.mutate(value, {
          onSuccess: ({ backupCodes }) => {
            toast.success(t("regenerated"))
            onBackupCodes(backupCodes)
          },
        })

        return
      }

      enableTwoFactor.mutate(value, {
        onSuccess: (result) => {
          if (result.method !== TWO_FACTOR_METHOD.TOTP) {
            toast.error(t("setupError"))

            return
          }

          onEnabled({ backupCodes: result.backupCodes, totpUri: result.totpURI })
        },
      })
    },

    validators: { onChange: twoFactorZodSchemas.enableTwoFactor },
  })

  const isPending = enableTwoFactor.isPending || disableTwoFactor.isPending || generateBackupCodes.isPending

  return (
    <form
      method="post"
      noValidate
      onSubmit={(event) => {
        void submitForm({ event, form })
      }}
    >
      <FieldGroup className="gap-4">
        <form.Field name="password">
          {(field) => <PasswordField autoComplete="current-password" field={field} id={passwordId} label={t("password")} />}
        </form.Field>

        <Button isPending={isPending} type="submit" variant={intent === TWO_FACTOR_INTENT.DISABLE ? "destructive" : "default"}>
          {t(`confirm.${intent}`)}
        </Button>
      </FieldGroup>
    </form>
  )
}
