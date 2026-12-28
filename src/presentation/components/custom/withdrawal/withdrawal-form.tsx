import type { JSX } from "react"

import { useForm } from "@tanstack/react-form"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"
import { submitForm } from "~/src/integrations/tanstack-form/form.submit"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"

import { submitWithdrawalMutation } from "~/src/modules/withdrawal/use-cases/submit-withdrawal"
import { WITHDRAWAL } from "~/src/modules/withdrawal/withdrawal.constants"
import { newWithdrawalValues } from "~/src/modules/withdrawal/withdrawal.form"
import type { Withdrawal } from "~/src/modules/withdrawal/withdrawal.types"
import { withdrawalZodSchemas } from "~/src/modules/withdrawal/withdrawal.zod"

import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

import { Button } from "~/src/presentation/components/shadcn/button"
import { FieldGroup } from "~/src/presentation/components/shadcn/field"

import { WithdrawalReceipt } from "~/src/presentation/components/custom/withdrawal/withdrawal-receipt"
import { WithdrawalTextField } from "~/src/presentation/components/custom/withdrawal/withdrawal-text-field"

export const WithdrawalForm = ({
  defaultValues = newWithdrawalValues(),
}: {
  readonly defaultValues?: Withdrawal["withdrawalForm"]
}): JSX.Element => {
  const t = useTranslations("pages.withdrawal.form")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()

  const submit = useMutation({
    ...submitWithdrawalMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: () => queryClient.invalidateQueries({ queryKey: WITHDRAWAL.QUERY_KEYS.ALL }),
  })

  const form = useForm({
    defaultValues,
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ value }) => {
      submit.mutate({ ...value, locale: getCurrentLocale() })
    },

    validators: { onChange: withdrawalZodSchemas.withdrawalForm },
  })

  if (submit.data) {
    return <WithdrawalReceipt receipt={submit.data} />
  }

  return (
    <form
      className="flex flex-col gap-6"
      method="post"
      noValidate
      onSubmit={(event) => {
        void submitForm({ event, form })
      }}
    >
      <p className="rounded-lg border border-border bg-muted/40 p-4 text-sm text-foreground">{t("statement")}</p>
      <FieldGroup>
        <form.Field name="name">{(field) => <WithdrawalTextField autoComplete="name" field={field} label={t("name")} />}</form.Field>
        <form.Field name="email">
          {(field) => (
            <WithdrawalTextField autoComplete="email" description={t("emailDescription")} field={field} label={t("email")} type="email" />
          )}
        </form.Field>
        <form.Field name="reference">
          {(field) => (
            <WithdrawalTextField autoComplete="off" description={t("referenceDescription")} field={field} label={t("reference")} />
          )}
        </form.Field>
      </FieldGroup>
      <Button className="w-fit" isPending={submit.isPending} type="submit">
        {t("confirm")}
      </Button>
    </form>
  )
}
