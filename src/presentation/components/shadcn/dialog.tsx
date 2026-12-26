import type { ComponentProps } from "react"

import { XIcon } from "lucide-react"
import {
  Dialog as DialogPrimitive,
  DialogTrigger as DialogTriggerPrimitive,
  type DialogTriggerProps as DialogTriggerPrimitiveProps,
  Heading,
  ModalOverlay as ModalOverlayPrimitive,
  type ModalOverlayProps as ModalOverlayPrimitiveProps,
  Modal as ModalPrimitive,
} from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { Button } from "~/src/presentation/components/shadcn/button"

const DialogTrigger = ({ ...props }: Readonly<DialogTriggerPrimitiveProps>) => (
  <DialogTriggerPrimitive data-slot="dialog-trigger" {...props} />
)

const DialogClose = ({ className, size = "default", variant = "outline", ...props }: ComponentProps<typeof Button>) => (
  <Button className={cn(className)} data-slot="dialog-close" size={size} slot="close" variant={variant} {...props} />
)

const DialogOverlay = ({
  children,
  className,
  ...props
}: Omit<ModalOverlayPrimitiveProps, "children" | "className"> & Pick<ComponentProps<"div">, "children" | "className">) => (
  <ModalOverlayPrimitive
    className={cn(
      "fixed inset-0 isolate z-50 bg-black/10 animation-duration-100 data-entering:animate-in data-entering:fade-in-0 data-exiting:pointer-events-none data-exiting:animate-out data-exiting:fade-out-0 supports-backdrop-filter:backdrop-blur-xs",
      className,
    )}
    data-slot="dialog-overlay"
    {...props}
  >
    {children}
  </ModalOverlayPrimitive>
)

const Dialog = ({
  children,
  className,
  isDismissable = true,
  showCloseButton = true,
  ...props
}: Omit<ModalOverlayPrimitiveProps, "children" | "className"> &
  Pick<ComponentProps<"div">, "children" | "className"> &
  Pick<ComponentProps<typeof ModalPrimitive>, "isDismissable"> & {
    showCloseButton?: boolean
  }) => {
  const t = useTranslations("components.shadcn.dialog")

  return (
    <DialogOverlay isDismissable={isDismissable} {...props}>
      <ModalPrimitive
        className={cn(
          "fixed top-1/2 left-1/2 z-50 grid max-h-[calc(100dvh-2rem)] w-full max-w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 gap-4 overflow-y-auto overscroll-contain rounded-lg bg-popover p-4 text-sm text-popover-foreground ring-1 ring-foreground/10 animation-duration-100 outline-none data-entering:animate-in data-entering:fade-in-0 data-entering:zoom-in-95 data-exiting:pointer-events-none data-exiting:animate-out data-exiting:fade-out-0 data-exiting:zoom-out-95 sm:max-w-sm",
          className,
        )}
        data-slot="dialog-content"
      >
        <DialogPrimitive className="[display:inherit] gap-[inherit] outline-none" data-slot="dialog">
          {children}
          {showCloseButton && (
            <DialogClose className="absolute top-2 right-2" size="icon-sm" variant="ghost">
              <XIcon />
              <span className="sr-only">{t("close")}</span>
            </DialogClose>
          )}
        </DialogPrimitive>
      </ModalPrimitive>
    </DialogOverlay>
  )
}

const DialogHeader = ({ className, ...props }: ComponentProps<"div">) => (
  <div className={cn("flex flex-col gap-2", className)} data-slot="dialog-header" {...props} />
)

const DialogFooter = ({
  children,
  className,
  showCloseButton = false,
  ...props
}: ComponentProps<"div"> & {
  showCloseButton?: boolean
}) => {
  const t = useTranslations("components.shadcn.dialog")

  return (
    <div
      className={cn("-mx-4 -mb-4 flex flex-col-reverse gap-2 rounded-b-lg border-t bg-muted/50 p-4 sm:flex-row sm:justify-end", className)}
      data-slot="dialog-footer"
      {...props}
    >
      {children}
      {showCloseButton && <DialogClose variant="outline">{t("close")}</DialogClose>}
    </div>
  )
}

const DialogTitle = ({ className, ...props }: Readonly<Omit<ComponentProps<typeof Heading>, "slot">>) => (
  <Heading
    className={cn("cn-font-heading text-base leading-none font-medium", className)}
    data-slot="dialog-title"
    slot="title"
    {...props}
  />
)

const DialogDescription = ({ className, ...props }: Readonly<Omit<ComponentProps<"div">, "slot">>) => (
  <div
    className={cn("text-sm text-muted-foreground *:[a]:underline *:[a]:underline-offset-3 *:[a]:hover:text-foreground", className)}
    data-slot="dialog-description"
    {...props}
  />
)

export type { DialogProps as DialogPrimitiveProps, DialogTriggerProps as DialogTriggerPrimitiveProps } from "react-aria-components"

export { Dialog, DialogClose, DialogDescription, DialogFooter, DialogHeader, DialogOverlay, DialogTitle, DialogTrigger }
