import { type JSX, useMemo } from "react"

import { useContainer, useCreateTextTrack } from "@videojs/react"
import { usePlayer } from "@videojs/react/video"
import { Play } from "lucide-react"
import { Button } from "react-aria-components"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { useLessonPage } from "~/src/hooks/courses/use-lesson-page"

import { KeyMomentTime } from "~/src/presentation/components/custom/courses/key-moment-time"

import { KEY_MOMENT_CLASS } from "~/src/presentation/styles/classes/courses"

export const KeyMomentsSeekable = (): JSX.Element => {
  const player = usePlayer()
  const container = useContainer()
  const { keyMoments } = useLessonPage().lesson
  const cues = useMemo(() => keyMoments.map(({ label, seconds }) => ({ startTime: seconds, text: label })), [keyMoments])

  useCreateTextTrack({ cues, kind: "chapters" })

  const seek = async (seconds: number): Promise<void> => {
    container?.scrollIntoView({ block: "nearest" })
    await player.seek(seconds)
    await player.play()
  }

  return (
    <ol className="mt-4 flex flex-col">
      {keyMoments.map(({ label, seconds }) => (
        <li key={seconds}>
          <Button
            className={cn(
              "group transition-colors duration-200 ease-exp hover:bg-card data-focus-visible:outline-2 data-focus-visible:outline-ring",
              KEY_MOMENT_CLASS,
            )}
            onPress={() => {
              void seek(seconds)
            }}
          >
            <KeyMomentTime seconds={seconds} /> <span className="min-w-0 flex-1 text-pretty text-foreground">{label}</span>
            <Play
              aria-hidden
              className="size-3 shrink-0 self-center fill-current text-muted-foreground group-hover:text-ring"
              strokeWidth={0}
            />
          </Button>
        </li>
      ))}
    </ol>
  )
}
