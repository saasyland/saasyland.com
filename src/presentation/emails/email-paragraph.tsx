import type { JSX, ReactNode } from "react"

import { Text } from "react-email"

interface EmailTextProps {
  readonly children: ReactNode
}

export const EmailParagraph = ({ children }: Readonly<EmailTextProps>): JSX.Element => (
  <Text className="m-0 mb-4 text-base text-neutral-600">{children}</Text>
)

export const EmailLead = ({ children }: Readonly<EmailTextProps>): JSX.Element => (
  <Text className="m-0 mb-6 text-base text-neutral-600">{children}</Text>
)

export const EmailNote = ({ children }: Readonly<EmailTextProps>): JSX.Element => (
  <Text className="mt-6 mb-0 text-base text-neutral-600">{children}</Text>
)

export const EmailFooter = ({ children }: Readonly<EmailTextProps>): JSX.Element => (
  <Text className="mt-6 text-sm text-neutral-500">{children}</Text>
)
