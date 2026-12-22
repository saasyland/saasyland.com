import { type UseMutationResult, useMutation } from "@tanstack/react-query"
import { useRouter } from "@tanstack/react-router"
import { createClientOnlyFn } from "@tanstack/react-start"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"
import type * as zod from "zod"

import { signIn } from "~/src/integrations/better-auth/auth.client"
import { AUTH_ERRORS, type AuthErrorMessageKey, authErrorKey } from "~/src/integrations/better-auth/auth.errors"
import type { signInWithPasswordSchema } from "~/src/integrations/better-auth/auth.zod"

import { useAuthRedirect } from "~/src/hooks/use-auth-redirect"

import { ROUTES } from "~/src/routes"

type SignInInput = zod.infer<typeof signInWithPasswordSchema>

const signInEmail = createClientOnlyFn((data: SignInInput) => signIn.email(data))

const failureOf = ({
  data,
  isError,
}: Pick<UseMutationResult<Awaited<ReturnType<typeof signInEmail>>, Error, SignInInput>, "data" | "isError">):
  | AuthErrorMessageKey
  | undefined => {
  if (isError) {
    return AUTH_ERRORS.UNKNOWN_ERROR
  }

  if (!data?.error) {
    return
  }

  const reason = authErrorKey(data.error)
  if (reason === AUTH_ERRORS.EMAIL_NOT_VERIFIED) {
    return
  }

  return reason
}

export const useSignInRequest = () => {
  const t = useTranslations("pages.auth.sign-in.form")
  const router = useRouter()

  const { finishSignIn, redirect } = useAuthRedirect()

  const request = useMutation({
    mutationFn: signInEmail,

    onSuccess: async ({ data, error }, { email }) => {
      if (error) {
        if (authErrorKey(error) === AUTH_ERRORS.EMAIL_NOT_VERIFIED) {
          await router.navigate({ search: { email, redirect, unverified: true }, to: ROUTES.AUTH.VERIFY_EMAIL })
        }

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

  return { failure: failureOf(request), request }
}
