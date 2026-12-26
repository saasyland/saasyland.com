import type { ComponentProps, JSX } from "react"

import { useTranslations } from "use-intl/react"

import { ButtonGroup } from "~/src/presentation/components/shadcn/button-group"
import { LinkButton } from "~/src/presentation/components/shadcn/button/link-button"

import { Github } from "~/src/presentation/components/custom/icons/github"
import { RepositoryStarsButton } from "~/src/presentation/components/custom/landing-page/repository-stars-button"

import { ROUTES } from "~/src/routes"

const OPEN_SOURCE_BUTTON = "h-8 px-3 text-muted-foreground"

export const OpenSourceLink = (props: Omit<ComponentProps<typeof ButtonGroup>, "children">): JSX.Element => {
  const t = useTranslations("components.custom.repository-stars")

  return (
    <ButtonGroup {...props}>
      <LinkButton className={OPEN_SOURCE_BUTTON} size="sm" to={ROUTES.OPEN_SOURCE} variant="outline">
        <Github className="size-3.5 shrink-0" />
        {t("openSource")}
      </LinkButton>
      <RepositoryStarsButton className={OPEN_SOURCE_BUTTON} size="sm" variant="outline" />
    </ButtonGroup>
  )
}
