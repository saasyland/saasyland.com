import type { ComponentProps, JSX } from "react"

import { type VariantProps, cva } from "class-variance-authority"
import { Text } from "react-email"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

const emailTextVariants = cva("", {
  defaultVariants: {
    variant: "paragraph",
  },
  variants: {
    variant: {
      footer: "mt-6 text-sm text-neutral-500",
      lead: "m-0 mb-6 text-base text-neutral-600",
      note: "mt-6 mb-0 text-base text-neutral-600",
      paragraph: "m-0 mb-4 text-base text-neutral-600",
    },
  },
})

interface EmailTextProps extends ComponentProps<typeof Text>, VariantProps<typeof emailTextVariants> {}

export const EmailText = ({ className, variant, ...props }: EmailTextProps): JSX.Element => (
  <Text className={cn(emailTextVariants({ variant }), className)} {...props} />
)
