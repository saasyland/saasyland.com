import { type ComponentProps, type JSX, useEffect, useState } from "react"

import { CopyCheck, Link } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { cn } from "~/src/lib/cn"

import { Button } from "~/src/presentation/components/shadcn/button"

const CONFIRMATION_MS = 1500
const TITLE_ID_SUFFIX = "-title"

type HeadingLevel = "h1" | "h2" | "h3" | "h4" | "h5" | "h6"

const HeadingLink = ({ id }: { readonly id: string }): JSX.Element => {
  const t = useTranslations("fumadocs")
  const [hasCopied, setHasCopied] = useState(false)

  useEffect(() => {
    if (!hasCopied) {
      return
    }
    const timeoutId = globalThis.setTimeout(() => {
      setHasCopied(false)
    }, CONFIRMATION_MS)
    return () => {
      globalThis.clearTimeout(timeoutId)
    }
  }, [hasCopied])

  return (
    <Button
      aria-label={t(hasCopied ? "copy.linkCopied" : "copy.link")}
      className="not-prose shrink-0 text-fd-muted-foreground opacity-0 transition-opacity group-hover/heading:opacity-100 data-focus-visible:opacity-100"
      onPress={() => {
        const url = new URL(globalThis.location.href)
        url.hash = id
        void navigator.clipboard.writeText(url.href).then(() => {
          setHasCopied(true)
        })
      }}
      size="icon-xs"
      variant="ghost"
    >
      {hasCopied && <CopyCheck aria-hidden />}
      {!hasCopied && <Link aria-hidden />}
    </Button>
  )
}

const MdxHeading = ({ as: Level, children, className, id, ...props }: ComponentProps<HeadingLevel> & { readonly as: HeadingLevel }) => {
  if (id === undefined) {
    return (
      <Level className={className} {...props}>
        {children}
      </Level>
    )
  }

  const titleId = `${id}${TITLE_ID_SUFFIX}`

  return (
    <Level
      {...props}
      aria-labelledby={titleId}
      className={cn("group/heading flex scroll-m-28 flex-row items-center gap-1", className)}
      id={id}
    >
      <a data-card="" href={`#${id}`} id={titleId}>
        {children}
      </a>
      <HeadingLink id={id} />
    </Level>
  )
}

export const MDX_HEADINGS = {
  h1: (props: ComponentProps<"h1">): JSX.Element => <MdxHeading as="h1" {...props} />,
  h2: (props: ComponentProps<"h2">): JSX.Element => <MdxHeading as="h2" {...props} />,
  h3: (props: ComponentProps<"h3">): JSX.Element => <MdxHeading as="h3" {...props} />,
  h4: (props: ComponentProps<"h4">): JSX.Element => <MdxHeading as="h4" {...props} />,
  h5: (props: ComponentProps<"h5">): JSX.Element => <MdxHeading as="h5" {...props} />,
  h6: (props: ComponentProps<"h6">): JSX.Element => <MdxHeading as="h6" {...props} />,
}
