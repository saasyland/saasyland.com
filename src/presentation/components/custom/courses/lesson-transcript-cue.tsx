import type { ComponentProps, JSX } from "react"

import type { MediaTextCue } from "@videojs/react"
import { usePlayer } from "@videojs/react/video"
import { Button } from "react-aria-components"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { MILLISECONDS_PER_SECOND } from "~/src/modules/_core/constants/time"

import { formatClock } from "~/src/lib/time/duration"

interface LessonTranscriptCueProps extends Omit<ComponentProps<"li">, "children"> {
  readonly cue: MediaTextCue
  readonly isActive?: boolean
}

export const LessonTranscriptCue = ({ cue, isActive = false, ...props }: LessonTranscriptCueProps): JSX.Element => {
  const player = usePlayer()

  return (
    <li {...props}>
      <Button
        aria-current={isActive}
        className={cn(
          "flex w-full items-baseline gap-4 rounded-md px-3 py-2 text-left text-body-sm text-muted-foreground transition-colors duration-200 ease-exp hover:bg-muted hover:text-foreground data-focus-visible:outline-2 data-focus-visible:outline-ring",
          { "bg-ring/10 text-foreground": isActive },
        )}
        onPress={() => {
          void player.seek(cue.startTime)
        }}
      >
        <span className="w-12 shrink-0 text-spec tabular-nums">{formatClock(cue.startTime * MILLISECONDS_PER_SECOND)}</span>{" "}
        <span className="min-w-0 flex-1 text-pretty">{cue.text}</span>
      </Button>
    </li>
  )
}
