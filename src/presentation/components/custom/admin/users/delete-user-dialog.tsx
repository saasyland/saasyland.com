import type { ComponentProps, JSX } from "react"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useMatchRoute, useRouter } from "@tanstack/react-router"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { deleteUserMutation } from "~/src/modules/user/use-cases/delete-user"
import { USER_QUERY_KEYS } from "~/src/modules/user/user.constants"
import type { User } from "~/src/modules/user/user.types"

import { useErrorMessage } from "~/src/hooks/use-error-message"

import { ConfirmDialog } from "~/src/presentation/components/custom/feedback/confirm-dialog"

import { ROUTES } from "~/src/routes"

interface DeleteUserDialogProps
  extends Pick<ComponentProps<typeof ConfirmDialog>, "isOpen">, Required<Pick<ComponentProps<typeof ConfirmDialog>, "onOpenChange">> {
  readonly user: User["select"]
}

export const DeleteUserDialog = ({ onOpenChange, user, ...props }: DeleteUserDialogProps): JSX.Element => {
  const t = useTranslations("pages.admin.users.actions")
  const queryClient = useQueryClient()
  const router = useRouter()
  const matchRoute = useMatchRoute()
  const errorMessage = useErrorMessage()

  const deleteUser = useMutation({
    ...deleteUserMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: async () => {
      if (matchRoute({ params: { userId: user.id }, to: "/admin/users/$userId" }) !== false) {
        await router.navigate({ replace: true, to: ROUTES.ADMIN.USERS.ALL })
      }

      await queryClient.invalidateQueries({ queryKey: USER_QUERY_KEYS.ALL })
      toast.success(t("feedback.deleteSuccess"))
    },
  })

  return (
    <ConfirmDialog
      {...props}
      onOpenChange={onOpenChange}
      cancel={t("deleteDialog.cancel")}
      confirm={t("deleteDialog.confirm")}
      description={t("deleteDialog.description", { name: user.name })}
      isDisabled={deleteUser.isPending}
      onPress={() => {
        deleteUser.mutate(
          { userId: user.id },
          {
            onSuccess: () => {
              onOpenChange(false)
            },
          },
        )
      }}
      title={t("deleteDialog.title")}
    />
  )
}
