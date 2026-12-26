import type { JSX } from "react"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Trash2 } from "lucide-react"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { BUSINESS_PROFILE_QUERY_KEYS } from "~/src/modules/business-profile/business-profile.constants"
import { removeBusinessLogoMutation } from "~/src/modules/business-profile/use-cases/remove-business-logo"

import { useErrorMessage } from "~/src/hooks/use-error-message"

import { AlertDialogTrigger } from "~/src/presentation/components/shadcn/alert-dialog"
import { Button } from "~/src/presentation/components/shadcn/button"

import { ConfirmDialog } from "~/src/presentation/components/custom/feedback/confirm-dialog"

export const BusinessLogoRemoveButton = (): JSX.Element => {
  const t = useTranslations("pages.admin.settings.logo")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()

  const remove = useMutation({
    ...removeBusinessLogoMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: BUSINESS_PROFILE_QUERY_KEYS.ALL })
      toast.success(t("removed"))
    },
  })

  return (
    <AlertDialogTrigger>
      <Button isPending={remove.isPending} size="sm" variant="outline">
        <Trash2 aria-hidden className="size-4" />
        {t("remove")}
      </Button>
      <ConfirmDialog
        cancel={t("removeDialog.cancel")}
        confirm={t("removeDialog.confirm")}
        description={t("removeDialog.description")}
        onPress={() => {
          remove.mutate()
        }}
        title={t("removeDialog.title")}
      />
    </AlertDialogTrigger>
  )
}
