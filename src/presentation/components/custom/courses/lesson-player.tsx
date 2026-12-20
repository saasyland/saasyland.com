import { type JSX, Suspense } from "react"

import { LessonPlaybackPlayer } from "~/src/presentation/components/custom/courses/lesson-playback-player"
import { PlayerPending } from "~/src/presentation/components/custom/courses/player-pending"

export const LessonPlayer = (): JSX.Element => (
  <Suspense fallback={<PlayerPending />}>
    <LessonPlaybackPlayer />
  </Suspense>
)
