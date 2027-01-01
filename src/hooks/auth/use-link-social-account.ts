import { useMutation } from "@tanstack/react-query"
import { useRouter } from "@tanstack/react-router"
import { toast } from "sonner"

import { authClient } from "~/src/integrations/better-auth/auth.browser"
import type { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { SETTINGS } from "~/src/modules/_core/constants/settings"

import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

export const useLinkSocialAccount = () => {
  const router = useRouter()
  const errorMessage = useErrorMessage()

  return useMutation({
    mutationFn: (provider: (typeof AUTH.OAUTH.PROVIDERS)[number]["id"]) => {
      const callbackURL = router.buildLocation({ search: { tab: SETTINGS.TAB.CONNECTED_ACCOUNTS }, to: "." }).publicHref

      return authClient.linkSocial({ callbackURL, errorCallbackURL: callbackURL, provider })
    },

    onError: (error) => {
      toast.error(errorMessage(error))
    },
  })
}
