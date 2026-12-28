import type { Remotion } from "../remotion.types"
import { I18N } from "../../../src/integrations/use-intl/i18n.constants"

import type { ComponentProps } from "react"

import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion"
import { IntlProvider } from "use-intl/react"

import { cn } from "../lib/cn"
import { CLAMP, EASE, SEAM } from "../timing"

interface PlateProps extends ComponentProps<typeof AbsoluteFill>, Pick<Remotion["videoProps"], "locale" | "messages"> {
  readonly hasSeam?: boolean
}

export function Plate({ children, className, hasSeam = true, locale, messages, ...props }: Readonly<PlateProps>) {
  const frame = useCurrentFrame()
  const { durationInFrames } = useVideoConfig()
  const fade = interpolate(frame, [0, SEAM, durationInFrames - SEAM, durationInFrames], [0, 1, 1, 0], { easing: EASE.OUT, ...CLAMP })

  return (
    <IntlProvider
      locale={locale}
      messages={messages}
      onError={(error) => {
        throw error
      }}
      timeZone={I18N.DEFAULT_TIMEZONE}
    >
      <AbsoluteFill
        className={cn("bg-background font-sans leading-[normal] text-foreground", className)}
        lang={locale}
        name="Plate"
        {...props}
      >
        <AbsoluteFill name="Seam" style={{ opacity: hasSeam ? fade : 1 }}>
          {children}
        </AbsoluteFill>
      </AbsoluteFill>
    </IntlProvider>
  )
}
