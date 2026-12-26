import type { ComponentProps, JSX } from "react"

import { Button } from "react-email"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

export const EmailButton = ({ className, ...props }: ComponentProps<typeof Button>): JSX.Element => (
  <Button
    className={cn("box-border rounded-md bg-neutral-900 px-5 py-3 text-center text-base text-white no-underline", className)}
    {...props}
  />
)
