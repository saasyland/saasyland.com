import { useMutation } from "@tanstack/react-query"
import { useRouter } from "@tanstack/react-router"
import { createClientOnlyFn } from "@tanstack/react-start"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { authClient } from "~/src/integrations/better-auth/auth.client"
import type { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { authErrorKey } from "~/src/integrations/better-auth/auth.errors"
import type { Auth } from "~/src/integrations/better-auth/auth.types"

import { ROUTES } from "~/src/routes"

const signInSocial = createClientOnlyFn((...input: Parameters<typeof authClient.signIn.social>) => authClient.signIn.social(...input))

export const useSocialSignIn = (search?: Auth["authSearch"]) => {
  const t = useTranslations("auth")

  const router = useRouter()

  return useMutation({
    mutationFn: (provider: (typeof AUTH.OAUTH.PROVIDERS)[number]["id"]) =>
      signInSocial({
        callbackURL: router.buildLocation({ search: { ...search }, to: ROUTES.AUTH.CALLBACK }).publicHref,
        errorCallbackURL: router.buildLocation({ search: { ...search }, to: ROUTES.AUTH.SIGN_IN }).publicHref,
        fetchOptions: {
          onError: (context) => {
            toast.error(t(`errors.${authErrorKey(context.error)}`))
          },

          onSuccess: () => {
            toast.success(t("oauth.success"))
          },
        },
        provider,
      }),
  })
}
