import type { ErrorContext } from "@better-fetch/fetch"
import { useMutation } from "@tanstack/react-query"
import { useRouter } from "@tanstack/react-router"
import { createClientOnlyFn } from "@tanstack/react-start"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { authClient } from "~/src/integrations/better-auth/auth.client"
import { authErrorKey } from "~/src/integrations/better-auth/auth.errors"

import { type OAUTH_PROVIDERS, SETTINGS_TAB } from "~/src/data/auth"

type Provider = (typeof OAUTH_PROVIDERS)[number]["id"]

const linkSocial = createClientOnlyFn(
  ({
    callbackURL,
    onError,
    provider,
  }: {
    readonly callbackURL: string
    readonly onError: (context: ErrorContext) => void
    readonly provider: Provider
  }) => authClient.linkSocial({ callbackURL, errorCallbackURL: callbackURL, fetchOptions: { onError }, provider }),
)

export const useLinkSocialAccount = () => {
  const t = useTranslations("auth")
  const router = useRouter()

  return useMutation({
    mutationFn: (provider: Provider) => {
      const callbackURL = `${router.buildLocation({ to: "." }).publicHref}?${new URLSearchParams({ tab: SETTINGS_TAB.CONNECTED_ACCOUNTS }).toString()}`

      return linkSocial({
        callbackURL,

        onError: (context) => {
          toast.error(t(`errors.${authErrorKey(context.error)}`))
        },

        provider,
      })
    },
  })
}
