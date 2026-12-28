import type { Remotion } from "../../remotion.types"
import { Ellipsis } from "lucide-react"
import type { ComponentProps } from "react"
import { useFormatter, useTranslations } from "use-intl/react"

import { ago } from "../../lib/app-tour-calendar"
import { USER_STATUS } from "../../lib/app-tour-users"
import { Avatar } from "./avatar"
import { Badge } from "./badge"
import { GridCells } from "./grid-cells"
import { TwoLines } from "./two-lines"

const BADGES = { [USER_STATUS.ACTIVE]: "accent", [USER_STATUS.PENDING]: "warning" } as const

interface UserRowProps extends ComponentProps<typeof GridCells> {
  readonly user: Remotion["user"]
}

export function UserRow({ user, ...props }: Readonly<UserRowProps>) {
  const t = useTranslations("pages.admin.users")
  const format = useFormatter()

  return (
    <GridCells {...props}>
      <span className="flex min-w-0 items-center gap-3">
        <Avatar name={user.name} />
        <TwoLines primary={user.name} secondary={user.email} />
      </span>
      <span className="text-body-sm">{t(`filters.role.options.${user.role}`)}</span>
      <span>
        <Badge variant={BADGES[user.status]}>{t(`filters.status.options.${user.status}`)}</Badge>
      </span>
      <span className="text-body-sm">{t(`table.booleans.${user.status === USER_STATUS.ACTIVE ? "yes" : "no"}`)}</span>
      <span className="text-body-sm whitespace-nowrap tabular-nums">
        {format.dateTime(ago({ days: user.days }), { dateStyle: "medium" })}
      </span>
      <Ellipsis className="size-4 text-muted-foreground" />
    </GridCells>
  )
}
