import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { isRole } from "~/src/integrations/better-auth/auth.access"

import type { User } from "~/src/modules/user/user.types"

export const UserRoleCell = ({ role }: { readonly role: User["select"]["role"] }): JSX.Element => {
  const t = useTranslations("pages.admin.users.filters.role.options")

  return <span className="text-sm text-muted-foreground">{isRole(role) ? t(role) : role}</span>
}
