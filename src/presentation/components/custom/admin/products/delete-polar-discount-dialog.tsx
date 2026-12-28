import type { ComponentProps, JSX } from "react"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { POLAR } from "~/src/integrations/polar/polar.constants"
import { deletePolarDiscountMutation } from "~/src/integrations/polar/polar.discounts"
import type { Polar } from "~/src/integrations/polar/polar.types"

import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

import { ConfirmDialog } from "~/src/presentation/components/custom/feedback/confirm-dialog"

interface DeletePolarDiscountDialogProps extends Pick<ComponentProps<typeof ConfirmDialog>, "isOpen" | "onOpenChange"> {
  readonly discount: Polar["discountCode"]
}

export const DeletePolarDiscountDialog = ({ discount, ...props }: DeletePolarDiscountDialogProps): JSX.Element => {
  const t = useTranslations("pages.admin.discounts.delete")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()

  const remove = useMutation({
    ...deletePolarDiscountMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: POLAR.DISCOUNT.QUERY_KEY })
      toast.success(t("success", { code: discount.code }))
    },
  })

  return (
    <ConfirmDialog
      {...props}
      cancel={t("cancel")}
      confirm={t("confirm")}
      description={t("body")}
      onPress={() => {
        remove.mutate({ discountId: discount.id })
      }}
      title={t("title", { code: discount.code })}
    />
  )
}
