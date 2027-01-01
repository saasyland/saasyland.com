import type { JSX } from "react"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { signOutUserMutation } from "~/src/modules/account/use-cases/sign-out-user"
import { SESSION } from "~/src/modules/session/session.constants"

import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

import { Button } from "~/src/presentation/components/shadcn/button"

export const AcceptInvitationSignOut = (): JSX.Element => {
  const t = useTranslations("pages.auth.invite")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()

  const signOut = useMutation({
    ...signOutUserMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: () => queryClient.invalidateQueries({ queryKey: SESSION.QUERY_KEYS.CURRENT }),
  })

  return (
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
  )
}
