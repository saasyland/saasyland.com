import type { JSX } from "react"

import { useQuery } from "@tanstack/react-query"
import { VideoPlayer } from "@videojs/react/video"

import type { Course } from "~/src/modules/course/course.types"
import { videoPlaybackQuery } from "~/src/modules/video/use-cases/get-video-playback"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { RecordingPlayer } from "~/src/presentation/components/custom/courses/recording-player"

const PLAYER_SIZES = "(min-width: 80rem) 26rem, calc(100vw - 4rem)"

interface LessonVideoPreviewProps {
  readonly video: NonNullable<Course["editorLesson"]["video"]>
}

export const LessonVideoPreview = ({ video }: LessonVideoPreviewProps): JSX.Element => {
  const { data } = useQuery(videoPlaybackQuery({ videoId: video.id }))

  if (data) {
    return (
      <VideoPlayer poster={data.poster} title={video.title}>
        <RecordingPlayer className="overflow-hidden rounded-md" playback={data} sizes={PLAYER_SIZES} title={video.title} />
      </VideoPlayer>
    )
  }

  return <Skeleton className="aspect-video w-full rounded-md" />
}
