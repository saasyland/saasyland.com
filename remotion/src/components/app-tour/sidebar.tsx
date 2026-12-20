import { APP_NAME } from "../../../../src/presentation/branding"

import { ChevronsUpDown } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { SIDEBAR_NAVIGATION } from "../../lib/app-tour-navigation"
import { Mark } from "../mark"
import { Avatar } from "./avatar"
import { SidebarItem } from "./sidebar-item"

const OPERATOR = { email: "alex@example.com", name: "Alex Morgan" } as const

export function Sidebar() {
  const t = useTranslations("pages.admin.sidebar.groups")

  return (
    <div className="flex w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar">
      <div className="flex h-14 items-center gap-2.5 border-b border-sidebar-border px-5">
        <Mark className="size-5.5" />
        <span className="text-body font-semibold tracking-[-0.02em]">{APP_NAME}</span>
      </div>

      <div className="flex flex-col gap-3 px-2 pt-3">
        {SIDEBAR_NAVIGATION.map((group) => (
          <div key={group.key}>
            <div className="flex h-7 items-center px-2 text-label text-muted-foreground uppercase">{t(group.key)}</div>
            <div className="flex flex-col gap-0.5">
              {group.items.map((item) => (
                <SidebarItem icon={item.icon} key={item.label} label={item.label} />
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-auto flex items-center gap-2.5 border-t border-sidebar-border px-4 py-3">
        <Avatar name={OPERATOR.name} />
        <span className="flex min-w-0 grow flex-col">
          <span className="text-body-sm leading-[1.3] font-medium">{OPERATOR.name}</span>
          <span className="text-spec leading-[1.3] text-muted-foreground">{OPERATOR.email}</span>
        </span>
        <ChevronsUpDown className="size-4 text-muted-foreground" />
      </div>
    </div>
  )
}
