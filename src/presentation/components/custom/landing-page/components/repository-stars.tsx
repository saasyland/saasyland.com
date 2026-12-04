import type { JSX } from "react"

import { useQuery } from "@tanstack/react-query"
import { Star } from "lucide-react"
import { useFormatter, useTranslations } from "use-intl/react"

import { cn } from "~/src/lib/cn"
import { starCountQuery } from "~/src/lib/github"

import { Github } from "~/src/presentation/components/custom/icons"

import { APP_GITHUB_URL } from "~/src/presentation/branding"

export const RepositoryStars = ({ className }: { readonly className?: string }): JSX.Element => {
  const t = useTranslations("components.custom.repository-stars")
  const format = useFormatter()

  const { data: stars } = useQuery(starCountQuery)

  return (
    <span className={cn("inline-flex items-center gap-1.5 tabular-nums empty:hidden", className)}>
      {stars !== undefined && (
        <>
          <Star aria-hidden className="size-3.5 shrink-0" strokeWidth={2} />
          <span aria-hidden>{format.number(stars)}</span>
          <span className="sr-only">{t("stars", { count: stars })}</span>
        </>
      )}
    </span>
  )
}

export const OpenSourceLink = ({ className }: { readonly className?: string }): JSX.Element => {
  const t = useTranslations("components.custom.repository-stars")

  return (
    <a
      className={cn(
        "flex h-8 w-fit items-center gap-2 rounded-full border border-border bg-background/40 pr-3 pl-2.5 text-spec text-muted-foreground transition-[color,border-color] duration-200 ease-exp hover:border-foreground/30 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-ring",
        className,
      )}
      href={APP_GITHUB_URL}
      rel="noopener noreferrer"
      target="_blank"
    >
      <Github className="size-3.5 shrink-0" />
      {t("openSource")} <RepositoryStars className="self-stretch border-l border-border pl-2" />
    </a>
  )
}
