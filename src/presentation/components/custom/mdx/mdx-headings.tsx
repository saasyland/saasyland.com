import type { ComponentProps, JSX } from "react"

import { MdxHeading } from "~/src/presentation/components/custom/mdx/mdx-heading"

export const MDX_HEADINGS = {
  h1: (props: ComponentProps<"h1">): JSX.Element => <MdxHeading level={1} {...props} />,
  h2: (props: ComponentProps<"h2">): JSX.Element => <MdxHeading level={2} {...props} />,
  h3: (props: ComponentProps<"h3">): JSX.Element => <MdxHeading level={3} {...props} />,
  h4: (props: ComponentProps<"h4">): JSX.Element => <MdxHeading level={4} {...props} />,
  h5: (props: ComponentProps<"h5">): JSX.Element => <MdxHeading level={5} {...props} />,
  h6: (props: ComponentProps<"h6">): JSX.Element => <MdxHeading level={6} {...props} />,
}
