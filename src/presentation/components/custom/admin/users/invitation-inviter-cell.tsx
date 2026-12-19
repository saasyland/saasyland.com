import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { Invitation } from "~/src/modules/invitation/invitation.types"

export const InvitationInviterCell = ({ invitedBy }: Readonly<Pick<Invitation["open"], "invitedBy">>): JSX.Element => {
  const t = useTranslations("pages.admin.users.invitations")

  return <span className="text-sm text-muted-foreground">{invitedBy ?? t("deletedInviter")}</span>
}
