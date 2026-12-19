import { useEffect, useState } from "react"

import { useQueryErrorResetBoundary } from "@tanstack/react-query"
import { useRouter } from "@tanstack/react-router"

import { claimReload, isStaleBuildError, whenPageStays } from "~/src/lib/stale-build"

export const useStaleBuildReload = (error: unknown): boolean => {
  const router = useRouter()
  const queryErrorResetBoundary = useQueryErrorResetBoundary()
  const [errorAfterReload, setErrorAfterReload] = useState<unknown>()

  useEffect(() => {
    const report = (): void => {
      console.error(error)
      queryErrorResetBoundary.reset()
    }

    if (!isStaleBuildError(error)) {
      report()

      return
    }

    return whenPageStays(() => {
      const destination = router.history.location.href
      if (claimReload(destination)) {
        void router.navigate({ href: destination, ignoreBlocker: true, reloadDocument: true, replace: true })

        return
      }

      setErrorAfterReload(error)
      report()
    })
  }, [error, queryErrorResetBoundary, router])

  return isStaleBuildError(error) && errorAfterReload !== error
}
