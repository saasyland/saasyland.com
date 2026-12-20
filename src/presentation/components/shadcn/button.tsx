import type { RefAttributes } from "react"

import { createLink, useHydrated } from "@tanstack/react-router"
import {
  Button as ButtonPrimitive,
  type ButtonProps as ButtonPrimitiveProps,
  Link as LinkPrimitive,
  type LinkProps as LinkPrimitiveProps,
} from "react-aria-components"

import { cn } from "~/src/lib/cn"

import { type ButtonVariantProps, buttonVariants } from "~/src/presentation/components/shadcn/_lib/button-variants"

interface ButtonProps extends Omit<ButtonPrimitiveProps, "className">, RefAttributes<HTMLButtonElement>, ButtonVariantProps {
  className?: string
}

const SUBMIT_PROPS = { preventFocusOnPress: true } as const

const Button = ({ className, isDisabled = false, size = "default", variant = "default", ...props }: ButtonProps) => {
  const hydrated = useHydrated()
  const isSubmit = props.type === "submit"
  const waitsForHydration = isSubmit && !hydrated

  return (
    <ButtonPrimitive
      className={cn(buttonVariants({ className, size, variant, waitsForHydration }))}
      data-size={size}
      data-slot="button"
      data-variant={variant}
      isDisabled={isDisabled || waitsForHydration}
      {...(isSubmit ? SUBMIT_PROPS : {})}
      {...props}
    />
  )
}

interface AnchorButtonProps extends Omit<LinkPrimitiveProps, "className">, ButtonVariantProps {
  className?: string
}

const AnchorButton = ({ className, size = "default", variant = "default", ...props }: AnchorButtonProps) => (
  <LinkPrimitive
    className={cn(buttonVariants({ className, size, variant }))}
    data-size={size}
    data-slot="button"
    data-variant={variant}
    {...props}
  />
)

export { buttonVariants, type ButtonVariantProps } from "~/src/presentation/components/shadcn/_lib/button-variants"
const LinkButton = createLink(AnchorButton)

export { AnchorButton, Button, LinkButton }
export type { AnchorButtonProps, ButtonProps }
