import { type UseMutationResult, useMutation } from "@tanstack/react-query"
import { useRouter } from "@tanstack/react-router"
import { createClientOnlyFn } from "@tanstack/react-start"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { signIn } from "~/src/integrations/better-auth/auth.client"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { authErrorKey } from "~/src/integrations/better-auth/auth.errors"
import type { Auth } from "~/src/integrations/better-auth/auth.types"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import type { Account } from "~/src/modules/account/account.types"

import { useFinishSignIn } from "~/src/hooks/auth/use-finish-sign-in"

import { ROUTES } from "~/src/routes"

const signInEmail = createClientOnlyFn((credentials: Account["signInWithPassword"]) => signIn.email(credentials))

const failureOf = ({
  data,
  isError,
}: Pick<UseMutationResult<Awaited<ReturnType<typeof signInEmail>>>, "data" | "isError">): Auth["errorKey"] | undefined => {
  if (isError) {
    return AUTH.ERROR_MESSAGES.INTERNAL_ERROR
  }

  if (!data?.error) {
    return
  }

  if (data.error.code === ERROR_CODES.EMAIL_NOT_VERIFIED.code) {
    return
  }

  return authErrorKey(data.error)
}

export const useSignInRequest = () => {
  const t = useTranslations("pages.auth.sign-in.form")
  const router = useRouter()

  const finishSignIn = useFinishSignIn()

  const request = useMutation({
    mutationFn: signInEmail,

    onSuccess: async ({ data, error }, { email }) => {
      if (error) {
        if (error.code === ERROR_CODES.EMAIL_NOT_VERIFIED.code) {
          await router.navigate({ search: { email, unverified: true }, to: ROUTES.AUTH.VERIFY_EMAIL })
        }

        return
      }

      if ("twoFactorRedirect" in data && data.twoFactorRedirect === true) {
        await router.navigate({ to: ROUTES.AUTH.TWO_FACTOR })

        return
      }

      toast.success(t("success"))
      await finishSignIn()
    },
  })

  return { failure: failureOf(request), request }
}
