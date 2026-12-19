import type { JSX } from "react"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { INVITATION_QUERY_KEYS } from "~/src/modules/invitation/invitation.constants"
import type { Invitation } from "~/src/modules/invitation/invitation.types"
import { claimInvitationMutation } from "~/src/modules/invitation/use-cases/claim-invitation"

import { useAuthRedirect } from "~/src/hooks/use-auth-redirect"
import { useErrorMessage } from "~/src/hooks/use-error-message"

import { Button } from "~/src/presentation/components/shadcn/button"

import { AcceptInvitationHeading } from "~/src/presentation/components/custom/auth/accept-invitation-heading"

import { APP_NAME } from "~/src/presentation/branding"

interface AcceptInvitationClaimProps {
  readonly invitation: NonNullable<Invitation["link"]["invitation"]>
  readonly token: string
}

export const AcceptInvitationClaim = ({ invitation, token }: AcceptInvitationClaimProps): JSX.Element => {
  const t = useTranslations("pages.auth.invite")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()

  const { finishSignIn } = useAuthRedirect()

  const claim = useMutation({
    ...claimInvitationMutation,

    onError: async (error) => {
      toast.error(errorMessage(error))
      await queryClient.invalidateQueries({ queryKey: INVITATION_QUERY_KEYS.DETAIL })
    },

    onSuccess: async () => {
      await finishSignIn()
      toast.success(t("welcome", { appName: APP_NAME }))
    },
  })

  return (
    <>
      <AcceptInvitationHeading description={t("claim.description", { email: invitation.email, role: t(`roles.${invitation.role}`) })}>
        {t("claim.title")}
      </AcceptInvitationHeading>
      <Button
        className="mt-10 h-11 w-full text-body-sm font-semibold"
        isPending={claim.isPending}
        onPress={() => {
          claim.mutate({ token })
        }}
      >
        {t("claim.submit")}
      </Button>
    </>
  )
}
