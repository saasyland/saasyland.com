import type { ComponentProps, JSX } from "react"

import { InlineCode } from "~/src/presentation/components/custom/mdx/inline-code"

export const MdxCode = ({ children, ...props }: ComponentProps<"code">): JSX.Element => {
  if (typeof children === "string") {
    return <InlineCode {...props}>{children}</InlineCode>
  }

  return <code {...props}>{children}</code>
}
