import type { ComponentProps, JSX } from "react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"

import { buttonVariants } from "~/src/presentation/components/shadcn/button"

export const MobileMenuButton = ({ className, ...props }: Readonly<ComponentProps<"button">>): JSX.Element => (
  <button
    className={cn(buttonVariants({ size: "icon-lg", variant: "ghost" }), "size-11 touch-manipulation", className)}
    popoverTarget={ELEMENT_IDS.SITE_MENU}
    type="button"
    {...props}
  />
)
