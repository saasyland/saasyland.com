import type { ComponentProps, JSX } from "react"

import { Star } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { AnchorButton } from "~/src/presentation/components/shadcn/button/anchor-button"

import { StarCount } from "~/src/presentation/components/custom/landing-page/star-count"

import { APP_GITHUB_STARGAZERS_URL } from "~/src/presentation/branding"

export const RepositoryStarsButton = ({
  className,
  ...props
}: Omit<ComponentProps<typeof AnchorButton>, "children" | "href">): JSX.Element => {
  const t = useTranslations("components.custom.repository-stars")

  return (
    <AnchorButton
      className={cn("tabular-nums", className)}
      href={APP_GITHUB_STARGAZERS_URL}
      rel="noopener noreferrer"
      target="_blank"
      {...props}
    >
      <Star aria-hidden className="size-3.5 shrink-0" strokeWidth={2} />
      <span className="sr-only">{t("starsLabel")}</span> <StarCount />
    </AnchorButton>
  )
}
