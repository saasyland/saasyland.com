import type { ComponentProps, JSX } from "react"

interface PostTimeProps extends Omit<ComponentProps<"time">, "dateTime"> {
  readonly value: Date
}

export const PostTime = ({ value, ...props }: PostTimeProps): JSX.Element => <time dateTime={value.toISOString()} {...props} />
