import { type JSX, useState } from "react"

import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { useRouter } from "@tanstack/react-router"
import { KeyRound, Pencil, Trash2, UserCog, VenetianMask } from "lucide-react"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { hasPermission } from "~/src/integrations/better-auth/auth.access"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { removeUserData } from "~/src/integrations/better-auth/auth.session"

import { SESSION } from "~/src/modules/session/session.constants"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"
import { impersonateUserMutation } from "~/src/modules/user/use-cases/impersonate-user"
import { setUserRoleMutation } from "~/src/modules/user/use-cases/set-user-role"
import { unbanUserMutation } from "~/src/modules/user/use-cases/unban-user"
import { USER } from "~/src/modules/user/user.constants"
import type { User } from "~/src/modules/user/user.types"

import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

import { selectedOption } from "~/src/lib/forms/select-option"

import { Dialog } from "~/src/presentation/components/shadcn/dialog"
import {
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from "~/src/presentation/components/shadcn/dropdown-menu"

import { BanUserDialog } from "~/src/presentation/components/custom/admin/users/ban-user-dialog"
import { DeleteUserDialog } from "~/src/presentation/components/custom/admin/users/delete-user-dialog"
import { EditUserForm } from "~/src/presentation/components/custom/admin/users/edit-user-form"
import { ResetUserPasswordForm } from "~/src/presentation/components/custom/admin/users/reset-user-password-form"
import { UserBanItem } from "~/src/presentation/components/custom/admin/users/user-ban-item"
import { RowMenu } from "~/src/presentation/components/custom/data-grid/row-menu"

import { ROUTES } from "~/src/routes"

const USER_DIALOG = {
  BAN: "ban",
  DELETE: "delete",
  EDIT: "edit",
  RESET_PASSWORD: "resetPassword",
} as const

export const UserActions = ({ user }: { readonly user: User["select"] }): JSX.Element => {
  const t = useTranslations("pages.admin.users")
  const router = useRouter()
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()
  const [dialog, setDialog] = useState<(typeof USER_DIALOG)[keyof typeof USER_DIALOG]>()
  const isSelf = useSuspenseQuery(getCurrentSessionQuery).data?.user.id === user.id
  const canImpersonate = !isSelf && !user.banned && !hasPermission({ permission: { admin: ["access"] }, role: user.role })

  const onError = (error: Error): void => {
    toast.error(errorMessage(error))
  }
  const setRole = useMutation({
    ...setUserRoleMutation,
    onError,

    onSuccess: async (_result, { role }) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: USER.QUERY_KEYS.ALL }),
        queryClient.invalidateQueries({ queryKey: SESSION.QUERY_KEYS.USER }),
      ])
      toast.success(t("actions.feedback.roleSuccess", { name: user.name, role: t(`filters.role.options.${role}`) }))
    },
  })
  const unbanUser = useMutation({
    ...unbanUserMutation,
    onError,

    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: USER.QUERY_KEYS.ALL })
      toast.success(t("actions.feedback.unbanSuccess"))
    },
  })
  const impersonate = useMutation({
    ...impersonateUserMutation,
    onError,

    onSuccess: async () => {
      removeUserData(queryClient)
      router.clearCache()
      await router.navigate({ replace: true, to: ROUTES.APP.INDEX })
      toast.success(t("actions.feedback.impersonateSuccess", { name: user.name }))
    },
  })

  const closeDialog = (): void => {
    setDialog(undefined)
  }

  return (
    <div className="flex justify-end">
      <RowMenu
        isPending={setRole.isPending || unbanUser.isPending || impersonate.isPending}
        label={t("actions.row.menu", { name: user.name })}
      >
        <DropdownMenuItem
          onAction={() => {
            setDialog(USER_DIALOG.EDIT)
          }}
          textValue={t("actions.row.edit")}
        >
          <Pencil aria-hidden />
          {t("actions.row.edit")}
        </DropdownMenuItem>
        {!isSelf && (
          <DropdownMenuSub>
            <DropdownMenuSubTrigger textValue={t("actions.row.changeRole")}>
              <UserCog aria-hidden />
              {t("actions.row.changeRole")}
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent
              disabledKeys={[user.role]}
              onAction={(role) => {
                setRole.mutate({ role: selectedOption({ fallback: user.role, key: role, options: AUTH.ROLES }), userId: user.id })
              }}
              selectedKeys={[user.role]}
              selectionMode="single"
            >
              {AUTH.ROLES.map((role) => (
                <DropdownMenuItem id={role} key={role}>
                  {t(`filters.role.options.${role}`)}
                </DropdownMenuItem>
              ))}
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        )}
        <DropdownMenuItem
          onAction={() => {
            setDialog(USER_DIALOG.RESET_PASSWORD)
          }}
          textValue={t("actions.row.resetPassword")}
        >
          <KeyRound aria-hidden />
          {t("actions.row.resetPassword")}
        </DropdownMenuItem>
        {canImpersonate && (
          <DropdownMenuItem
            onAction={() => {
              impersonate.mutate({ userId: user.id })
            }}
            textValue={t("actions.row.impersonate")}
          >
            <VenetianMask aria-hidden />
            {t("actions.row.impersonate")}
          </DropdownMenuItem>
        )}
        {!isSelf && <DropdownMenuSeparator />}
        {!isSelf && (
          <UserBanItem
            onBan={() => {
              setDialog(USER_DIALOG.BAN)
            }}
            onUnban={() => {
              unbanUser.mutate({ userId: user.id })
            }}
            user={user}
          />
        )}
        {!isSelf && (
          <DropdownMenuItem
            onAction={() => {
              setDialog(USER_DIALOG.DELETE)
            }}
            variant="destructive"
            textValue={t("actions.row.delete")}
          >
            <Trash2 aria-hidden />
            {t("actions.row.delete")}
          </DropdownMenuItem>
        )}
      </RowMenu>

      <Dialog isOpen={dialog === USER_DIALOG.EDIT} onOpenChange={closeDialog}>
        <EditUserForm user={user} />
      </Dialog>
      <Dialog isOpen={dialog === USER_DIALOG.RESET_PASSWORD} onOpenChange={closeDialog}>
        <ResetUserPasswordForm user={user} />
      </Dialog>
      <BanUserDialog isOpen={dialog === USER_DIALOG.BAN} onOpenChange={closeDialog} user={user} />
      <DeleteUserDialog isOpen={dialog === USER_DIALOG.DELETE} onOpenChange={closeDialog} user={user} />
    </div>
  )
}
