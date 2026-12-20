import { APP_NAME } from "../../../../src/presentation/branding"

import { Img, Interactive, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion"

import { AUTHOR_PHOTO, CUE, FADE, fadeAt } from "../../lib/course-tour"
import { CLAMP, EASE } from "../../timing"
import { Mark } from "../mark"

const AUTHOR = "Piotr Borowiecki"
const ZOOM = 0.06

export function Portrait() {
  const frame = useCurrentFrame()
  const { durationInFrames } = useVideoConfig()
  const opacity = 1 - fadeAt({ frame, from: CUE.PORTRAIT_OUT }) + fadeAt({ frame, from: CUE.PORTRAIT_IN })
  const captionOpacity = 1 - fadeAt({ frame, from: CUE.CAPTION_OUT }) + fadeAt({ frame, from: CUE.CAPTION_IN, length: 2 * FADE })
  const zoomIn = interpolate(frame, [0, CUE.PORTRAIT_OUT + FADE], [0, ZOOM], CLAMP)
  const zoomOut = interpolate(frame, [CUE.PORTRAIT_IN, durationInFrames - 1], [0, ZOOM], { easing: EASE.OUT, ...CLAMP })

  return (
    <Interactive.Div className="absolute inset-0 overflow-hidden" name="Portrait" style={{ opacity }}>
      <Img
        className="absolute inset-0 size-full origin-[62%_34%] object-cover"
        src={staticFile(AUTHOR_PHOTO)}
        style={{ scale: 1 + zoomIn - zoomOut }}
      />
      <div className="absolute inset-0 bg-linear-to-r from-background/55 to-transparent to-42%" />
      <div className="absolute inset-0 bg-linear-to-t from-background to-transparent to-46%" />
      <Interactive.Div className="absolute bottom-21 left-24 font-semibold" name="Caption" style={{ opacity: captionOpacity }}>
        <div className="flex items-center gap-3.5">
          <Mark className="size-7.5" />
          <span className="text-[30px] tracking-[-0.02em]">{APP_NAME}</span>
        </div>
        <div className="mt-4.5 text-[64px] leading-[1.05] tracking-[-0.03em]">{AUTHOR}</div>
      </Interactive.Div>
    </Interactive.Div>
  )
}
