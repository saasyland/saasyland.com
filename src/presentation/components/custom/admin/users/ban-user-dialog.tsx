import type { ComponentProps, JSX } from "react"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { SESSION_QUERY_KEYS } from "~/src/modules/session/session.constants"
import { banUserMutation } from "~/src/modules/user/use-cases/ban-user"
import { USER_QUERY_KEYS } from "~/src/modules/user/user.constants"
import type { User } from "~/src/modules/user/user.types"

import { useErrorMessage } from "~/src/hooks/use-error-message"

import { ConfirmDialog } from "~/src/presentation/components/custom/feedback/confirm-dialog"

interface BanUserDialogProps extends Pick<ComponentProps<typeof ConfirmDialog>, "isOpen" | "onOpenChange"> {
  readonly user: User["select"]
}

export const BanUserDialog = ({ user, ...props }: BanUserDialogProps): JSX.Element => {
  const t = useTranslations("pages.admin.users.actions")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()

  const banUser = useMutation({
    ...banUserMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: USER_QUERY_KEYS.ALL }),
        queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEYS.USER }),
      ])
      toast.success(t("feedback.banSuccess"))
    },
  })

  return (
    <ConfirmDialog
      {...props}
      cancel={t("banDialog.cancel")}
      confirm={t("banDialog.confirm")}
      description={t("banDialog.description", { name: user.name })}
      isDisabled={banUser.isPending}
      onPress={() => {
        banUser.mutate({ userId: user.id })
      }}
      title={t("banDialog.title")}
    />
  )
}
