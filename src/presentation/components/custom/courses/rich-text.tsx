import type { ComponentProps, JSX } from "react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { parseRichText } from "~/src/lib/text/rich-text"

interface RichTextProps extends Omit<ComponentProps<"div">, "children"> {
  readonly text: string
}

export const RichText = ({ className, text, ...props }: RichTextProps): JSX.Element => (
  <div className={cn("flex flex-col gap-3", className)} {...props}>
    {parseRichText(text).map(({ offset, segments }) => (
      <p className="whitespace-pre-line" key={offset}>
        {segments.map((segment) => {
          if (segment.code) {
            return (
              <code className="rounded-sm bg-muted px-1 py-0.5 font-mono text-code text-foreground" key={segment.offset}>
                {segment.text}
              </code>
            )
          }

          return <span key={segment.offset}>{segment.text}</span>
        })}
      </p>
    ))}
  </div>
)
