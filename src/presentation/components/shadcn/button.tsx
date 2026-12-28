import type { ComponentProps, RefAttributes } from "react"

import { useHydrated } from "@tanstack/react-router"
import {
  Button as ButtonPrimitive,
  type ButtonProps as ButtonPrimitiveProps,
  Link as LinkPrimitive,
  type LinkProps as LinkPrimitiveProps,
} from "react-aria-components"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { type ButtonVariantProps, buttonVariants } from "~/src/presentation/components/shadcn/_lib/button-variants"

interface ButtonProps
  extends
    Omit<ButtonPrimitiveProps, "className">,
    Pick<ComponentProps<"button">, "className">,
    RefAttributes<HTMLButtonElement>,
    ButtonVariantProps {}

interface AnchorButtonProps extends Omit<LinkPrimitiveProps, "className">, Pick<ComponentProps<"a">, "className">, ButtonVariantProps {}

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
export { AnchorButton, Button }
export type { ButtonProps }
