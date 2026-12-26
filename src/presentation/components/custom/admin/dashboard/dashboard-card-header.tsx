import type { ComponentProps, JSX } from "react"

import { useTranslations } from "use-intl/react"

import { LinkButton } from "~/src/presentation/components/shadcn/button/link-button"
import { CardAction, CardDescription, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"

interface DashboardCardHeaderProps extends Omit<ComponentProps<typeof CardHeader>, "children" | "title"> {
  readonly description: string
  readonly title: string
  readonly to: string
}

export const DashboardCardHeader = ({ description, title, to, ...props }: DashboardCardHeaderProps): JSX.Element => {
  const t = useTranslations("pages.admin.dashboard.viewAll")

  return (
    <CardHeader {...props}>
      <CardTitle>
        <h2>{title}</h2>
      </CardTitle>
      <CardDescription>{description}</CardDescription>
      <CardAction>
        <LinkButton aria-label={t("label", { section: title })} className="-my-1 h-7 px-2.5" size="sm" to={to} variant="ghost">
          {t("text")}
        </LinkButton>
      </CardAction>
    </CardHeader>
  )
}
