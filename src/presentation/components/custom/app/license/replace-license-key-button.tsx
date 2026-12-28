import type { JSX } from "react"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { currentLicenseKeyQuery } from "~/src/modules/license/use-cases/get-current-license-key"
import { replaceLicenseKeyMutation } from "~/src/modules/license/use-cases/replace-license-key"

import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

import { AlertDialogTrigger } from "~/src/presentation/components/shadcn/alert-dialog"
import { Button } from "~/src/presentation/components/shadcn/button"

import { ConfirmDialog } from "~/src/presentation/components/custom/feedback/confirm-dialog"

export const ReplaceLicenseKeyButton = (): JSX.Element => {
  const t = useTranslations("pages.license.replaceKey")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()

  const replace = useMutation({
    ...replaceLicenseKeyMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: ({ key }) => {
      queryClient.setQueryData(currentLicenseKeyQuery.queryKey, { isPending: false, key })
      toast.success(t("success"))
    },
  })

  return (
    <AlertDialogTrigger>
      <Button className="w-fit" isPending={replace.isPending} size="sm" variant="outline">
        {t("button")}
      </Button>
      <ConfirmDialog
        cancel={t("cancel")}
        confirm={t("confirm")}
        description={t("description")}
        onPress={() => {
          replace.mutate()
        }}
        title={t("title")}
      />
    </AlertDialogTrigger>
  )
}
