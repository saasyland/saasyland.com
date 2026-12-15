import type { JSX } from "react"

import { useHydrated } from "@tanstack/react-router"
import { useFormatter } from "use-intl/react"

interface RelativeTimeProps {
  readonly className: string
  readonly date: Date
  readonly now: number
}

export const RelativeTime = ({ className, date, now }: RelativeTimeProps): JSX.Element => {
  const format = useFormatter()
  const hydrated = useHydrated()

  return (
    <time className={className} dateTime={date.toISOString()}>
      {hydrated ? format.relativeTime(date, now) : format.dateTime(date, "date")}
    </time>
  )
}
