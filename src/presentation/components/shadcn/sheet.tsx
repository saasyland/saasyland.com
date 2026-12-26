import type { ComponentProps } from "react"

import { XIcon } from "lucide-react"
import {
  Heading,
  ModalOverlay as ModalOverlayPrimitive,
  type ModalOverlayProps as ModalOverlayPrimitiveProps,
  Modal as ModalPrimitive,
  Dialog as SheetPrimitive,
  DialogTrigger as SheetTriggerPrimitive,
  type DialogTriggerProps as SheetTriggerPrimitiveProps,
} from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { Button } from "~/src/presentation/components/shadcn/button"

type SheetSide = "bottom" | "left" | "right" | "top"

interface SheetProps
  extends
    Omit<ModalOverlayPrimitiveProps, "children" | "className">,
    Pick<ComponentProps<"div">, "children" | "className">,
    Pick<ComponentProps<typeof ModalPrimitive>, "isDismissable"> {
  showCloseButton?: boolean
  side?: SheetSide
}

const SheetTrigger = ({ ...props }: Readonly<SheetTriggerPrimitiveProps>) => <SheetTriggerPrimitive data-slot="sheet-trigger" {...props} />

const SheetClose = ({ className, size = "default", variant = "outline", ...props }: ComponentProps<typeof Button>) => (
  <Button className={cn(className)} data-slot="sheet-close" size={size} slot="close" variant={variant} {...props} />
)

const SheetOverlay = ({
  children,
  className,
  ...props
}: Omit<ModalOverlayPrimitiveProps, "children" | "className"> & Pick<ComponentProps<"div">, "children" | "className">) => (
  <ModalOverlayPrimitive
    className={cn(
      "fixed inset-0 z-50 bg-black/10 transition-opacity duration-150 data-entering:opacity-0 data-exiting:pointer-events-none data-exiting:opacity-0 supports-backdrop-filter:backdrop-blur-xs",
      className,
    )}
    data-slot="sheet-overlay"
    isDismissable
    {...props}
  >
    {children}
  </ModalOverlayPrimitive>
)

const Sheet = ({ children, className, isDismissable = true, showCloseButton = true, side = "right", ...props }: SheetProps) => {
  const t = useTranslations("components.shadcn.sheet")

  return (
    <SheetOverlay isDismissable={isDismissable} {...props}>
      <ModalPrimitive
        className={cn(
          "fixed z-50 flex flex-col gap-4 bg-popover bg-clip-padding text-sm text-popover-foreground shadow-lg transition duration-200 ease-in-out data-entering:opacity-0 data-exiting:pointer-events-none data-exiting:opacity-0 data-[side=bottom]:inset-x-0 data-[side=bottom]:bottom-0 data-[side=bottom]:h-auto data-[side=bottom]:border-t data-[side=bottom]:data-entering:translate-y-10 data-[side=bottom]:data-exiting:translate-y-10 data-[side=left]:inset-y-0 data-[side=left]:left-0 data-[side=left]:h-full data-[side=left]:w-3/4 data-[side=left]:border-r data-[side=left]:data-entering:-translate-x-10 data-[side=left]:data-exiting:-translate-x-10 data-[side=right]:inset-y-0 data-[side=right]:right-0 data-[side=right]:h-full data-[side=right]:w-3/4 data-[side=right]:border-l data-[side=right]:data-entering:translate-x-10 data-[side=right]:data-exiting:translate-x-10 data-[side=top]:inset-x-0 data-[side=top]:top-0 data-[side=top]:h-auto data-[side=top]:border-b data-[side=top]:data-entering:-translate-y-10 data-[side=top]:data-exiting:-translate-y-10 data-[side=left]:sm:max-w-sm data-[side=right]:sm:max-w-sm",
          className,
        )}
        data-side={side}
        data-slot="sheet-content"
      >
        <SheetPrimitive
          className="[display:inherit] h-full max-h-[inherit] [flex-direction:inherit] gap-[inherit] outline-none"
          data-slot="sheet"
        >
          {children}
          {showCloseButton && (
            <SheetClose className="absolute top-3 right-3" size="icon-sm" variant="ghost">
              <XIcon />
              <span className="sr-only">{t("close")}</span>
            </SheetClose>
          )}
        </SheetPrimitive>
      </ModalPrimitive>
    </SheetOverlay>
  )
}

const SheetContent = Sheet

const SheetHeader = ({ className, ...props }: ComponentProps<"div">) => (
  <div className={cn("flex flex-col gap-0.5 p-4", className)} data-slot="sheet-header" {...props} />
)

const SheetFooter = ({ className, ...props }: ComponentProps<"div">) => (
  <div className={cn("mt-auto flex flex-col gap-2 p-4", className)} data-slot="sheet-footer" {...props} />
)

const SheetTitle = ({ className, ...props }: Readonly<Omit<ComponentProps<typeof Heading>, "slot">>) => (
  <Heading
    className={cn("cn-font-heading text-base font-medium text-foreground", className)}
    data-slot="sheet-title"
    slot="title"
    {...props}
  />
)

const SheetDescription = ({ className, ...props }: Readonly<Omit<ComponentProps<"div">, "slot">>) => (
  <div className={cn("text-sm text-muted-foreground", className)} data-slot="sheet-description" {...props} />
)

export type { DialogProps as SheetPrimitiveProps, DialogTriggerProps as SheetTriggerPrimitiveProps } from "react-aria-components"

export { Sheet, SheetClose, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetOverlay, SheetTitle, SheetTrigger }
