import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useTranslations } from "use-intl/react"

import { currentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"
import { getUserInitials } from "~/src/modules/user/user.utils"

import { SignOutButton } from "~/src/presentation/components/custom/app/sign-out-button"

export const AppSidebarAccount = (): JSX.Element | undefined => {
  const t = useTranslations("pages.app.sidebar.account")

  const user = useSuspenseQuery(currentSessionQuery).data?.user

  if (user) {
    const initials = getUserInitials(user.name)

    return (
      <section aria-label={t("label")} className="flex min-w-0 items-center gap-2.5">
        <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-body-sm font-semibold">
          {initials}
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate text-body-sm font-medium">{user.name}</span>
          <span className="truncate text-spec text-muted-foreground">{user.email}</span>
        </div>
        <SignOutButton />
      </section>
    )
  }
}
