import type { JSX, PropsWithChildren } from "react"

import { useTranslations } from "use-intl/react"

interface PostFactsProps extends PropsWithChildren {
  readonly readingTimeMinutes: number
}

export const PostFacts = ({ children, readingTimeMinutes }: PostFactsProps): JSX.Element => {
  const t = useTranslations("pages.blog.post")

  return (
    <p className="text-spec text-muted-foreground tabular-nums">
      {children}
      <span aria-hidden className="mx-2 text-border">
        ·
      </span>
      <span className="whitespace-nowrap">{t("readingTime", { minutes: readingTimeMinutes })}</span>
    </p>
  )
}
