import { Easing, interpolate } from "remotion"

import { FPS } from "../theme"

export interface CursorPoint {
  readonly frame: number
  readonly x: number
  readonly y: number
}

const GLIDE = Easing.bezier(0.45, 0, 0.2, 1)
const PRESS = Math.round(0.09 * FPS)
const RIPPLE = Math.round(0.45 * FPS)

export const cursorAt = (frame: number, path: readonly CursorPoint[]): { x: number; y: number } => {
  const frames = path.map((point) => point.frame)
  const options = { easing: GLIDE, extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const
  const segment = Math.max(
    0,
    frames.findLastIndex((start) => start <= frame),
  )
  const from = path[segment]
  const to = path[Math.min(path.length - 1, segment + 1)]

  if (from === undefined || to === undefined || from === to) {
    return { x: path.at(-1)?.x ?? 0, y: path.at(-1)?.y ?? 0 }
  }

  return {
    x: interpolate(frame, [from.frame, to.frame], [from.x, to.x], options),
    y: interpolate(frame, [from.frame, to.frame], [from.y, to.y], options),
  }
}

export const isPressing = (frame: number, click: number) => frame >= click - PRESS && frame < click + PRESS

export function Cursor({ clicks, frame, path }: Readonly<{ clicks: readonly number[]; frame: number; path: readonly CursorPoint[] }>) {
  const { x, y } = cursorAt(frame, path)
  const pressing = clicks.some((click) => isPressing(frame, click))
  const ripple = clicks
    .map((click) => interpolate(frame, [click, click + RIPPLE], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }))
    .find((progress) => progress > 0 && progress < 1)

  return (
    <div style={{ left: x, pointerEvents: "none", position: "absolute", top: y }}>
      {ripple !== undefined && (
        <span
          style={{
            border: "2px solid oklch(1 0 0 / 0.55)",
            borderRadius: 999,
            height: 36,
            left: -18,
            opacity: 1 - ripple,
            position: "absolute",
            top: -18,
            transform: `scale(${(0.4 + 0.8 * ripple).toFixed(3)})`,
            width: 36,
          }}
        />
      )}
      <svg
        height={22}
        style={{
          filter: "drop-shadow(0 2px 3px oklch(0 0 0 / 0.5))",
          left: -3,
          position: "absolute",
          top: -2.5,
          transform: `scale(${pressing ? "0.88" : "1"})`,
          transformOrigin: "3px 2.5px",
        }}
        viewBox="0 0 22 22"
        width={22}
      >
        <path
          d="M3 2.5 L3 18.2 L7.1 14.4 L9.8 20.3 L12.7 19 L10.1 13.2 L15.8 13.2 Z"
          fill="white"
          stroke="black"
          strokeLinejoin="round"
          strokeWidth={1.2}
        />
      </svg>
    </div>
  )
}
