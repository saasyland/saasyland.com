import type { ComponentProps, JSX } from "react"

const SEGMENT_BOUNDARY = /(?=\s)|(?<=\s)|(?<=\/)/u

const HYPHEN = "-"

type InlineCodeProps = Omit<ComponentProps<"code">, "children"> & { readonly children: string }

export const InlineCode = ({ children, ...props }: InlineCodeProps): JSX.Element => (
  <code {...props}>
    {children.split(SEGMENT_BOUNDARY).map((segment, index) => {
      if (segment.includes(HYPHEN)) {
        return (
          <span className="inline-block" key={index}>
            {segment}
          </span>
        )
      }

      return segment
    })}
  </code>
)
