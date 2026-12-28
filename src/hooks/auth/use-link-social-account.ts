import { useMutation } from "@tanstack/react-query"
import { useRouter } from "@tanstack/react-router"
import { createClientOnlyFn } from "@tanstack/react-start"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { authClient } from "~/src/integrations/better-auth/auth.client"
import type { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { authErrorKey } from "~/src/integrations/better-auth/auth.errors"

import { SETTINGS } from "~/src/modules/_core/constants/settings"

const linkSocial = createClientOnlyFn((...input: Parameters<typeof authClient.linkSocial>) => authClient.linkSocial(...input))

export const useLinkSocialAccount = () => {
  const t = useTranslations("auth")
  const router = useRouter()

  return useMutation({
    mutationFn: (provider: (typeof AUTH.OAUTH.PROVIDERS)[number]["id"]) => {
      const callbackURL = `${router.buildLocation({ to: "." }).publicHref}?${new URLSearchParams({ tab: SETTINGS.TAB.CONNECTED_ACCOUNTS }).toString()}`

      return linkSocial({
        callbackURL,
        errorCallbackURL: callbackURL,
        fetchOptions: {
          onError: (context) => {
            toast.error(t(`errors.${authErrorKey(context.error)}`))
          },
        },
        provider,
      })
    },
  })
}
