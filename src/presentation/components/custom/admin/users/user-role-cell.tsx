import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { isRole } from "~/src/integrations/better-auth/auth.access"

export const UserRoleCell = ({ role }: { readonly role: string }): JSX.Element => {
  const t = useTranslations("pages.admin.users.filters.role.options")

  return <span className="text-sm text-muted-foreground">{isRole(role) ? t(role) : role}</span>
}
