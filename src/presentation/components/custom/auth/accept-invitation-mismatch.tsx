import type { JSX } from "react"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { refreshUserData } from "~/src/integrations/better-auth/auth.session"

import { signOutUserMutation } from "~/src/modules/account/use-cases/sign-out-user"

import { useErrorMessage } from "~/src/hooks/use-error-message"

import { Button } from "~/src/presentation/components/shadcn/button"

import { AcceptInvitationHeading } from "~/src/presentation/components/custom/auth/accept-invitation-heading"

interface AcceptInvitationMismatchProps {
  readonly current: string
  readonly invited: string
}

export const AcceptInvitationMismatch = ({ current, invited }: AcceptInvitationMismatchProps): JSX.Element => {
  const t = useTranslations("pages.auth.invite")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()

  const signOut = useMutation({
    ...signOutUserMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: () => refreshUserData(queryClient),
  })

  return (
    <>
      <AcceptInvitationHeading description={t("mismatch.description", { current, invited })}>{t("mismatch.title")}</AcceptInvitationHeading>
      <Button
        className="mt-10 h-11 w-full text-body-sm font-semibold"
        isPending={signOut.isPending}
        onPress={() => {
          signOut.mutate()
        }}
        variant="outline"
      >
        {t("mismatch.signOut")}
      </Button>
    </>
  )
}
