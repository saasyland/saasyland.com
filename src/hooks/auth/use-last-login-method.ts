import { useHydrated } from "@tanstack/react-router"

import { authClient } from "~/src/integrations/better-auth/auth.browser"

export const useLastLoginMethod = (): ((method: string) => boolean) => {
  const hydrated = useHydrated()

  return (method) => hydrated && authClient.getLastUsedLoginMethod() === method
}
