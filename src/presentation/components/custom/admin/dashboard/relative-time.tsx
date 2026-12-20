import type { ComponentProps, JSX } from "react"

import { useHydrated } from "@tanstack/react-router"
import { useFormatter } from "use-intl/react"

interface RelativeTimeProps extends Omit<ComponentProps<"time">, "children" | "dateTime"> {
  readonly date: Date
  readonly now: number
}

export const RelativeTime = ({ date, now, ...props }: RelativeTimeProps): JSX.Element => {
  const format = useFormatter()
  const hydrated = useHydrated()

  return (
    <time {...props} dateTime={date.toISOString()}>
      {hydrated ? format.relativeTime(date, now) : format.dateTime(date, "date")}
    </time>
  )
}
