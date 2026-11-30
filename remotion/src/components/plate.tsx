import { I18N } from "../../../src/integrations/use-intl/i18n.config"

import type { ReactNode } from "react"

import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion"
import type { IntlError } from "use-intl"
import { IntlProvider } from "use-intl/react"

import { SANS } from "../fonts"
import type { VideoProps } from "../props"
import { SEAM, THEME } from "../theme"

const failRender = (error: IntlError): never => {
  throw error
}

interface PlateProps extends Pick<VideoProps, "locale" | "messages"> {
  readonly children: ReactNode
  readonly ground?: string
  readonly seam?: boolean
}

export function Plate({ children, ground = THEME.card, locale, messages, seam = true }: PlateProps) {
  const frame = useCurrentFrame()
  const { durationInFrames } = useVideoConfig()
  const fade = interpolate(frame, [0, SEAM, durationInFrames - SEAM, durationInFrames], [0, 1, 1, 0], {
    easing: Easing.bezier(0.16, 1, 0.3, 1),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  })

  return (
    <IntlProvider locale={locale} messages={messages} onError={failRender} timeZone={I18N.DEFAULT_TIMEZONE}>
      <AbsoluteFill lang={locale} name="Plate" style={{ backgroundColor: ground, color: THEME.foreground, fontFamily: SANS }}>
        <AbsoluteFill
          name="Seam"
          style={{
            opacity: seam ? fade : 1,
          }}
        >
          {children}
        </AbsoluteFill>
      </AbsoluteFill>
    </IntlProvider>
  )
}
