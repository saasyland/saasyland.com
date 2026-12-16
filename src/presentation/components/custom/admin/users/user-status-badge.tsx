import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { USER_STATUS } from "~/src/modules/user/user.constants"
import type { UserStatus } from "~/src/modules/user/user.utils"

import { Badge, type BadgeVariant } from "~/src/presentation/components/shadcn/badge"

export const USER_STATUS_BADGES: Record<UserStatus, BadgeVariant> = {
  [USER_STATUS.ACTIVE]: "accent",
  [USER_STATUS.BANNED]: "destructive",
  [USER_STATUS.PENDING]: "warning",
}

export const UserStatusBadge = ({ status }: { readonly status: UserStatus }): JSX.Element => {
  const t = useTranslations("pages.admin.users.filters.status.options")

  return <Badge variant={USER_STATUS_BADGES[status]}>{t(status)}</Badge>
}
