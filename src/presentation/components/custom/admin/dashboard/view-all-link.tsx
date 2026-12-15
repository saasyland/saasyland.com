import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { LinkButton } from "~/src/presentation/components/shadcn/button"

interface ViewAllLinkProps {
  readonly section: string
  readonly to: string
}

export const ViewAllLink = ({ section, to }: ViewAllLinkProps): JSX.Element => {
  const t = useTranslations("pages.admin.dashboard.viewAll")

  return (
    <LinkButton aria-label={t("label", { section })} className="-my-1 h-7 px-2.5" size="sm" to={to} variant="ghost">
      {t("text")}
    </LinkButton>
  )
}
