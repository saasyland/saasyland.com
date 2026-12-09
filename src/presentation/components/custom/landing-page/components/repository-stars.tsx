import type { JSX, ReactNode } from "react"

import { useQuery } from "@tanstack/react-query"
import { Star } from "lucide-react"
import { useFormatter, useTranslations } from "use-intl/react"

import { cn } from "~/src/lib/cn"
import { starCountQuery } from "~/src/lib/github"

import { AnchorButton, type ButtonVariantProps, LinkButton } from "~/src/presentation/components/shadcn/button"
import { ButtonGroup, ButtonGroupSeparator } from "~/src/presentation/components/shadcn/button-group"

import { Github } from "~/src/presentation/components/custom/icons"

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

export const RepositoryButtonGroup = ({ children, className, size, starsClassName, variant }: RepositoryButtonGroupProps): JSX.Element => {
  const t = useTranslations("components.custom.repository-stars")
  const format = useFormatter()

  const { data: stars } = useQuery(starCountQuery)

  return (
    <ButtonGroup className={cn(className)}>
      {children}
      {stars !== undefined && variant === "default" && <ButtonGroupSeparator className="bg-primary-foreground/20" />}
      {stars !== undefined && (
        <AnchorButton
          className={cn("tabular-nums", starsClassName)}
          href={APP_GITHUB_STARGAZERS_URL}
          rel="noopener noreferrer"
          size={size}
          target="_blank"
          variant={variant}
        >
          <Star aria-hidden className="size-3.5 shrink-0" strokeWidth={2} />
          <span aria-hidden>{format.number(stars)}</span>
          <span className="sr-only">{t("stars", { count: stars })}</span>
        </AnchorButton>
      )}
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
