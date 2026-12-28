import type { ComponentProps, JSX } from "react"

import { Text } from "react-email"

interface EmailDetailProps extends ComponentProps<typeof Text> {
  readonly label: string
}

export const EmailDetail = ({ children, label, ...props }: EmailDetailProps): JSX.Element => (
  <Text className="m-0 mb-3 text-base text-neutral-900" {...props}>
    <span className="block text-sm text-neutral-500">{label}</span>
    {children}
  </Text>
)
