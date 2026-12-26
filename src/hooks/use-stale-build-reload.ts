import { useEffect, useState } from "react"

import { useQueryErrorResetBoundary } from "@tanstack/react-query"
import { useRouter } from "@tanstack/react-router"

import { LOG_EVENT } from "~/src/modules/_core/constants/log-events"

import { claimReload, isStaleBuildError, whenPageStays } from "~/src/lib/browser/stale-build"
import { logger } from "~/src/lib/errors/logger"

export const useStaleBuildReload = (error: unknown): boolean => {
  const router = useRouter()
  const queryErrorResetBoundary = useQueryErrorResetBoundary()
  const [errorAfterReload, setErrorAfterReload] = useState<unknown>()

  useEffect(() => {
    const report = (): void => {
      logger.error({ error, event: LOG_EVENT.PAGE.RENDER })
      queryErrorResetBoundary.reset()
    }

    if (isStaleBuildError(error)) {
      return whenPageStays(() => {
        const destination = router.history.location.href
        if (claimReload(destination)) {
          void router.navigate({ href: destination, ignoreBlocker: true, reloadDocument: true, replace: true })

          return
        }

        setErrorAfterReload(error)
        report()
      })
    }

    report()
  }, [error, queryErrorResetBoundary, router])

  return isStaleBuildError(error) && errorAfterReload !== error
}
