import type { ComponentProps, JSX } from "react"

import { locateParts } from "~/src/lib/text/rich-text"

const SEGMENT_BOUNDARY = /(?=\s)|(?<=\s)|(?<=\/)/u

const HYPHEN = "-"

interface InlineCodeProps extends Omit<ComponentProps<"code">, "children"> {
  readonly children: string
}

export const InlineCode = ({ children, ...props }: InlineCodeProps): JSX.Element => (
  <code {...props}>
    {locateParts({ parts: children.split(SEGMENT_BOUNDARY), source: children }).map(({ offset, text }) => {
      if (text.includes(HYPHEN)) {
        return (
          <span className="inline-block" key={offset}>
            {text}
          </span>
        )
      }

      return text
    })}
  </code>
)
