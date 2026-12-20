import type { ComponentProps, JSX, ReactNode } from "react"

interface PostTimeTagOptions extends Required<Pick<ComponentProps<"time">, "className">> {
  readonly value: Date
}

export const postTimeTag = ({ className, value }: PostTimeTagOptions) => {
  const time = (chunks: ReactNode): JSX.Element => (
    <time className={className} dateTime={value.toISOString()}>
      {chunks}
    </time>
  )

  return time
}
