import { useQueryClient } from "@tanstack/react-query"
import { useRouter } from "@tanstack/react-router"

import { removeUserData } from "~/src/integrations/better-auth/auth.session"

import { ROUTES } from "~/src/routes"

export const useFinishSignIn = () => {
  const queryClient = useQueryClient()
  const router = useRouter()

  return async (): Promise<void> => {
    removeUserData(queryClient)
    router.clearCache()
    await router.navigate({ replace: true, to: ROUTES.AUTH.CALLBACK })
  }
}
