import { type JSX, useState } from "react"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import type { Course } from "~/src/modules/course/course.types"
import { replaceLessonVideoMutation } from "~/src/modules/lesson/use-cases/replace-lesson-video"
import { getVideosPageQuery } from "~/src/modules/video/use-cases/get-videos"
import { VIDEO_LIBRARY_PAGE_SIZE } from "~/src/modules/video/video.constants"
import { refreshVideoLibrary } from "~/src/modules/video/video.utils"

import { useErrorMessage } from "~/src/hooks/use-error-message"

import { Input } from "~/src/presentation/components/shadcn/input"
import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { VideoPickerItem } from "~/src/presentation/components/custom/admin/courses/video-picker-item"

const LIBRARY_QUERY = getVideosPageQuery({ pageSize: VIDEO_LIBRARY_PAGE_SIZE })

const PENDING_ROWS = ["first", "second", "third"] as const

interface VideoPickerListProps {
  readonly lesson: Course["editorLesson"]
  readonly onUsed: () => void
}

export const VideoPickerList = ({ lesson, onUsed }: VideoPickerListProps): JSX.Element => {
  const t = useTranslations("pages.admin.courses.lessonEditor.video.picker")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()
  const [query, setQuery] = useState("")

  const { data } = useQuery(LIBRARY_QUERY)
  const replace = useMutation({
    ...replaceLessonVideoMutation,
    onError: (error) => toast.error(errorMessage(error)),

    onSuccess: async () => {
      await refreshVideoLibrary(queryClient)
      toast.success(t("used"))
      onUsed()
    },
  })

  if (!data) {
    return (
      <div aria-busy="true" className="flex flex-col gap-3">
        {PENDING_ROWS.map((row) => (
          <Skeleton className="h-12 w-full rounded-md" key={row} />
        ))}
      </div>
    )
  }

  const needle = query.trim().toLocaleLowerCase()
  const videos = data.rows.filter((video) => video.title.toLocaleLowerCase().includes(needle))

  return (
    <div className="flex min-h-0 flex-col gap-3">
      <Input
        aria-label={t("search")}
        onChange={(event) => {
          setQuery(event.target.value)
        }}
        placeholder={t("search")}
        type="search"
        value={query}
      />
      {data.rows.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">{t("empty")}</p>}
      {data.rows.length > 0 && videos.length === 0 && (
        <p className="py-6 text-center text-sm text-muted-foreground">{t("noMatch", { query })}</p>
      )}
      {videos.length > 0 && (
        <ul className="max-h-[min(28rem,60vh)] overflow-y-auto overscroll-contain pr-1">
          {videos.map((video) => (
            <VideoPickerItem
              isCurrent={video.id === lesson.video?.id}
              isPending={replace.isPending && replace.variables.videoId === video.id}
              key={video.id}
              onUse={() => {
                replace.mutate({ lessonId: lesson.id, videoId: video.id })
              }}
              video={video}
            />
          ))}
        </ul>
      )}
    </div>
  )
}
