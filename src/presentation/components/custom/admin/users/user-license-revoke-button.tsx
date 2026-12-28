import type { JSX } from "react"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"
import { Ban } from "lucide-react"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { LICENSE } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"
import { revokeUserLicenseMutation } from "~/src/modules/license/use-cases/revoke-user-license"

import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

import { AlertDialogTrigger } from "~/src/presentation/components/shadcn/alert-dialog"
import { Button } from "~/src/presentation/components/shadcn/button"

import { ConfirmDialog } from "~/src/presentation/components/custom/feedback/confirm-dialog"

import { ROUTES } from "~/src/routes"

const route = getRouteApi(ROUTES.ADMIN.USERS.USER)

export const UserLicenseRevokeButton = ({ tier }: { readonly tier: License["select"]["tier"] }): JSX.Element => {
  const t = useTranslations()
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()

  const { userId } = route.useParams()
  const revoke = useMutation({
    ...revokeUserLicenseMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: async ({ email }) => {
      await queryClient.invalidateQueries({ queryKey: LICENSE.QUERY_KEYS.ALL })
      toast.success(t("pages.admin.users.license.actions.revoked", { email }))
    },
  })

  return (
    <AlertDialogTrigger>
      <Button className="h-auto min-h-8 gap-2 text-balance whitespace-normal" isPending={revoke.isPending} size="sm" variant="destructive">
        <Ban aria-hidden className="size-4" />
        {t("pages.admin.users.license.actions.revoke")}
      </Button>
      <ConfirmDialog
        cancel={t("pages.admin.users.license.actions.revokeDialog.cancel")}
        confirm={t("pages.admin.users.license.actions.revokeDialog.confirm")}
        description={t("pages.admin.users.license.actions.revokeDialog.description", {
          tier: t(`components.custom.pricing.tiers.${tier}.name`),
        })}
        onPress={() => {
          revoke.mutate({ userId })
        }}
        title={t("pages.admin.users.license.actions.revokeDialog.title")}
      />
    </AlertDialogTrigger>
  )
}
