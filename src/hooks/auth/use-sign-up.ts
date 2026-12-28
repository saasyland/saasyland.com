import { useMutation } from "@tanstack/react-query"
import { useRouter } from "@tanstack/react-router"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { signUpWithPasswordMutation } from "~/src/modules/account/use-cases/sign-up-with-password"

import { ROUTES } from "~/src/routes"

export const useSignUp = () => {
  const t = useTranslations("pages.auth.sign-up.form")
  const router = useRouter()

  return useMutation({
    ...signUpWithPasswordMutation,

    onSuccess: async (_signedUp, { email }) => {
      await router.navigate({ search: { email }, to: ROUTES.AUTH.VERIFY_EMAIL })
      toast.success(t("successCheckEmail"))
    },
  })
}
