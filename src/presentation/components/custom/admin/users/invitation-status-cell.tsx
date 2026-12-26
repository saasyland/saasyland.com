import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { INVITATION_STATUS } from "~/src/modules/invitation/invitation.constants"
import type { Invitation } from "~/src/modules/invitation/invitation.types"

import { Badge } from "~/src/presentation/components/shadcn/badge"

export const InvitationStatusCell = ({ status }: Readonly<Pick<Invitation["open"], "status">>): JSX.Element => {
  const t = useTranslations("pages.admin.users.invitations.status")

  const isExpired = status === INVITATION_STATUS.EXPIRED

  return <Badge variant={isExpired ? "warning" : "accent"}>{isExpired ? t("expired") : t("pending")}</Badge>
}
