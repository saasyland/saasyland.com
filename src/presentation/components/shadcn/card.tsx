import type { ComponentProps } from "react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

const Card = ({ className, size = "default", ...props }: ComponentProps<"div"> & { size?: "default" | "sm" }) => (
  <div
    data-slot="card"
    data-size={size}
    className={cn(
      "group/card flex flex-col gap-(--card-spacing) overflow-hidden rounded-lg bg-card py-(--card-spacing) text-sm text-card-foreground ring-1 ring-foreground/10 [--card-spacing:--spacing(4)] has-data-[slot=card-footer]:pb-0 has-[>img:first-child]:pt-0 data-[size=sm]:[--card-spacing:--spacing(3)] data-[size=sm]:has-data-[slot=card-footer]:pb-0 *:[img:first-child]:rounded-t-lg *:[img:last-child]:rounded-b-lg",
      className,
    )}
    {...props}
  />
)

const CardHeader = ({ className, ...props }: ComponentProps<"div">) => (
  <div
    data-slot="card-header"
    className={cn(
      "group/card-header @container/card-header grid auto-rows-min items-start gap-1 rounded-t-lg px-(--card-spacing) has-data-[slot=card-action]:grid-cols-[1fr_auto] has-data-[slot=card-description]:grid-rows-[auto_auto] [.border-b]:pb-(--card-spacing)",
      className,
    )}
    {...props}
  />
)

const CardTitle = ({ className, ...props }: ComponentProps<"div">) => (
  <div
    data-slot="card-title"
    className={cn("cn-font-heading text-base leading-snug font-medium group-data-[size=sm]/card:text-sm", className)}
    {...props}
  />
)

const CardDescription = ({ className, ...props }: ComponentProps<"div">) => (
  <div data-slot="card-description" className={cn("col-span-full text-sm text-muted-foreground", className)} {...props} />
)

const CardAction = ({ className, ...props }: ComponentProps<"div">) => (
  <div data-slot="card-action" className={cn("col-start-2 row-start-1 self-start justify-self-end", className)} {...props} />
)

const CardContent = ({ className, ...props }: ComponentProps<"div">) => (
  <div data-slot="card-content" className={cn("px-(--card-spacing)", className)} {...props} />
)

const CardFooter = ({ className, ...props }: ComponentProps<"div">) => (
  <div
    data-slot="card-footer"
    className={cn("flex items-center rounded-b-lg border-t bg-muted/50 p-(--card-spacing)", className)}
    {...props}
  />
)

export { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle }
