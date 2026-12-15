import type { JSX, ReactNode } from "react"

import { Heading } from "react-email"

export const EmailHeading = ({ children }: { readonly children: ReactNode }): JSX.Element => (
  <Heading className="m-0 mb-4 text-2xl font-bold">{children}</Heading>
)
