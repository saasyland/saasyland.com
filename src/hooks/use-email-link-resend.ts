import { useCallback, useState } from "react"

import { type UseMutationOptions, useMutation } from "@tanstack/react-query"
import { toast } from "sonner"

import { MILLISECONDS_PER_HOUR, MILLISECONDS_PER_SECOND } from "~/src/modules/_core/constants/time"
import { RECIPIENT_EMAILS_PER_HOUR } from "~/src/modules/rate-limit/rate-limit.constants"
import { RESEND_COOLDOWN_SECONDS } from "~/src/modules/verification/verification.constants"

import { useCountdown } from "~/src/hooks/use-countdown"
import { useErrorMessage } from "~/src/hooks/use-error-message"

type LinkMutation<Input> = Pick<UseMutationOptions<{ readonly sent: true }, Error, Input>, "mutationFn" | "mutationKey">

export type ResendOutcome = { readonly email: string; readonly sent: true } | { readonly retryAt: Date; readonly sent: false }

export interface EmailLinkResend<Input> {
  readonly cooldownSeconds: number
  readonly isPending: boolean
  readonly outcome: ResendOutcome | undefined
  readonly send: (input: Input) => void
}

const LATEST = -1

interface LinkRequest {
  readonly address: string
  readonly at: number
  readonly email: string
}

const addressOf = (email: string): string => email.trim().toLowerCase()

const resendOutcome = ({
  refusal,
  sent,
}: {
  readonly refusal: Date | undefined
  readonly sent: LinkRequest | undefined
}): ResendOutcome | undefined => {
  if (refusal !== undefined) {
    return { retryAt: refusal, sent: false }
  }

  if (sent === undefined) {
    return
  }

  return { email: sent.email, sent: true }
}

export const useEmailLinkResend = <Input extends { readonly email: string }>(link: LinkMutation<Input>): EmailLinkResend<Input> => {
  const errorMessage = useErrorMessage()
  const [refusal, setRefusal] = useState<Date>()
  const [requests, setRequests] = useState<readonly LinkRequest[]>([])

  const { remainingSeconds, start } = useCountdown()

  const resend = useMutation({
    ...link,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: (_answer, { email }) => {
      setRequests((earlier) => [...earlier, { address: addressOf(email), at: Date.now(), email }])
      setRefusal(undefined)
      start(RESEND_COOLDOWN_SECONDS)
    },
  })

  const { isPending, mutate } = resend

  const send = useCallback(
    (input: Input) => {
      if (isPending || remainingSeconds > 0) {
        return
      }

      const now = Date.now()
      const lastHour = requests.filter(({ address, at }) => address === addressOf(input.email) && at > now - MILLISECONDS_PER_HOUR)

      if (lastHour.length >= RECIPIENT_EMAILS_PER_HOUR) {
        const retryAt = Math.min(...lastHour.map(({ at }) => at)) + MILLISECONDS_PER_HOUR
        setRefusal(new Date(retryAt))
        start(Math.ceil((retryAt - now) / MILLISECONDS_PER_SECOND))

        return
      }

      mutate(input)
    },
    [isPending, mutate, remainingSeconds, requests, start],
  )

  return { cooldownSeconds: remainingSeconds, isPending, outcome: resendOutcome({ refusal, sent: requests.at(LATEST) }), send }
}
