import type { JSX } from "react"

import { useForm } from "@tanstack/react-form"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"
import { submitForm } from "~/src/integrations/tanstack-form/form.submit"

import { accountZodSchemas } from "~/src/modules/account/account.zod"
import { SESSION } from "~/src/modules/session/session.constants"
import { TWO_FACTOR } from "~/src/modules/two-factor/two-factor.constants"
import type { TwoFactor } from "~/src/modules/two-factor/two-factor.types"
import { disableTwoFactorMutation } from "~/src/modules/two-factor/use-cases/disable-two-factor"
import { enableTwoFactorMutation } from "~/src/modules/two-factor/use-cases/enable-two-factor"
import { generateBackupCodesMutation } from "~/src/modules/two-factor/use-cases/generate-backup-codes"

import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

import { Button } from "~/src/presentation/components/shadcn/button"
import { FieldGroup } from "~/src/presentation/components/shadcn/field"

import { PasswordField } from "~/src/presentation/components/custom/settings/password-field"

interface TwoFactorPasswordStepProps {
  readonly intent: TwoFactor["intent"]
  readonly onBackupCodes: (codes: Pick<TwoFactor["setup"], "backupCodes">) => void
  readonly onDisabled: () => void
  readonly onEnabled: (setup: TwoFactor["setup"]) => void
}

export const TwoFactorPasswordStep = ({ intent, onBackupCodes, onDisabled, onEnabled }: TwoFactorPasswordStepProps): JSX.Element => {
  const t = useTranslations("auth.security.twoFactor")

  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()

  const onError = (error: Error): void => {
    toast.error(errorMessage(error))
  }
  const enableTwoFactor = useMutation({ ...enableTwoFactorMutation, onError })
  const disableTwoFactor = useMutation({
    ...disableTwoFactorMutation,
    onError,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: SESSION.QUERY_KEYS.ALL }),
  })
  const generateBackupCodes = useMutation({ ...generateBackupCodesMutation, onError })

  const form = useForm({
    defaultValues: { password: "" },
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ value }) => {
      if (intent === TWO_FACTOR.INTENT.DISABLE) {
        disableTwoFactor.mutate(value, {
          onSuccess: () => {
            toast.success(t("disabled"))
            onDisabled()
          },
        })

        return
      }

      if (intent === TWO_FACTOR.INTENT.REGENERATE) {
        generateBackupCodes.mutate(value, {
          onSuccess: (codes) => {
            toast.success(t("regenerated"))
            onBackupCodes(codes)
          },
        })

        return
      }

      enableTwoFactor.mutate(value, {
        onSuccess: (setup) => {
          if (setup.method === TWO_FACTOR.METHOD.TOTP) {
            onEnabled(setup)

            return
          }

          toast.error(t("setupError"))
        },
      })
    },

    validators: { onChange: accountZodSchemas.passwordInput },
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
        <form.Field name="password">{(field) => <PasswordField field={field} label={t("password")} />}</form.Field>

        <Button isPending={isPending} type="submit" variant={intent === TWO_FACTOR.INTENT.DISABLE ? "destructive" : "default"}>
          {t(`confirm.${intent}`)}
        </Button>
      </FieldGroup>
    </form>
  )
}
