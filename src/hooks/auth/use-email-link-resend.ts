import { useState } from "react"

import { type UseMutationOptions, useMutation } from "@tanstack/react-query"
import { toast } from "sonner"

import { TIME } from "~/src/modules/_core/constants/time"
import { RATE_LIMIT } from "~/src/modules/rate-limit/rate-limit.constants"
import type { User } from "~/src/modules/user/user.types"
import { VERIFICATION } from "~/src/modules/verification/verification.constants"
import type { Verification } from "~/src/modules/verification/verification.types"

import { useCountdown } from "~/src/hooks/browser/use-countdown"
import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

const addressOf = (email: User["select"]["email"]): string => email.trim().toLowerCase()

export const useEmailLinkResend = <Input extends Pick<User["select"], "email">>(
  link: Pick<UseMutationOptions<{ readonly sent: true }, Error, Input>, "mutationFn" | "mutationKey">,
) => {
  const errorMessage = useErrorMessage()
  const [outcome, setOutcome] = useState<Verification["resendOutcome"]>({ status: VERIFICATION.RESEND.STATUS.IDLE })
  const [requests, setRequests] = useState<
    readonly {
      readonly address: User["select"]["email"]
      readonly at: number
    }[]
  >([])

  const { remainingSeconds, start } = useCountdown()

  const resend = useMutation({
    ...link,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: (_answer, { email }) => {
      setRequests((earlier) => [...earlier, { address: addressOf(email), at: Date.now() }])
      setOutcome({ email, status: VERIFICATION.RESEND.STATUS.SENT })
      start(VERIFICATION.RESEND.COOLDOWN_SECONDS)
    },
  })

  const { isPending, mutate } = resend

  const send = (input: Input): void => {
    if (isPending || remainingSeconds > 0) {
      return
    }

    const now = Date.now()
    const lastHour = requests.filter(({ address, at }) => address === addressOf(input.email) && at > now - TIME.MILLISECONDS_PER_HOUR)

    if (lastHour.length >= RATE_LIMIT.LIMITS.RECIPIENT_EMAILS.max) {
      const retryAt = Math.min(...lastHour.map(({ at }) => at)) + TIME.MILLISECONDS_PER_HOUR
      setOutcome({ retryAt: new Date(retryAt), status: VERIFICATION.RESEND.STATUS.LIMITED })
      start(Math.ceil((retryAt - now) / TIME.MILLISECONDS_PER_SECOND))

      return
    }

    mutate(input)
  }

  return { cooldownSeconds: remainingSeconds, isPending, outcome, send }
}
