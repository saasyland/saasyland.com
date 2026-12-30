import type { Remotion } from "../../remotion.types"
import { AbsoluteFill, Interactive, interpolate, useCurrentFrame } from "remotion"
import { useTranslations } from "use-intl/react"

import { cn } from "../../lib/cn"
import { auditsOf } from "../../lib/record-audit"
import { CLAMP, EASE, FPS } from "../../timing"

const HOLD = 2.6 * FPS
const ENTER = 0.3 * FPS
const SCAN_START = 0.55 * FPS
const SCAN_END = SCAN_START + 0.4 * FPS

export function Audits({ values }: Pick<Remotion["videoProps"], "values">) {
  const t = useTranslations("pages.landing.record")
  const frame = useCurrentFrame()
  const audits = auditsOf(values)
  const index = Math.min(audits.length - 1, Math.floor(frame / HOLD))
  const audit = audits[index]
  const elapsed = frame - index * HOLD
  const isResolved = elapsed >= SCAN_END
  const scanned = interpolate(elapsed, [SCAN_START, SCAN_END], [0, 1], { easing: EASE.SWEEP, ...CLAMP })

  if (audit) {
    return (
      <AbsoluteFill className="justify-between p-13">
        <div className="flex items-baseline justify-between font-mono text-band-label text-muted-foreground uppercase">
          <span>{t("columns.claim")}</span>
          <span>{t("columns.evidence")}</span>
        </div>

        <Interactive.Div name="Audit" style={{ opacity: interpolate(elapsed, [0, ENTER], [0, 1], { easing: EASE.OUT, ...CLAMP }) }}>
          <div className="flex items-center gap-5">
            <span
              className={cn("flex size-8 items-center justify-center rounded-md border-2 border-hairline-lit text-[22px] text-background", {
                "border-ring bg-ring": isResolved,
              })}
            >
              {isResolved && "✓"}
            </span>
            <span className="text-band-readout-sm">
              {t(`repository-facts.items.${audit.id}.claim`, {
                coverageThreshold: values.coverageThreshold,
                languages: values.languages,
              })}
            </span>
          </div>

          <div className="mt-6.5 overflow-hidden rounded-xl border border-hairline font-mono text-muted-foreground">
            <div className="border-b border-hairline px-5.5 py-3.5 text-[24px]">{audit.path}</div>
            <div className="relative px-5.5 py-5">
              <span className="absolute inset-3.5 origin-left bg-ring/16" style={{ scale: `${scanned} 1` }} />
              <span className={cn("relative text-[28px]", { "text-foreground": isResolved })}>{audit.line}</span>
            </div>
          </div>
        </Interactive.Div>

        <div className="flex gap-2">
          {audits.map(({ id }) => (
            <span className={cn("h-1 w-12 rounded-xs bg-muted", { "w-24 bg-ring": id === audit.id })} key={id} />
          ))}
        </div>
      </AbsoluteFill>
    )
  }
}
