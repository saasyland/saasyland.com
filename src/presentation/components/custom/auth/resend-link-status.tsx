import type { ComponentProps, JSX } from "react"

import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { RATE_LIMIT } from "~/src/modules/rate-limit/rate-limit.constants"
import { VERIFICATION } from "~/src/modules/verification/verification.constants"
import type { Verification } from "~/src/modules/verification/verification.types"

import { useFormat } from "~/src/hooks/intl/use-format"

import { resolveTimezone } from "~/src/lib/time/timezone"

interface ResendLinkStatusProps extends Omit<ComponentProps<"output">, "children"> {
  readonly accountKnown: boolean
  readonly outcome: Verification["resendOutcome"]
}

export const ResendLinkStatus = ({ accountKnown, className, outcome, ...props }: Readonly<ResendLinkStatusProps>): JSX.Element => {
  const t = useTranslations("components.custom.email-link-resend")
  const format = useFormat()

  const isLimited = outcome.status === VERIFICATION.RESEND.STATUS.LIMITED

  return (
    <output
      className={cn("block text-body-sm text-pretty", { "text-destructive": isLimited, "text-muted-foreground": !isLimited }, className)}
      {...props}
    >
      {outcome.status === VERIFICATION.RESEND.STATUS.SENT &&
        (accountKnown ? t("sent", { email: outcome.email }) : t("sentIfAccount", { email: outcome.email }))}
      {outcome.status === VERIFICATION.RESEND.STATUS.LIMITED &&
        t("limit", {
          count: RATE_LIMIT.LIMITS.RECIPIENT_EMAILS.max,
          time: format.date({ format: I18N.FORMATS.dateTime.clock, timeZone: resolveTimezone(), value: outcome.retryAt }),
        })}
    </output>
  )
}
