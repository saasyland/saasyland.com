import type { ComponentProps, JSX } from "react"

import { useFormatter, useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { RATE_LIMITS } from "~/src/modules/rate-limit/rate-limit.constants"
import { RESEND_STATUS } from "~/src/modules/verification/verification.constants"

import type { ResendOutcome } from "~/src/hooks/use-email-link-resend"

import { resolveTimezone } from "~/src/lib/time/timezone"

interface ResendLinkStatusProps extends Omit<ComponentProps<"output">, "children"> {
  readonly accountKnown: boolean
  readonly outcome: ResendOutcome
}

export const ResendLinkStatus = ({ accountKnown, className, outcome, ...props }: Readonly<ResendLinkStatusProps>): JSX.Element => {
  const t = useTranslations("components.custom.email-link-resend")
  const format = useFormatter()

  const isLimited = outcome.status === RESEND_STATUS.LIMITED

  return (
    <output
      className={cn("block text-body-sm text-pretty", { "text-destructive": isLimited, "text-muted-foreground": !isLimited }, className)}
      {...props}
    >
      {outcome.status === RESEND_STATUS.SENT &&
        (accountKnown ? t("sent", { email: outcome.email }) : t("sentIfAccount", { email: outcome.email }))}
      {outcome.status === RESEND_STATUS.LIMITED &&
        t("limit", {
          count: RATE_LIMITS.RECIPIENT_EMAILS.max,
          time: format.dateTime(outcome.retryAt, { hour: "numeric", minute: "2-digit", timeZone: resolveTimezone() }),
        })}
    </output>
  )
}
