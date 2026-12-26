import { type JSX, useState } from "react"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"
import { Ban } from "lucide-react"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { LICENSE_QUERY_KEYS, type LicenseTier } from "~/src/modules/license/license.constants"
import { revokeUserLicenseMutation } from "~/src/modules/license/use-cases/revoke-user-license"

import { useErrorMessage } from "~/src/hooks/use-error-message"

import { Button } from "~/src/presentation/components/shadcn/button"

import { ConfirmDialog } from "~/src/presentation/components/custom/feedback/confirm-dialog"

const route = getRouteApi("/admin/users/$userId")

export const UserLicenseRevokeButton = ({ tier }: { readonly tier: LicenseTier }): JSX.Element => {
  const t = useTranslations()
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()
  const [isOpen, setIsOpen] = useState(false)

  const { userId } = route.useParams()
  const revoke = useMutation({
    ...revokeUserLicenseMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: async ({ email }) => {
      await queryClient.invalidateQueries({ queryKey: LICENSE_QUERY_KEYS.ALL })
      toast.success(t("pages.admin.users.license.actions.revoked", { email }))
    },
  })

  return (
    <>
      <Button
        className="h-auto min-h-8 gap-2 text-balance whitespace-normal"
        isPending={revoke.isPending}
        onPress={() => {
          setIsOpen(true)
        }}
        size="sm"
        variant="destructive"
      >
        <Ban aria-hidden className="size-4" />
        {t("pages.admin.users.license.actions.revoke")}
      </Button>
      <ConfirmDialog
        isOpen={isOpen}
        onOpenChange={setIsOpen}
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
    </>
  )
}
