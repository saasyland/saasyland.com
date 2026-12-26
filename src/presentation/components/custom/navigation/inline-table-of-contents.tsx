import type { ComponentProps, JSX } from "react"

import type { TOCItemType } from "fumadocs-core/toc"
import { ChevronDown } from "lucide-react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { TABLE_OF_CONTENTS_TOP_DEPTH } from "~/src/modules/_core/constants/navigation"

interface InlineTableOfContentsProps extends ComponentProps<"details"> {
  readonly items: readonly TOCItemType[]
}

export const InlineTableOfContents = ({ children, className, items, ...props }: InlineTableOfContentsProps): JSX.Element => (
  <details {...props} className={cn("group not-prose rounded-lg border bg-card text-card-foreground", className)}>
    <summary className="flex cursor-pointer list-none items-center justify-between rounded-lg px-4 py-2.5 font-medium focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
      {children}
      <ChevronDown aria-hidden className="size-4 transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" />
    </summary>
    <div className="flex flex-col p-4 pt-0 text-body-sm text-muted-foreground">
      {items.map(({ depth, title, url }) => (
        <a
          className={cn("border-l py-1.5 hover:text-accent-foreground", {
            "pl-3": depth <= TABLE_OF_CONTENTS_TOP_DEPTH,
            "pl-6": depth > TABLE_OF_CONTENTS_TOP_DEPTH,
          })}
          href={url}
          key={url}
        >
          {title}
        </a>
      ))}
    </div>
  </details>
)
