import type { ComponentProps, JSX } from "react"

import { cn } from "~/src/lib/cn"

import { MdxHeadingLink } from "~/src/presentation/components/custom/mdx/mdx-heading-link"

type HeadingLevel = "h1" | "h2" | "h3" | "h4" | "h5" | "h6"

interface MdxHeadingProps extends ComponentProps<HeadingLevel> {
  readonly as: HeadingLevel
}

export const MdxHeading = ({ as: Level, children, className, id = "", ...props }: MdxHeadingProps): JSX.Element => {
  if (id.length > 0) {
    const anchor = `#${id}`
    const titleId = `${id}-title`

    return (
      <Level {...props} aria-labelledby={titleId} className={cn("flex scroll-m-28 flex-row items-center gap-1", className)} id={id}>
        <a data-card="" href={anchor} id={titleId}>
          {children}
        </a>
        <MdxHeadingLink href={anchor} />
      </Level>
    )
  }

  return (
    <Level className={className} {...props}>
      {children}
    </Level>
  )
}
