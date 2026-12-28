import { useMutation } from "@tanstack/react-query"
import { createClientOnlyFn } from "@tanstack/react-start"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { authClient } from "~/src/integrations/better-auth/auth.client"
import type { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { authErrorKey } from "~/src/integrations/better-auth/auth.errors"

import { useAuthRedirect } from "~/src/hooks/auth/use-auth-redirect"

import { ROUTES } from "~/src/routes"

const signInSocial = createClientOnlyFn((...input: Parameters<typeof authClient.signIn.social>) => authClient.signIn.social(...input))

export const useSocialSignIn = ({ returnsToPage }: { readonly returnsToPage: boolean }) => {
  const t = useTranslations("auth")

  const { hrefWithRedirect } = useAuthRedirect({ returnsToPage })

  return useMutation({
    mutationFn: (provider: (typeof AUTH.OAUTH.PROVIDERS)[number]["id"]) =>
      signInSocial({
        callbackURL: hrefWithRedirect(ROUTES.AUTH.CALLBACK),
        errorCallbackURL: hrefWithRedirect(ROUTES.AUTH.SIGN_IN),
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
