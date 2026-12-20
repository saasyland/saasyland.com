import type { JSX } from "react"

import { UsersRound } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "~/src/presentation/components/shadcn/empty"

export const NewestUsersEmpty = (): JSX.Element => {
  const t = useTranslations("pages.admin.dashboard.users.empty")

  return (
    <Empty className="border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <UsersRound />
        </EmptyMedia>
        <EmptyTitle>{t("title")}</EmptyTitle>
        <EmptyDescription>{t("description")}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  )
}
