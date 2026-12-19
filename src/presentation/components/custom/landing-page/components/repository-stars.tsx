import type { JSX, ReactNode } from "react"

import { Star } from "lucide-react"
import { useFormatter, useTranslations } from "use-intl/react"

import { useStarCount } from "~/src/hooks/use-star-count"

import { STAR_COUNT_SLOT } from "~/src/data/repository-stars"

import { cn } from "~/src/lib/cn"

import { AnchorButton, type ButtonVariantProps, LinkButton } from "~/src/presentation/components/shadcn/button"
import { ButtonGroup, ButtonGroupSeparator } from "~/src/presentation/components/shadcn/button-group"

import { Github } from "~/src/presentation/components/custom/icons/github"

import { APP_GITHUB_STARGAZERS_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const OPEN_SOURCE_BUTTON = "h-8 px-3 text-muted-foreground"

interface RepositoryButtonGroupProps {
  readonly children: ReactNode
  readonly className?: string | undefined
  readonly size?: ButtonVariantProps["size"]
  readonly starsClassName?: string
  readonly variant: NonNullable<ButtonVariantProps["variant"]>
}

export const StarCount = (): JSX.Element => {
  const format = useFormatter()
  const stars = useStarCount()

  return (
    <span
      {...{ [STAR_COUNT_SLOT]: "" }}
      className="leading-none empty:inline-block empty:h-[1em] empty:w-[3ch] empty:animate-pulse empty:rounded-sm empty:bg-muted"
    >
      {stars === undefined ? "" : format.number(stars)}
    </span>
  )
}

export const RepositoryButtonGroup = ({ children, className, size, starsClassName, variant }: RepositoryButtonGroupProps): JSX.Element => {
  const t = useTranslations("components.custom.repository-stars")

  return (
    <ButtonGroup className={cn(className)}>
      {children}
      {variant === "default" && <ButtonGroupSeparator className="bg-primary-foreground/20" />}
      <AnchorButton
        className={cn("tabular-nums", starsClassName)}
        href={APP_GITHUB_STARGAZERS_URL}
        rel="noopener noreferrer"
        size={size}
        target="_blank"
        variant={variant}
      >
        <Star aria-hidden className="size-3.5 shrink-0" strokeWidth={2} />
        <span className="sr-only">{t("starsLabel")}</span> <StarCount />
      </AnchorButton>
    </ButtonGroup>
  )
}

export const OpenSourceLink = ({ className }: { readonly className?: string }): JSX.Element => {
  const t = useTranslations("components.custom.repository-stars")

  return (
    <RepositoryButtonGroup className={className} size="sm" starsClassName={OPEN_SOURCE_BUTTON} variant="outline">
      <LinkButton className={OPEN_SOURCE_BUTTON} size="sm" to={ROUTES.OPEN_SOURCE} variant="outline">
        <Github className="size-3.5 shrink-0" />
        {t("openSource")}
      </LinkButton>
    </RepositoryButtonGroup>
  )
}
