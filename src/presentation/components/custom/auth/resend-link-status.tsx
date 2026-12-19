import type { ComponentProps, JSX } from "react"

import { useFormatter, useTranslations } from "use-intl/react"

import { RECIPIENT_EMAILS_PER_HOUR } from "~/src/modules/rate-limit/rate-limit.constants"

import type { ResendOutcome } from "~/src/hooks/use-email-link-resend"

import { cn } from "~/src/lib/cn"

type ResendLinkStatusProps = Omit<ComponentProps<"output">, "children"> & {
  readonly accountKnown: boolean
  readonly outcome: ResendOutcome | undefined
}

export const ResendLinkStatus = ({ accountKnown, className, outcome, ...props }: Readonly<ResendLinkStatusProps>): JSX.Element => {
  const t = useTranslations("components.custom.email-link-resend")
  const format = useFormatter()

  return (
    <output
      className={cn(
        "block text-body-sm text-pretty",
        { "text-destructive": outcome?.sent === false, "text-muted-foreground": outcome?.sent !== false },
        className,
      )}
      {...props}
    >
      {outcome?.sent === true && t(accountKnown ? "sent" : "sentIfAccount", { email: outcome.email })}
      {outcome?.sent === false &&
        t("limit", { count: RECIPIENT_EMAILS_PER_HOUR, time: format.dateTime(outcome.retryAt, { hour: "numeric", minute: "2-digit" }) })}
    </output>
  )
}
