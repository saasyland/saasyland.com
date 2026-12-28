import { useEffect, useEffectEvent } from "react"

import { hashKey, useQueryClient } from "@tanstack/react-query"

import { awaitsConfirmation } from "~/src/modules/session/session.utils"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"
import type { Verification } from "~/src/modules/verification/verification.types"

const SESSION_HASH = hashKey(getCurrentSessionQuery.queryKey)

export const useEmailConfirmed = ({ awaitsSignIn = false, isUnconfirmed = false, onConfirmed }: Verification["confirmation"]): void => {
  const queryClient = useQueryClient()
  const confirm = useEffectEvent(onConfirmed)

  useEffect(() => {
    const state = queryClient.getQueryState(getCurrentSessionQuery.queryKey)
    let awaited = isUnconfirmed || Boolean(state && awaitsConfirmation({ awaitsSignIn, state }))

    const followSession = (session: NonNullable<typeof state>): void => {
      if (awaited && session.data?.user.emailVerified === true) {
        confirm()
      }

      awaited = awaitsConfirmation({ awaitsSignIn, state: session })
    }

    if (state?.data) {
      followSession(state)
    }

    return queryClient.getQueryCache().subscribe((event) => {
      const session = queryClient.getQueryState(getCurrentSessionQuery.queryKey)

      if (session && event.type === "updated" && event.action.type === "success" && event.query.queryHash === SESSION_HASH) {
        followSession(session)
      }
    })
  }, [awaitsSignIn, isUnconfirmed, queryClient])
}
