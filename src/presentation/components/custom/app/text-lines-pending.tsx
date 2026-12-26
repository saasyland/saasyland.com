import type { ComponentProps, JSX } from "react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

export const TextLinesPending = ({ className, ...props }: Readonly<Omit<ComponentProps<"div">, "children">>): JSX.Element => (
  <div className={cn("flex w-full flex-col", className)} {...props}>
    <Skeleton className="h-lh w-full max-w-[60ch] scale-y-70" />
    <Skeleton className="h-lh w-2/3 scale-y-70 sm:hidden" />
  </div>
)
