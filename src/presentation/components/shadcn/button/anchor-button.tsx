import type { ComponentProps } from "react"

import { Link as LinkPrimitive, type LinkProps as LinkPrimitiveProps } from "react-aria-components"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { type ButtonVariantProps, buttonVariants } from "~/src/presentation/components/shadcn/_lib/button-variants"

interface AnchorButtonProps extends Omit<LinkPrimitiveProps, "className">, Pick<ComponentProps<"a">, "className">, ButtonVariantProps {}

export const AnchorButton = ({ className, size = "default", variant = "default", ...props }: AnchorButtonProps) => (
  <LinkPrimitive
    className={cn(buttonVariants({ className, size, variant }))}
    data-size={size}
    data-slot="button"
    data-variant={variant}
    {...props}
  />
)
