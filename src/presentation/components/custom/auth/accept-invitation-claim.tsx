import type { JSX } from "react"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { INVITATION } from "~/src/modules/invitation/invitation.constants"
import { claimInvitationMutation } from "~/src/modules/invitation/use-cases/claim-invitation"

import { useFinishSignIn } from "~/src/hooks/auth/use-finish-sign-in"
import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

import { Button } from "~/src/presentation/components/shadcn/button"

import { APP_NAME } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const route = getRouteApi(ROUTES.AUTH.INVITE)

export const AcceptInvitationClaim = (): JSX.Element => {
  const t = useTranslations("pages.auth.invite")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()

  const { token = "" } = route.useSearch()
  const finishSignIn = useFinishSignIn()

  const claim = useMutation({
    ...claimInvitationMutation,

    onError: async (error) => {
      toast.error(errorMessage(error))
      await queryClient.invalidateQueries({ queryKey: INVITATION.QUERY_KEYS.DETAIL })
    },

    onSuccess: async () => {
      await finishSignIn()
      toast.success(t("welcome", { appName: APP_NAME }))
    },
  })

  return (
    <Button
      className="mt-10 h-11 w-full text-body-sm font-semibold"
      isPending={claim.isPending}
      onPress={() => {
        claim.mutate({ token })
      }}
    >
      {t("claim.submit")}
    </Button>
  )
}
