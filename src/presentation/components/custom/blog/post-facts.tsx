import type { JSX, PropsWithChildren } from "react"

import { useTranslations } from "use-intl/react"

import type { Fumadocs } from "~/src/integrations/fumadocs/fumadocs.types"

interface PostFactsProps extends PropsWithChildren {
  readonly post: Pick<Fumadocs["blogPostSummary"], "readingTimeMinutes">
}

export const PostFacts = ({ children, post }: PostFactsProps): JSX.Element => {
  const t = useTranslations("pages.blog.post")

  return (
    <p className="text-spec text-muted-foreground tabular-nums">
      {children}
      <span aria-hidden className="mx-2 text-border">
        ·
      </span>
      <span className="whitespace-nowrap">{t("readingTime", { minutes: post.readingTimeMinutes })}</span>
    </p>
  )
}
