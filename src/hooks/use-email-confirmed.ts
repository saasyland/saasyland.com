import { useEffect, useEffectEvent } from "react"

import { hashKey, useQueryClient } from "@tanstack/react-query"

import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { awaitsConfirmation } from "~/src/hooks/use-email-verification"

const SESSION_HASH = hashKey(getCurrentSessionQuery.queryKey)

export const useEmailConfirmed = ({
  awaitsSignIn = false,
  onConfirmed,
}: {
  readonly awaitsSignIn?: boolean
  readonly onConfirmed: () => void
}): void => {
  const queryClient = useQueryClient()
  const confirm = useEffectEvent(onConfirmed)

  useEffect(() => {
    const readSession = () => queryClient.getQueryData(getCurrentSessionQuery.queryKey)
    let awaited = awaitsConfirmation({ awaitsSignIn, session: readSession() })

    return queryClient.getQueryCache().subscribe((event) => {
      if (event.type !== "updated" || event.action.type !== "success" || event.query.queryHash !== SESSION_HASH) {
        return
      }

      const session = readSession()
      if (awaited && session?.user.emailVerified === true) {
        confirm()
      }

      awaited = awaitsConfirmation({ awaitsSignIn, session })
    })
  }, [awaitsSignIn, queryClient])
}
