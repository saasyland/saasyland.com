import { useEffect, useEffectEvent } from "react"

import { QueryObserver, type QueryObserverResult, useQuery, useQueryClient } from "@tanstack/react-query"

import { awaitsConfirmation } from "~/src/modules/session/session.utils"
import { currentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"
import type { Verification } from "~/src/modules/verification/verification.types"

export const useEmailConfirmed = ({ awaitsSignIn = false, isUnconfirmed = false, onConfirmed }: Verification["confirmation"]): void => {
  const queryClient = useQueryClient()
  const session = useQuery({ ...currentSessionQuery, enabled: false })
  const isAwaited = isUnconfirmed || awaitsConfirmation({ awaitsSignIn, state: session })

  const confirm = useEffectEvent(() => {
    if (isAwaited) {
      onConfirmed()
    }
  })

  useEffect(() => {
    const confirmation = new QueryObserver(queryClient, {
      ...currentSessionQuery,
      enabled: false,
      notifyOnChangeProps: ["data"],
      select: (current) => current?.user.emailVerified,
    })

    const followConfirmation = ({ data }: Pick<QueryObserverResult<boolean | undefined>, "data">): void => {
      if (data) {
        confirm()
      }
    }

    followConfirmation(confirmation.getCurrentResult())

    return confirmation.subscribe(followConfirmation)
  }, [queryClient])
}
