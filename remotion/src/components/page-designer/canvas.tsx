import type { ReactNode } from "react"

import { useCurrentFrame } from "remotion"
import { useTranslations } from "use-intl/react"

import { cn } from "../../lib/cn"
import { alignmentAt, paddingAt } from "../../lib/page-designer"
import { Panel } from "./panel"

const TAGS = {
  accent: (chunks: ReactNode) => <span className="text-ring">{chunks}</span>,
  line: (chunks: ReactNode) => <span className="block">{chunks}</span>,
} as const

export function Canvas() {
  const t = useTranslations("landing-videos.page-designer.canvas")
  const frame = useCurrentFrame()
  const isCentered = alignmentAt(frame) === "center"

  return (
    <Panel className="min-w-0 grow p-6.5">
      <div
        className={cn("relative rounded-card border border-ring px-10", { "text-center": isCentered })}
        style={{ paddingBlock: paddingAt(frame) }}
      >
        <span className="absolute -top-px -left-px rounded-[5px] bg-foreground px-2.25 py-1 font-mono text-[12px] tracking-[0.08em] text-background uppercase">
          {t("selected")}
        </span>
        <div className="text-[46px] leading-[1.1] font-semibold tracking-[-0.035em]">{t.rich("title", TAGS)}</div>
        <div className="mt-4 text-[19px] text-muted-foreground">{t("lead")}</div>
        <div className={cn("mt-6.5 flex gap-3 text-[16px]", { "justify-center": isCentered })}>
          <span className="rounded-[9px] bg-foreground px-5 py-2.75 font-semibold text-background">{t("primary")}</span>
          <span className="rounded-[9px] border border-hairline px-5 py-2.75">{t("secondary")}</span>
        </div>
      </div>

      <div className="mt-4 rounded-card border border-hairline px-10 py-14 text-center opacity-55">
        <div className="text-[30px] font-semibold tracking-[-0.03em]">{t("next.title")}</div>
        <div className="mt-2.5 text-[17px] text-muted-foreground">{t("next.lead")}</div>
        <div className="mt-5.5 flex justify-center gap-3.5">
          <span className="h-17 w-50 rounded-lg bg-muted" />
          <span className="h-17 w-50 rounded-lg bg-muted" />
          <span className="h-17 w-50 rounded-lg bg-muted" />
        </div>
      </div>
    </Panel>
  )
}
