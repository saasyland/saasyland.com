import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useRouter } from "@tanstack/react-router"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { expireSession } from "~/src/integrations/better-auth/auth.session"

import { signOutUserMutation } from "~/src/modules/account/use-cases/sign-out-user"

import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

import { ROUTES } from "~/src/routes"

export const useSignOut = () => {
  const t = useTranslations("auth.session")
  const queryClient = useQueryClient()
  const router = useRouter()
  const errorMessage = useErrorMessage()

  return useMutation({
    ...signOutUserMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: async () => {
      toast.dismiss()
      await expireSession(queryClient)
      await router.navigate({ replace: true, to: ROUTES.AUTH.SIGN_IN })
      toast.success(t("signedOut"))
    },
  })
}
