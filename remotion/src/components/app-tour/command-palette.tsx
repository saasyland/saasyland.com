import { Globe, Search } from "lucide-react"
import type { JSX } from "react"
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion"
import { useTranslations } from "use-intl/react"

import { PALETTE, SCENE, SCENE_PAGE, typedText } from "../../lib/app-tour"
import { SIDEBAR_PAGES } from "../../lib/app-tour-navigation"
import { cn } from "../../lib/cn"
import { CLAMP, EASE } from "../../timing"
import { Kbd } from "./kbd"
import { PaletteGroup } from "./palette-group"
import { PaletteHint } from "./palette-hint"
import { PaletteItem } from "./palette-item"

const TARGET_PAGE = SCENE_PAGE[SCENE.USERS]

export function CommandPalette(): JSX.Element | undefined {
  const t = useTranslations()
  const frame = useCurrentFrame()
  const openness = interpolate(frame, [PALETTE.OPEN, PALETTE.OPENED, PALETTE.CLOSE, PALETTE.CLOSED], [0, 1, 1, 0], {
    easing: EASE.OUT,
    ...CLAMP,
  })

  if (openness === 0) {
    return
  }

  const target = Array.from(t(TARGET_PAGE)).slice(0, PALETTE.TYPED).join("").toLocaleLowerCase()
  const query = typedText({ frame, start: PALETTE.TYPING, text: target })
  const isTyped = query.length > 0
  const isMatch = (title: string) => title.toLocaleLowerCase().includes(query)
  const viewSite = t("navigation.auth.command.viewSite")

  return (
    <AbsoluteFill
      className="items-center"
      style={{
        backdropFilter: `blur(${(4 * openness).toFixed(2)}px)`,
        backgroundColor: `oklch(0 0 0 / ${(0.5 * openness).toFixed(3)})`,
      }}
    >
      <div
        className="mt-24 w-xl overflow-hidden rounded-card border bg-popover shadow-[0_24px_60px_oklch(0_0_0/0.45)]"
        style={{ opacity: openness, scale: (0.97 + 0.03 * openness).toFixed(4) }}
      >
        <div className="flex h-13 items-center gap-3 border-b px-4">
          <Search className="size-4 text-muted-foreground" />
          <span className={cn("text-body text-muted-foreground", { "text-foreground": isTyped })}>
            {isTyped ? query : t("components.custom.command-palette.admin.placeholder")}
          </span>
        </div>
        <div className="p-2">
          {isMatch(viewSite) && (
            <PaletteGroup heading={t("components.custom.command-palette.groups.actions")}>
              <PaletteItem icon={Globe} title={viewSite} />
            </PaletteGroup>
          )}
          <PaletteGroup heading={t("components.custom.command-palette.groups.pages")}>
            {SIDEBAR_PAGES.filter(({ label }) => isMatch(t(label))).map(({ group, icon, label }) => (
              <PaletteItem
                detail={t(`pages.admin.sidebar.groups.${group}`)}
                icon={icon}
                isSelected={query === target && label === TARGET_PAGE}
                key={label}
                title={t(label)}
              />
            ))}
          </PaletteGroup>
        </div>
        <div className="flex items-center gap-4 border-t px-4 py-2.5 text-spec text-muted-foreground">
          <PaletteHint>
            <Kbd>↑</Kbd>
            <Kbd>↓</Kbd>
            {t("navigation.auth.shortcuts.move")}
          </PaletteHint>
          <PaletteHint>
            <Kbd>↵</Kbd>
            {t("navigation.auth.shortcuts.open")}
          </PaletteHint>
          <PaletteHint>
            <Kbd>esc</Kbd>
            {t("navigation.auth.shortcuts.close")}
          </PaletteHint>
        </div>
      </div>
    </AbsoluteFill>
  )
}
