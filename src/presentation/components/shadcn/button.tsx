import type { ComponentProps, RefAttributes } from "react"

import { useHydrated } from "@tanstack/react-router"
import { Button as ButtonPrimitive, type ButtonProps as ButtonPrimitiveProps } from "react-aria-components"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { type ButtonVariantProps, buttonVariants } from "~/src/presentation/components/shadcn/_lib/button-variants"

interface ButtonProps
  extends
    Omit<ButtonPrimitiveProps, "className">,
    Pick<ComponentProps<"button">, "className">,
    RefAttributes<HTMLButtonElement>,
    ButtonVariantProps {}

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

export { buttonVariants, type ButtonVariantProps } from "~/src/presentation/components/shadcn/_lib/button-variants"
export { Button }
export type { ButtonProps }
