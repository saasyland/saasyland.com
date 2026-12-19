import type { ComponentProps, JSX } from "react"

import { type VariantProps, cva } from "class-variance-authority"
import { Text } from "react-email"

import { cn } from "~/src/lib/cn"

const emailTextVariants = cva("text-base text-neutral-600", {
  defaultVariants: {
    variant: "paragraph",
  },
  variants: {
    variant: {
      footer: "mt-6 text-sm text-neutral-500",
      lead: "m-0 mb-6",
      note: "mt-6 mb-0",
      paragraph: "m-0 mb-4",
    },
  },
})

type EmailTextProps = ComponentProps<typeof Text> & VariantProps<typeof emailTextVariants>

export const EmailText = ({ className, variant, ...props }: EmailTextProps): JSX.Element => (
  <Text className={cn(emailTextVariants({ variant }), className)} {...props} />
)
