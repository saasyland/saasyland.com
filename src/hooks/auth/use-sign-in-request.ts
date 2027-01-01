import { useMutation } from "@tanstack/react-query"
import { useRouter } from "@tanstack/react-router"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { authClient } from "~/src/integrations/better-auth/auth.browser"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import type { Account } from "~/src/modules/account/account.types"

import { useFinishSignIn } from "~/src/hooks/auth/use-finish-sign-in"

import { ROUTES } from "~/src/routes"

export const useSignInRequest = () => {
  const t = useTranslations("pages.auth.sign-in.form")
  const router = useRouter()

  const finishSignIn = useFinishSignIn()

  return useMutation({
    mutationFn: (credentials: Account["signInWithPassword"]) => authClient.signIn.email(credentials),

    onError: async (error, { email }) => {
      if (error.message === ERROR_CODES.EMAIL_NOT_VERIFIED.code) {
        await router.navigate({ search: { email, unverified: true }, to: ROUTES.AUTH.VERIFY_EMAIL })
      }
    },

    onSuccess: async (answer) => {
      if ("twoFactorRedirect" in answer && answer.twoFactorRedirect === true) {
        await router.navigate({ to: ROUTES.AUTH.TWO_FACTOR })

        return
      }

      toast.success(t("success"))
      await finishSignIn()
    },
  })
}
