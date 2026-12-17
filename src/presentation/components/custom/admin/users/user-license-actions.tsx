import { type JSX, useState } from "react"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Ban, MailCheck } from "lucide-react"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import type { Permission } from "~/src/integrations/better-auth/auth.access"

import { LICENSE_QUERY_KEYS, type LicenseTier } from "~/src/modules/license/license.constants"
import { resendPurchaseConfirmationMutation } from "~/src/modules/license/use-cases/resend-purchase-confirmation"
import { revokeUserLicenseMutation } from "~/src/modules/license/use-cases/revoke-user-license"

import { useErrorMessage } from "~/src/hooks/use-error-message"
import { usePermits } from "~/src/hooks/use-permissions"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "~/src/presentation/components/shadcn/alert-dialog"
import { Button } from "~/src/presentation/components/shadcn/button"
import { CardFooter } from "~/src/presentation/components/shadcn/card"

const ACTIONS_PERMISSION: Permission = { license: ["resend", "revoke"] }

const ResendConfirmationButton = ({ userId }: { readonly userId: string }): JSX.Element => {
  const t = useTranslations("pages.admin.users.license.actions")
  const errorMessage = useErrorMessage()

  const resend = useMutation({
    ...resendPurchaseConfirmationMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: ({ email }) => {
      toast.success(t("resent", { email }))
    },
  })

  return (
    <Button
      className="h-auto min-h-8 gap-2 text-balance whitespace-normal"
      isPending={resend.isPending}
      onPress={() => {
        resend.mutate({ userId })
      }}
      size="sm"
      variant="outline"
    >
      <MailCheck aria-hidden className="size-4" />
      {t("resend")}
    </Button>
  )
}

const RevokeLicenseButton = ({ tier, userId }: { readonly tier: LicenseTier; readonly userId: string }): JSX.Element => {
  const t = useTranslations()
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()
  const [isOpen, setIsOpen] = useState(false)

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
      <AlertDialog isOpen={isOpen} onOpenChange={setIsOpen}>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("pages.admin.users.license.actions.revokeDialog.title")}</AlertDialogTitle>
          <AlertDialogDescription>
            {t("pages.admin.users.license.actions.revokeDialog.description", {
              tier: t(`components.custom.pricing.tiers.${tier}.name`),
            })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("pages.admin.users.license.actions.revokeDialog.cancel")}</AlertDialogCancel>
          <AlertDialogAction
            onPress={() => {
              revoke.mutate({ userId })
            }}
            variant="destructive"
          >
            {t("pages.admin.users.license.actions.revokeDialog.confirm")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialog>
    </>
  )
}

export const UserLicenseActions = ({ tier, userId }: { readonly tier: LicenseTier; readonly userId: string }): JSX.Element | undefined => {
  const permits = usePermits()

  if (!permits(ACTIONS_PERMISSION)) {
    return
  }

  return (
    <CardFooter className="flex-wrap gap-2">
      <ResendConfirmationButton userId={userId} />
      <RevokeLicenseButton tier={tier} userId={userId} />
    </CardFooter>
  )
}
