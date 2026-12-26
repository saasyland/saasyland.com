import type { ComponentProps, JSX } from "react"

import { Heading } from "react-email"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

export const EmailHeading = ({ className, ...props }: ComponentProps<typeof Heading>): JSX.Element => (
  <Heading className={cn("m-0 mb-4 text-2xl font-bold", className)} {...props} />
)
