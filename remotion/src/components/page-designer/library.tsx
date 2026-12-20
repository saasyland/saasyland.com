import { useTranslations } from "use-intl/react"

import { cn } from "../../lib/cn"
import { Panel } from "./panel"
import { PanelLabel } from "./panel-label"

const SELECTED = "hero"
const SECTIONS = [SELECTED, "features", "video", "testimonials", "pricing", "faq"] as const

export function Library() {
  const t = useTranslations("landing-videos.page-designer.library")

  return (
    <Panel className="w-75 shrink-0 rounded-l-[14px] border-r-0">
      <PanelLabel className="border-b border-hairline px-5 py-4 text-[13px]">{t("title")}</PanelLabel>
      {SECTIONS.map((section) => (
        <div
          className={cn("flex items-center gap-3 border-b border-hairline px-5 py-3.75 text-[16px] text-muted-foreground", {
            "bg-muted text-foreground": section === SELECTED,
          })}
          key={section}
        >
          <span className={cn("size-2.75 rounded-[3px] bg-muted-foreground opacity-50", { "bg-ring opacity-100": section === SELECTED })} />
          {t(`sections.${section}`)}
        </div>
      ))}
    </Panel>
  )
}
