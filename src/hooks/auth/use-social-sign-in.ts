import { useMutation } from "@tanstack/react-query"
import { useRouter } from "@tanstack/react-router"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { authClient } from "~/src/integrations/better-auth/auth.browser"
import type { AUTH } from "~/src/integrations/better-auth/auth.constants"
import type { Auth } from "~/src/integrations/better-auth/auth.types"

import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

import { ROUTES } from "~/src/routes"

export const useSocialSignIn = (search?: Auth["authSearch"]) => {
  const t = useTranslations("auth.oauth")
  const router = useRouter()
  const errorMessage = useErrorMessage()

  return useMutation({
    mutationFn: (provider: (typeof AUTH.OAUTH.PROVIDERS)[number]["id"]) =>
      authClient.signIn.social({
        callbackURL: router.buildLocation({ search: { ...search }, to: ROUTES.AUTH.CALLBACK }).publicHref,
        errorCallbackURL: router.buildLocation({ search: { ...search }, to: ROUTES.AUTH.SIGN_IN }).publicHref,
        provider,
      }),

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: () => {
      toast.success(t("success"))
    },
  })
}
