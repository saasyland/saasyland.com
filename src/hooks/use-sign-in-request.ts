import { useState } from "react"

import { useMutation } from "@tanstack/react-query"
import { useRouter } from "@tanstack/react-router"
import { createClientOnlyFn } from "@tanstack/react-start"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { signIn } from "~/src/integrations/better-auth/auth.client"
import { AUTH_ERRORS, type AuthErrorMessageKey, authErrorKey } from "~/src/integrations/better-auth/auth.errors"

import { useAuthRedirect } from "~/src/hooks/use-auth-redirect"

import { ROUTES } from "~/src/routes"

const signInEmail = createClientOnlyFn((data: Parameters<typeof signIn.email>[0]) => signIn.email(data))

export const useSignInRequest = () => {
  const t = useTranslations("pages.auth.sign-in.form")
  const router = useRouter()
  const [failure, setFailure] = useState<AuthErrorMessageKey>()

  const { finishSignIn, redirect } = useAuthRedirect()

  const request = useMutation({
    mutationFn: signInEmail,

    onError: () => {
      setFailure(AUTH_ERRORS.UNKNOWN_ERROR)
    },

    onMutate: () => {
      setFailure(undefined)
    },

    onSuccess: async ({ data, error }, { email }) => {
      if (error) {
        const reason = authErrorKey(error)
        if (reason === AUTH_ERRORS.EMAIL_NOT_VERIFIED) {
          await router.navigate({ search: { email, redirect, unverified: true }, to: ROUTES.AUTH.VERIFY_EMAIL })

          return
        }

        setFailure(reason)

        return
      }

      if ("twoFactorRedirect" in data && data.twoFactorRedirect === true) {
        await router.navigate({ search: { redirect }, to: ROUTES.AUTH.TWO_FACTOR })

        return
      }

      toast.success(t("success"))
      await finishSignIn()
    },
  })

  return { failure, request }
}
