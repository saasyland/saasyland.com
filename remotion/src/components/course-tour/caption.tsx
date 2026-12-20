import { APP_NAME } from "../../../../src/presentation/branding"

import { Interactive, interpolate, useCurrentFrame } from "remotion"

import { CUE, FADE } from "../../lib/course-tour"
import { CLAMP, EASE } from "../../timing"
import { Mark } from "../mark"

const AUTHOR = "Piotr Borowiecki"

export function Caption() {
  const frame = useCurrentFrame()
  const opacity = interpolate(frame, [CUE.CAPTION_OUT, CUE.CAPTION_OUT + FADE, CUE.CAPTION_IN, CUE.CAPTION_IN + 2 * FADE], [1, 0, 0, 1], {
    easing: EASE.GLIDE,
    ...CLAMP,
  })

  return (
    <Interactive.Div className="absolute bottom-21 left-24 font-semibold" name="Caption" style={{ opacity }}>
      <div className="flex items-center gap-3.5">
        <Mark className="size-7.5" />
        <span className="text-[30px] tracking-[-0.02em]">{APP_NAME}</span>
      </div>
      <div className="mt-4.5 text-[64px] leading-[1.05] tracking-[-0.03em]">{AUTHOR}</div>
    </Interactive.Div>
  )
}
