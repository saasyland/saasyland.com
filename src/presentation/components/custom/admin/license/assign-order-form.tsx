import type { JSX } from "react"

import { useForm } from "@tanstack/react-form"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"
import { submitForm } from "~/src/integrations/tanstack-form/form.submit"

import { LICENSE_QUERY_KEYS } from "~/src/modules/license/license.constants"
import { licenseZodSchemas } from "~/src/modules/license/license.zod"
import { assignUnlicensedOrderMutation } from "~/src/modules/license/use-cases/assign-unlicensed-order"

import { useErrorMessage } from "~/src/hooks/use-error-message"

import { Button } from "~/src/presentation/components/shadcn/button"
import { DialogClose, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "~/src/presentation/components/shadcn/dialog"
import { FieldGroup } from "~/src/presentation/components/shadcn/field"

import { AssignOrderAccountField } from "~/src/presentation/components/custom/admin/license/assign-order-account-field"

const accountSchema = licenseZodSchemas.assignUnlicensedOrder.pick({ userId: true })

export const AssignOrderForm = ({ onAssigned, orderId }: { readonly onAssigned: () => void; readonly orderId: string }): JSX.Element => {
  const t = useTranslations("dashboard.license.unlicensedOrders.assign")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()

  const assign = useMutation({
    ...assignUnlicensedOrderMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: async (result) => {
      if ("refused" in result) {
        toast.error(t(`refused.${result.refused}`))

        return
      }

      await queryClient.invalidateQueries({ queryKey: LICENSE_QUERY_KEYS.ALL })
      toast.success(t("success", result.account))
      onAssigned()
    },
  })

  const form = useForm({
    defaultValues: { userId: "" },
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ value }) => {
      assign.mutate({ orderId, userId: value.userId })
    },

    validators: { onChange: accountSchema },
  })

  return (
    <form
      className="flex flex-col gap-4"
      method="post"
      noValidate
      onSubmit={(event) => {
        void submitForm({ event, form })
      }}
    >
      <DialogHeader>
        <DialogTitle>{t("title")}</DialogTitle>
        <DialogDescription>{t("description", { order: orderId })}</DialogDescription>
      </DialogHeader>
      <FieldGroup>
        <form.Field name="userId">{(field) => <AssignOrderAccountField field={field} />}</form.Field>
      </FieldGroup>
      <DialogFooter>
        <DialogClose>{t("cancel")}</DialogClose>
        <Button isPending={assign.isPending} type="submit">
          {t("confirm")}
        </Button>
      </DialogFooter>
    </form>
  )
}
