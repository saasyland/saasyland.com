import type { JSX } from "react"

import { Ban, ShieldCheck } from "lucide-react"
import { useTranslations } from "use-intl/react"

import type { User } from "~/src/modules/user/user.types"

import { DropdownMenuItem } from "~/src/presentation/components/shadcn/dropdown-menu"

interface UserBanItemProps {
  readonly onBan: () => void
  readonly onUnban: () => void
  readonly user: User["select"]
}

export const UserBanItem = ({ onBan, onUnban, user }: UserBanItemProps): JSX.Element => {
  const t = useTranslations("pages.admin.users.actions.row")

  if (user.banned) {
    return (
      <DropdownMenuItem onAction={onUnban} textValue={t("unban")}>
        <ShieldCheck aria-hidden />
        {t("unban")}
      </DropdownMenuItem>
    )
  }

  return (
    <DropdownMenuItem onAction={onBan} textValue={t("ban")} variant="destructive">
      <Ban aria-hidden />
      {t("ban")}
    </DropdownMenuItem>
  )
}
