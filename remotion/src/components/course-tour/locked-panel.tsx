import { Lock } from "lucide-react"
import { useCurrentFrame } from "remotion"
import { useTranslations } from "use-intl/react"

import { CUE, focusAt, pressAt, ringColor } from "../../lib/course-tour"
import { Button } from "./button"

const PRESSED = 0.03

interface LockedPanelProps {
  readonly offer: string
}

export function LockedPanel({ offer }: LockedPanelProps) {
  const t = useTranslations("pages.courses.lesson.locked.paid")
  const frame = useCurrentFrame()

  return (
    <div className="flex h-full flex-col items-center justify-center rounded-xl border border-hairline bg-radial-[circle_at_50%_40%] from-ring/16 to-card to-70% text-center">
      <div className="flex size-11.5 items-center justify-center rounded-full border border-ring/45 bg-ring/16">
        <Lock className="size-4.5 stroke-ring" />
      </div>
      <div className="mt-4.5 text-[22px] font-semibold tracking-[-0.02em]">{t("title", { offer })}</div>
      <div className="mt-2 max-w-95 text-[14px] leading-[1.55] text-muted-foreground">{t("body", { offer })}</div>
      <Button
        className="mt-5.5 outline-2 outline-offset-3"
        style={{
          outlineColor: ringColor(focusAt({ frame, from: CUE.BUTTON_FOCUS })),
          scale: 1 - pressAt({ frame, from: CUE.BUTTON_PRESS }) * PRESSED,
        }}
      >
        {t("cta", { offer })}
      </Button>
    </div>
  )
}
