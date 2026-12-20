import { useEffect, useEffectEvent } from "react"

import { hashKey, useQueryClient } from "@tanstack/react-query"

import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { awaitsConfirmation } from "~/src/lib/email-confirmation"

const SESSION_HASH = hashKey(getCurrentSessionQuery.queryKey)

export interface EmailConfirmedOptions {
  readonly awaitsSignIn?: boolean
  readonly isUnconfirmed?: boolean
  readonly onConfirmed: () => void
}

export const useEmailConfirmed = ({ awaitsSignIn = false, isUnconfirmed = false, onConfirmed }: EmailConfirmedOptions): void => {
  const queryClient = useQueryClient()
  const confirm = useEffectEvent(onConfirmed)

  useEffect(() => {
    const readSession = () => queryClient.getQueryData(getCurrentSessionQuery.queryKey)
    let awaited = isUnconfirmed || awaitsConfirmation({ awaitsSignIn, session: readSession() })

    const followSession = (): void => {
      const session = readSession()
      if (awaited && session?.user.emailVerified === true) {
        confirm()
      }

      awaited = awaitsConfirmation({ awaitsSignIn, session })
    }

    if (readSession()) {
      followSession()
    }

    return queryClient.getQueryCache().subscribe((event) => {
      if (event.type === "updated" && event.action.type === "success" && event.query.queryHash === SESSION_HASH) {
        followSession()
      }
    })
  }, [awaitsSignIn, isUnconfirmed, queryClient])
}
