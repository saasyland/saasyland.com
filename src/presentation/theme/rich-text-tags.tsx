import type { JSX, ReactNode } from "react"

export const ADDRESS_TAGS = {
  address: (chunks: ReactNode) => <strong className="font-medium wrap-break-word text-foreground">{chunks}</strong>,
}

export const timeTag = (dateTime: string): ((chunks: ReactNode) => JSX.Element) => {
  const time = (chunks: ReactNode): JSX.Element => (
    <time className="tabular-nums" dateTime={dateTime}>
      {chunks}
    </time>
  )

  return time
}
