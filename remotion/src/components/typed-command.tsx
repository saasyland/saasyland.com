import type { ComponentProps } from "react"

import { Interactive, interpolate, useCurrentFrame } from "remotion"

import { cn } from "../lib/cn"
import { CLAMP, EASE } from "../timing"

const BLINK = 8

interface TypedCommandProps extends ComponentProps<typeof Interactive.Div> {
  readonly caretUntil: number
  readonly command: string
  readonly typingEnd: number
  readonly typingStart: number
}

export function TypedCommand({ caretUntil, className, command, typingEnd, typingStart, ...props }: Readonly<TypedCommandProps>) {
  const frame = useCurrentFrame()
  const typed = Math.round(interpolate(frame, [typingStart, typingEnd], [0, command.length], { easing: EASE.TYPE, ...CLAMP }))
  const hasCaret = frame < caretUntil && Math.floor(frame / BLINK) % 2 === 0

  return (
    <Interactive.Div className={cn("flex gap-3", className)} name="Command" {...props}>
      <span className="text-muted-foreground">$</span>
      <span>
        {command.slice(0, typed)}
        {hasCaret && <span className="text-ring">▍</span>}
      </span>
    </Interactive.Div>
  )
}
