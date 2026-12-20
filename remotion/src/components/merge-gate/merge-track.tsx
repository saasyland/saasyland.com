import { AbsoluteFill, Interactive, useCurrentFrame } from "remotion"
import { useTranslations } from "use-intl/react"

import { gateAt } from "../../lib/merge-gate"
import { MergeRail } from "./merge-rail"

export function MergeTrack() {
  const t = useTranslations("landing-videos.merge-gate")
  const { isRejecting } = gateAt(useCurrentFrame())

  return (
    <>
      <AbsoluteFill name="Rail">
        <MergeRail />
      </AbsoluteFill>

      <AbsoluteFill className="p-13" name="Labels">
        <Interactive.Div name="Heading">
          <div className="font-mono text-band-label text-muted-foreground uppercase">{t("label")}</div>
          <div className="mt-3 text-band-readout-sm">{t(isRejecting ? "blocked" : "open")}</div>
        </Interactive.Div>
      </AbsoluteFill>

      <AbsoluteFill className="justify-end p-13" name="Track labels">
        <div className="flex justify-between font-mono text-band-note">
          <span className="text-muted-foreground">{t("suites")}</span>
          <span className="text-ring">main</span>
        </div>
      </AbsoluteFill>
    </>
  )
}
