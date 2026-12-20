import type { ReactNode } from "react"

export const docsTimeTags = (dateTime: string) => ({
  time: (chunks: ReactNode) => (
    <time className="tabular-nums" dateTime={dateTime}>
      {chunks}
    </time>
  ),
})
