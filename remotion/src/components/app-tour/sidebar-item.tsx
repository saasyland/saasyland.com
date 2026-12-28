import type { AppNavigation } from "../../../../src/modules/_core/types/app-navigation"
import { useCurrentFrame } from "remotion"
import { useTranslations } from "use-intl/react"

import { SCENE_PAGE, SIDEBAR_CLICKS, isPressing, sceneAt } from "../../lib/app-tour"
import { cn } from "../../lib/cn"

export function SidebarItem({ icon: Icon, label }: Pick<AppNavigation["entry"], "icon" | "label">) {
  const t = useTranslations()
  const frame = useCurrentFrame()
  const isActive = label === SCENE_PAGE[sceneAt(frame)]
  const isPressed = SIDEBAR_CLICKS.some(({ click, page }) => page === label && isPressing({ click, frame }))

  return (
    <div
      className={cn("relative flex h-8 items-center gap-2.5 rounded-md px-2 text-body-sm text-foreground/80", {
        "bg-sidebar-accent": isActive || isPressed,
        "font-medium text-foreground": isActive,
      })}
    >
      {isActive && <span className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-ring" />}
      <Icon className={cn("size-4 text-muted-foreground", { "text-ring": isActive })} strokeWidth={1.5} />
      <span>{t(label)}</span>
    </div>
  )
}
