import { useQueryClient } from "@tanstack/react-query"
import { useLocation, useRouter } from "@tanstack/react-router"

import { removeUserData } from "~/src/integrations/better-auth/auth.session"
import { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"

import { ROUTES } from "~/src/routes"

export const useAuthRedirect = ({ returnsToPage = false }: { readonly returnsToPage?: boolean } = {}) => {
  const queryClient = useQueryClient()
  const router = useRouter()

  const redirect = useLocation({
    select: (location) => (returnsToPage ? location.href : authZodSchemas.authSearch.parse(location.search).redirect),
  })

  const hrefWithRedirect = (page: typeof ROUTES.AUTH.CALLBACK | typeof ROUTES.AUTH.RESET_PASSWORD | typeof ROUTES.AUTH.SIGN_IN): string =>
    router.buildLocation({ search: { redirect }, to: page }).publicHref

  const finishSignIn = async (): Promise<void> => {
    removeUserData(queryClient)
    router.clearCache()
    await router.navigate({ replace: true, search: { redirect }, to: ROUTES.AUTH.CALLBACK })
  }

  return { finishSignIn, hrefWithRedirect, redirect }
}
