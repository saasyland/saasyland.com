import type { ComponentProps, JSX } from "react"

import { useHydrated } from "@tanstack/react-router"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { useFormat } from "~/src/hooks/intl/use-format"

interface RelativeTimeProps extends Omit<ComponentProps<"time">, "children" | "dateTime"> {
  readonly date: Date
  readonly now: number
}

export const RelativeTime = ({ date, now, ...props }: RelativeTimeProps): JSX.Element => {
  const format = useFormat()
  const hydrated = useHydrated()

  return (
    <time {...props} dateTime={date.toISOString()}>
      {hydrated ? format.relativeTime(date, now) : format.date({ format: I18N.FORMATS.dateTime.date, value: date })}
    </time>
  )
}
