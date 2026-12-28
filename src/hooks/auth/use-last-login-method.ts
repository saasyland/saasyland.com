import { useHydrated } from "@tanstack/react-router"
import { createClientOnlyFn } from "@tanstack/react-start"

import { getLastUsedLoginMethod } from "~/src/integrations/better-auth/auth.client"

const readLastLoginMethod = createClientOnlyFn(() => getLastUsedLoginMethod())

export const useLastLoginMethod = (): ((method: string) => boolean) => {
  const hydrated = useHydrated()

  return (method) => hydrated && readLastLoginMethod() === method
}
