import { useEffect, useState } from "react"

import { useQueryErrorResetBoundary } from "@tanstack/react-query"
import { useRouter } from "@tanstack/react-router"

import { claimReload, isStaleBuildError, whenPageStays } from "~/src/lib/stale-build"

export const useRouteErrorRecovery = (error: unknown): boolean => {
  const router = useRouter()
  const queryErrorResetBoundary = useQueryErrorResetBoundary()
  const [isReloading, setIsReloading] = useState(() => isStaleBuildError(error))

  useEffect(() => {
    const showError = (): void => {
      setIsReloading(false)
      console.error(error)
      queryErrorResetBoundary.reset()
    }

    if (!isStaleBuildError(error)) {
      showError()

      return
    }

    return whenPageStays(() => {
      const destination = router.history.location.href
      if (claimReload(destination)) {
        void router.navigate({ href: destination, ignoreBlocker: true, reloadDocument: true, replace: true })

        return
      }

      showError()
    })
  }, [error, queryErrorResetBoundary, router])

  return isReloading
}
