import { I18N } from "../../../../src/integrations/use-intl/i18n.constants"

import { AbsoluteFill, Interactive, interpolate, useCurrentFrame } from "remotion"
import { useTranslations } from "use-intl/react"

import { cn } from "../../lib/cn"
import { SAMPLED_LOCALES, formatSample, sampleAt } from "../../lib/locale-samples"
import { CLAMP, EASE, FPS } from "../../timing"

const ENTER = 0.32 * FPS

const ENTERING = { easing: EASE.OUT, ...CLAMP }

export function LocaleSamples() {
  const t = useTranslations("landing-videos.locale-format")
  const { elapsed, locale } = sampleAt(useCurrentFrame())
  const sample = formatSample(locale)

  return (
    <AbsoluteFill className="justify-between p-13" name="Rows">
      <div className="flex items-baseline justify-between font-mono text-muted-foreground">
        <div className="text-band-label uppercase">{t("label")}</div>
        <div className="text-band-note">{t("summary", { languages: I18N.SUPPORTED_LOCALES.length })}</div>
      </div>

      <Interactive.Div
        lang={locale}
        name="Sample"
        style={{
          opacity: interpolate(elapsed, [0, ENTER], [0, 1], ENTERING),
          translate: interpolate(elapsed, [0, ENTER], ["0px 14px", "0px 0px"], ENTERING),
        }}
      >
        <div className="flex items-center gap-5 text-band-readout-sm">
          <span className="size-3 rounded-xs bg-ring" />
          <span className="font-mono text-ring">{locale}</span>
          <span className="font-normal text-muted-foreground">{sample.language}</span>
        </div>

        <div className="mt-6.5 flex gap-16">
          <div>
            <div className="font-mono text-band-label text-muted-foreground uppercase">{t("number")}</div>
            <div className="mt-2.5 text-band-readout-sm tabular-nums">{sample.number}</div>
          </div>
          <div>
            <div className="font-mono text-band-label text-muted-foreground uppercase">{t("date")}</div>
            <div className="mt-2.5 text-band-readout-sm">{sample.date}</div>
          </div>
        </div>
      </Interactive.Div>

      <div className="flex gap-2">
        {SAMPLED_LOCALES.map((code) => (
          <span className={cn("h-1 w-11 rounded-xs bg-muted", { "w-22 bg-ring": code === locale })} key={code} />
        ))}
      </div>
    </AbsoluteFill>
  )
}
