import { Children, type ComponentProps, type ReactElement, type ReactNode, isValidElement } from "react"

import type { DOMAttributes } from "@react-types/shared"
import {
  Focusable,
  OverlayArrow,
  Tooltip as TooltipPrimitive,
  type TooltipProps as TooltipPrimitiveProps,
  type TooltipTriggerComponentProps,
  TooltipTrigger as TooltipTriggerPrimitive,
} from "react-aria-components"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

const TOOLTIP_OFFSET = 4

const isFocusableTrigger = (node: ReactNode): node is ReactElement<DOMAttributes, string> => isValidElement(node)

const TooltipTrigger = ({ delay = 0, children, ...props }: Readonly<TooltipTriggerComponentProps>) => {
  const [trigger, tooltip] = Children.toArray(children)

  return (
    <TooltipTriggerPrimitive data-slot="tooltip-trigger" delay={delay} {...props}>
      {isFocusableTrigger(trigger) ? <Focusable>{trigger}</Focusable> : trigger}
      {tooltip}
    </TooltipTriggerPrimitive>
  )
}

const Tooltip = ({
  className,
  placement = "top",
  offset = TOOLTIP_OFFSET,
  crossOffset = 0,
  children,
  ...props
}: Omit<TooltipPrimitiveProps, "children" | "className"> & Pick<ComponentProps<"div">, "children" | "className">) => (
  <TooltipPrimitive
    data-slot="tooltip-content"
    placement={placement}
    offset={offset}
    crossOffset={crossOffset}
    className={cn(
      "z-popover inline-flex w-fit max-w-xs origin-(--trigger-anchor-point) items-center gap-1.5 rounded-md bg-foreground px-3 py-1.5 text-spec text-background has-data-[slot=kbd]:pr-1.5 data-entering:animate-in data-entering:fade-in-0 data-entering:zoom-in-95 data-exiting:pointer-events-none data-exiting:animate-out data-exiting:fade-out-0 data-exiting:zoom-out-95 data-[placement=bottom]:slide-in-from-top-2 data-[placement=left]:slide-in-from-right-2 data-[placement=right]:slide-in-from-left-2 data-[placement=top]:slide-in-from-bottom-2 **:data-[slot=kbd]:relative **:data-[slot=kbd]:isolate **:data-[slot=kbd]:z-50 **:data-[slot=kbd]:rounded-sm",
      className,
    )}
    {...props}
  >
    {children}
    <OverlayArrow className="z-50 size-2.5 rotate-45 transform-none! rounded-sm bg-foreground fill-foreground data-[placement=bottom]:-translate-x-1/2 data-[placement=bottom]:translate-y-[calc(50%+2px)] data-[placement=left]:translate-x-[calc(-50%-2px)] data-[placement=left]:-translate-y-1/2 data-[placement=right]:translate-x-[calc(50%+2px)] data-[placement=right]:-translate-y-1/2 data-[placement=top]:-translate-x-1/2 data-[placement=top]:translate-y-[calc(-50%-2px)]" />
  </TooltipPrimitive>
)

export { Tooltip, TooltipTrigger }
