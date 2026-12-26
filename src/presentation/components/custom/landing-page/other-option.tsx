import type { ComponentProps, JSX, ReactNode } from "react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { HighlightContent } from "~/src/presentation/components/custom/highlight/highlight-content"
import { HighlightItem } from "~/src/presentation/components/custom/highlight/highlight-item"

interface OtherOptionProps extends Omit<ComponentProps<typeof HighlightItem>, "children"> {
  readonly action: ReactNode
  readonly body: ReactNode
  readonly figure: string
  readonly label: string
  readonly period: string
  readonly title: string
}

export const OtherOption = ({ action, body, className, figure, label, period, title, ...props }: OtherOptionProps): JSX.Element => (
  <HighlightItem className={cn("rounded-lg border border-dashed border-border", className)} {...props}>
    <HighlightContent className="flex h-full flex-col p-6 md:p-7">
      <p className="text-label text-muted-foreground uppercase">{label}</p>
      <h4 className="mt-3 text-title text-balance text-foreground">{title}</h4>
      <p className="mt-2 text-body-sm text-pretty text-muted-foreground">{body}</p>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-x-6 gap-y-4 pt-6">
        <p className="flex items-baseline gap-x-2">
          <span className="text-headline-support text-foreground tabular-nums">{figure}</span>{" "}
          <span className="text-spec text-muted-foreground">{period}</span>
        </p>
        {action}
      </div>
    </HighlightContent>
  </HighlightItem>
)
