import { PanelLeft, Search } from "lucide-react"
import { useCurrentFrame } from "remotion"
import { useTranslations } from "use-intl/react"

import { PALETTE, SCENE, SCENE_PAGE, isPressing, sceneAt } from "../../lib/app-tour"
import { cn } from "../../lib/cn"
import { Kbd } from "./kbd"

const CRUMBS = {
  [SCENE.DASHBOARD]: [SCENE_PAGE[SCENE.DASHBOARD]],
  [SCENE.ORDERS]: [SCENE_PAGE[SCENE.ORDERS]],
  [SCENE.USERS]: [SCENE_PAGE[SCENE.USERS], "navigation.auth.userTabs.allUsers"],
} as const

export function TopBar() {
  const t = useTranslations()
  const frame = useCurrentFrame()
  const crumbs = CRUMBS[sceneAt(frame)]
  const isPressed = isPressing({ click: PALETTE.OPEN, frame })

  return (
    <div className="flex h-14 shrink-0 items-center justify-between border-b px-5">
      <div className="flex items-center gap-2 text-body-sm text-muted-foreground">
        <PanelLeft className="size-4" />
        <span className="mx-1 h-4 w-px bg-border" />
        <span>{t("pages.admin.components.breadcrumbs.home")}</span>
        {crumbs.map((crumb, index) => (
          <span className="flex items-center gap-2" key={crumb}>
            <span className="opacity-50">/</span>
            <span className={cn({ "font-medium text-foreground": index === crumbs.length - 1 })}>{t(crumb)}</span>
          </span>
        ))}
      </div>
      <div
        className={cn("flex h-8 w-64 items-center gap-2 rounded-md border bg-background pr-1.5 pl-2.5 text-body-sm text-muted-foreground", {
          "border-foreground/15 bg-muted text-foreground": isPressed,
        })}
      >
        <Search className="size-3.5" />
        <span className="grow">{t("components.custom.command-palette.admin.title")}</span>
        <span className="flex gap-1">
          <Kbd>⌘</Kbd>
          <Kbd>K</Kbd>
        </span>
      </div>
    </div>
  )
}
