import { type JSX, use } from "react"

import { useForm } from "@tanstack/react-form"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { OverlayTriggerStateContext } from "react-aria-components"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"

import { LICENSE } from "~/src/modules/license/license.constants"
import { licenseZodSchemas } from "~/src/modules/license/license.zod"
import { assignUnlicensedOrderMutation } from "~/src/modules/license/use-cases/assign-unlicensed-order"
import type { Order } from "~/src/modules/order/order.types"

import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

import { AssignOrderAccountField } from "~/src/presentation/components/custom/admin/license/assign-order-account-field"
import { DialogForm } from "~/src/presentation/components/custom/feedback/dialog-form"

export const AssignOrderForm = ({ orderId }: { readonly orderId: Order["select"]["id"] }): JSX.Element => {
  const t = useTranslations("dashboard.license.unlicensedOrders.assign")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()
  const dialog = use(OverlayTriggerStateContext)

  const assign = useMutation({
    ...assignUnlicensedOrderMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: async (account) => {
      await queryClient.invalidateQueries({ queryKey: LICENSE.QUERY_KEYS.ALL })
      toast.success(t("success", account))
      dialog?.close()
    },
  })

  const form = useForm({
    defaultValues: { userId: "" },
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ value }) => {
      assign.mutate({ orderId, userId: value.userId })
    },

    validators: { onChange: licenseZodSchemas.assignOrderForm },
  })

  return (
    <DialogForm
      cancel={t("cancel")}
      confirm={t("confirm")}
      description={t("description", { order: orderId })}
      form={form}
      isPending={assign.isPending}
      title={t("title")}
    >
      <form.Field name="userId">{(field) => <AssignOrderAccountField field={field} />}</form.Field>
    </DialogForm>
  )
}
