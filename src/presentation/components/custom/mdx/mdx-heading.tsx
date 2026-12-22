import type { ComponentProps, JSX } from "react"

import { Heading } from "react-aria-components"

import { cn } from "~/src/lib/cn"

import { MdxHeadingLink } from "~/src/presentation/components/custom/mdx/mdx-heading-link"

interface MdxHeadingProps extends ComponentProps<"h1">, Required<Pick<ComponentProps<typeof Heading>, "level">> {}

export const MdxHeading = ({ children, className, id = "", ...props }: MdxHeadingProps): JSX.Element => {
  if (id.length > 0) {
    const anchor = `#${id}`
    const titleId = `${id}-title`

    return (
      <Heading {...props} aria-labelledby={titleId} className={cn("flex scroll-m-28 flex-row items-center gap-1", className)} id={id}>
        <a data-card="" href={anchor} id={titleId}>
          {children}
        </a>
        <MdxHeadingLink href={anchor} />
      </Heading>
    )
  }

  return (
    <Heading className={cn(className)} {...props}>
      {children}
    </Heading>
  )
}
