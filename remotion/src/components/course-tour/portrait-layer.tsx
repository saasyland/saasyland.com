import { Img, Interactive, interpolate, staticFile, useCurrentFrame } from "remotion"

import { AUTHOR_PHOTO, CUE, FADE, portraitScaleAt } from "../../lib/course-tour"
import { CLAMP, EASE } from "../../timing"
import { Caption } from "./caption"

export function PortraitLayer() {
  const frame = useCurrentFrame()
  const opacity = interpolate(frame, [CUE.PORTRAIT_OUT, CUE.PORTRAIT_OUT + FADE, CUE.PORTRAIT_IN, CUE.PORTRAIT_IN + FADE], [1, 0, 0, 1], {
    easing: EASE.GLIDE,
    ...CLAMP,
  })

  return (
    <Interactive.Div className="absolute inset-0 overflow-hidden" name="Portrait" style={{ opacity }}>
      <Img
        className="absolute inset-0 size-full origin-[62%_34%] object-cover"
        src={staticFile(AUTHOR_PHOTO)}
        style={{ scale: String(portraitScaleAt(frame)) }}
      />
      <div className="absolute inset-0 bg-linear-to-r from-background/55 to-transparent to-42%" />
      <div className="absolute inset-0 bg-linear-to-t from-background to-transparent to-46%" />
      <Caption />
    </Interactive.Div>
  )
}
