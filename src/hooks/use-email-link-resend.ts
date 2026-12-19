import { useState } from "react"

import { type UseMutationOptions, useMutation } from "@tanstack/react-query"
import { toast } from "sonner"

import { MILLISECONDS_PER_HOUR, MILLISECONDS_PER_SECOND } from "~/src/modules/_core/constants/time"
import { RECIPIENT_EMAILS_PER_HOUR } from "~/src/modules/rate-limit/rate-limit.constants"
import { RESEND_COOLDOWN_SECONDS, RESEND_STATUS } from "~/src/modules/verification/verification.constants"

import { useCountdown } from "~/src/hooks/use-countdown"
import { useErrorMessage } from "~/src/hooks/use-error-message"

type LinkMutation<Input> = Pick<UseMutationOptions<{ readonly sent: true }, Error, Input>, "mutationFn" | "mutationKey">

export type ResendOutcome =
  | { readonly email: string; readonly status: typeof RESEND_STATUS.SENT }
  | { readonly retryAt: Date; readonly status: typeof RESEND_STATUS.LIMITED }
  | { readonly status: typeof RESEND_STATUS.IDLE }

export interface EmailLinkResend<Input> {
  readonly cooldownSeconds: number
  readonly isPending: boolean
  readonly outcome: ResendOutcome
  readonly send: (input: Input) => void
}

interface LinkRequest {
  readonly address: string
  readonly at: number
}

const addressOf = (email: string): string => email.trim().toLowerCase()

export const useEmailLinkResend = <Input extends { readonly email: string }>(link: LinkMutation<Input>): EmailLinkResend<Input> => {
  const errorMessage = useErrorMessage()
  const [outcome, setOutcome] = useState<ResendOutcome>({ status: RESEND_STATUS.IDLE })
  const [requests, setRequests] = useState<readonly LinkRequest[]>([])

  const { remainingSeconds, start } = useCountdown()

  const resend = useMutation({
    ...link,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: (_answer, { email }) => {
      setRequests((earlier) => [...earlier, { address: addressOf(email), at: Date.now() }])
      setOutcome({ email, status: RESEND_STATUS.SENT })
      start(RESEND_COOLDOWN_SECONDS)
    },
  })

  const { isPending, mutate } = resend

  const send = (input: Input): void => {
    if (isPending || remainingSeconds > 0) {
      return
    }

    const now = Date.now()
    const lastHour = requests.filter(({ address, at }) => address === addressOf(input.email) && at > now - MILLISECONDS_PER_HOUR)

    if (lastHour.length >= RECIPIENT_EMAILS_PER_HOUR) {
      const retryAt = Math.min(...lastHour.map(({ at }) => at)) + MILLISECONDS_PER_HOUR
      setOutcome({ retryAt: new Date(retryAt), status: RESEND_STATUS.LIMITED })
      start(Math.ceil((retryAt - now) / MILLISECONDS_PER_SECOND))

      return
    }

    mutate(input)
  }

  return { cooldownSeconds: remainingSeconds, isPending, outcome, send }
}
