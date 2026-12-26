import { type ComponentProps, type JSX, type ReactNode, useCallback, useState } from "react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { TABLE_OF_CONTENTS_TOP_DEPTH } from "~/src/modules/_core/constants/navigation"

import { trackReading } from "~/src/lib/blog/reading-tracker"

const CURRENT_ENTRY = { "aria-current": "location" } as const

interface TableOfContentsItem {
  readonly depth: number
  readonly title: ReactNode
  readonly url: string
}

interface TableOfContentsProps extends Omit<ComponentProps<"div">, "children" | "ref"> {
  readonly items: readonly TableOfContentsItem[]
}

export const TableOfContents = ({ className, items, ...props }: TableOfContentsProps): JSX.Element => {
  const [current, setCurrent] = useState("")

  const track = useCallback((list: HTMLDivElement) => trackReading({ items, list, onSection: setCurrent }), [items])

  return (
    <div {...props} className={cn("custom-scrollbar relative overflow-y-auto overscroll-contain pr-3", className)} ref={track}>
      <span
        aria-hidden
        className="pointer-events-none absolute top-0 left-0 h-px w-px origin-top translate-y-(--thumb-top) scale-y-(--thumb-height,0) bg-ring"
      />
      <ul>
        {items.map((item) => (
          <li key={item.url}>
            <a
              {...(item.url === current && CURRENT_ENTRY)}
              className={cn(
                "block border-l border-border py-1.5 text-body-sm text-pretty text-muted-foreground transition-colors duration-200 ease-exp hover:border-ring hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring aria-[current=location]:text-ring",
                { "pl-4": item.depth <= TABLE_OF_CONTENTS_TOP_DEPTH, "pl-7": item.depth > TABLE_OF_CONTENTS_TOP_DEPTH },
              )}
              href={item.url}
            >
              {item.title}
            </a>
          </li>
        ))}
      </ul>
    </div>
  )
}
