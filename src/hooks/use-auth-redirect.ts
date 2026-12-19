import { useQueryClient } from "@tanstack/react-query"
import { useLocation, useRouter } from "@tanstack/react-router"

import { removeUserData } from "~/src/integrations/better-auth/auth.session"
import { authSearchSchema } from "~/src/integrations/better-auth/auth.zod"

import { ROUTES } from "~/src/routes"

type AuthPage = typeof ROUTES.AUTH.CALLBACK | typeof ROUTES.AUTH.RESET_PASSWORD | typeof ROUTES.AUTH.SIGN_IN

export const useAuthRedirect = ({ returnsToPage = false }: { readonly returnsToPage?: boolean } = {}) => {
  const queryClient = useQueryClient()
  const router = useRouter()

  const redirect = useLocation({
    select: (location) => (returnsToPage ? location.href : authSearchSchema.parse(location.search).redirect),
  })

  const hrefWithRedirect = (page: AuthPage): string => router.buildLocation({ search: { redirect }, to: page }).publicHref

  const finishSignIn = async (): Promise<void> => {
    removeUserData(queryClient)
    router.clearCache()
    await router.navigate({ replace: true, search: { redirect }, to: ROUTES.AUTH.CALLBACK })
  }

  return { finishSignIn, hrefWithRedirect, redirect }
}
