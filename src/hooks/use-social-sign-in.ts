import type { ErrorContext } from "@better-fetch/fetch"
import { useMutation } from "@tanstack/react-query"
import { createClientOnlyFn } from "@tanstack/react-start"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { authClient } from "~/src/integrations/better-auth/auth.client"
import { authErrorKey } from "~/src/integrations/better-auth/auth.errors"

import { useAuthRedirect } from "~/src/hooks/use-auth-redirect"

import type { OAUTH_PROVIDERS } from "~/src/data/auth"

import { ROUTES } from "~/src/routes"

type Provider = (typeof OAUTH_PROVIDERS)[number]["id"]

const signInSocial = createClientOnlyFn(
  ({
    callbackURL,
    errorCallbackURL,
    onError,
    onSuccess,
    provider,
  }: {
    readonly callbackURL: string
    readonly errorCallbackURL: string
    readonly onError: (context: ErrorContext) => void
    readonly onSuccess: () => void
    readonly provider: Provider
  }) => authClient.signIn.social({ callbackURL, errorCallbackURL, fetchOptions: { onError, onSuccess }, provider }),
)

export const useSocialSignIn = ({ returnsToPage }: { readonly returnsToPage: boolean }) => {
  const t = useTranslations("auth")

  const { hrefWithRedirect } = useAuthRedirect({ returnsToPage })

  return useMutation({
    mutationFn: (provider: Provider) =>
      signInSocial({
        callbackURL: hrefWithRedirect(ROUTES.AUTH.CALLBACK),
        errorCallbackURL: hrefWithRedirect(ROUTES.AUTH.SIGN_IN),

        onError: (context) => {
          toast.error(t(`errors.${authErrorKey(context.error)}`))
        },

        onSuccess: () => {
          toast.success(t("oauth.success"))
        },

        provider,
      }),
  })
}
