import type { JSX } from "react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

const TOC_WIDTHS = ["w-20", "w-24", "w-28"]

export const DocsTocPending = (): JSX.Element => (
  <>
    <div className="flex items-center gap-2">
      <Skeleton className="size-4" />
      <Skeleton className="h-lh w-22 scale-y-70" />
    </div>
    <div className="mt-3 flex flex-col">
      {TOC_WIDTHS.map((width) => (
        <div className="border-l border-border py-1.5 pl-4 text-body-sm" key={width}>
          <Skeleton className={cn("h-lh scale-y-70", width)} />
        </div>
      ))}
    </div>
  </>
)
