import { Interactive, useCurrentFrame } from "remotion"
import { useTranslations } from "use-intl/react"

import { cn } from "../../lib/cn"
import { ALIGNMENTS, alignmentAt, isEditing, paddingAt } from "../../lib/page-designer"
import { Panel } from "./panel"
import { PanelLabel } from "./panel-label"

const PADDINGS = ["paddingTop", "paddingBottom"] as const

export function Properties() {
  const t = useTranslations("landing-videos.page-designer.properties")
  const frame = useCurrentFrame()
  const alignment = alignmentAt(frame)

  return (
    <Panel className="w-82.5 shrink-0 rounded-r-[14px] border-l-0">
      <div className="border-b border-hairline px-5 py-4 text-[17px] font-semibold">{t("title")}</div>

      <div className="border-b border-hairline px-5 py-4.5">
        <PanelLabel>{t("alignment")}</PanelLabel>
        <div className="mt-3 flex gap-2">
          {ALIGNMENTS.map((option) => (
            <span
              className={cn("rounded-lg border border-hairline px-3.5 py-2 text-[15px] text-muted-foreground", {
                "border-ring bg-muted text-foreground": option === alignment,
              })}
              key={option}
            >
              {t(`alignments.${option}`)}
            </span>
          ))}
        </div>
      </div>

      <div className="border-b border-hairline px-5 py-4.5">
        <PanelLabel>{t("spacing")}</PanelLabel>
        <div className="mt-3 flex gap-2.5">
          {PADDINGS.map((padding) => (
            <div className="min-w-0 grow basis-0" key={padding}>
              <div className="text-[13px] text-muted-foreground">{t(padding)}</div>
              <div
                className={cn(
                  "mt-1.75 flex items-center justify-between rounded-lg border border-hairline px-3 py-2.25 font-mono text-[16px] tabular-nums",
                  { "border-ring": isEditing(frame) },
                )}
              >
                {paddingAt(frame)}
                <span className="text-[13px] text-muted-foreground">px</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <Interactive.Div
        className="m-5 flex items-center justify-center rounded-[9px] bg-foreground py-3 text-[16px] font-semibold text-background"
        name="Publish"
      >
        {t("publish")}
      </Interactive.Div>
    </Panel>
  )
}
