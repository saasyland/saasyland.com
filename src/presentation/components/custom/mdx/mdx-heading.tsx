import { type ComponentProps, type JSX, createElement } from "react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { MdxHeadingLink } from "~/src/presentation/components/custom/mdx/mdx-heading-link"

type HeadingLevel = "h1" | "h2" | "h3" | "h4" | "h5" | "h6"

interface MdxHeadingProps extends ComponentProps<HeadingLevel> {
  readonly as: HeadingLevel
}

export const MdxHeading = ({ as, children, className, id, ...props }: MdxHeadingProps): JSX.Element => {
  if (id) {
    const anchor = `#${id}`
    const titleId = `${id}-title`

    return createElement(
      as,
      { ...props, "aria-labelledby": titleId, className: cn("flex scroll-m-28 flex-row items-center gap-1", className), id },
      <a data-card="" href={anchor} id={titleId}>
        {children}
      </a>,
      <MdxHeadingLink href={anchor} />,
    )
  }

  return createElement(as, { ...props, className }, children)
}
