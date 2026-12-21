import { interpolate, useCurrentFrame } from "remotion"

import { CLICKS, isPressing, pointerAt } from "../../lib/app-tour"
import { cn } from "../../lib/cn"
import { CLAMP, FPS } from "../../timing"

const RIPPLE = Math.round(0.45 * FPS)

export function Cursor() {
  const frame = useCurrentFrame()
  const { x, y } = pointerAt(frame)
  const isPressed = CLICKS.some((click) => isPressing({ click, frame }))
  const ripple =
    CLICKS.map((click) => interpolate(frame, [click, click + RIPPLE], [0, 1], CLAMP)).find((progress) => progress > 0 && progress < 1) ?? 0

  return (
    <div className="pointer-events-none absolute" style={{ left: x, top: y }}>
      {ripple > 0 && (
        <span
          className="absolute -top-4.5 -left-4.5 size-9 rounded-full border-2 border-[oklch(1_0_0/0.55)]"
          style={{ opacity: 1 - ripple, scale: (0.4 + 0.8 * ripple).toFixed(3) }}
        />
      )}
      <svg
        aria-hidden
        className={cn("absolute top-[-2.5px] -left-0.75 size-5.5 origin-[3px_2.5px] drop-shadow-[0_2px_3px_oklch(0_0_0/0.5)]", {
          "scale-88": isPressed,
        })}
        viewBox="0 0 22 22"
      >
        <path
          className="fill-white stroke-black"
          d="M3 2.5 L3 18.2 L7.1 14.4 L9.8 20.3 L12.7 19 L10.1 13.2 L15.8 13.2 Z"
          strokeLinejoin="round"
          strokeWidth={1.2}
        />
      </svg>
    </div>
  )
}
