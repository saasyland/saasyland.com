import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { TEXT_SEPARATOR } from "~/src/modules/_core/constants/text"
import type { Video } from "~/src/modules/video/video.types"

import { formatClock } from "~/src/lib/time/duration"

import { Badge } from "~/src/presentation/components/shadcn/badge"
import { Button } from "~/src/presentation/components/shadcn/button"

import { VideoPickerDeleteButton } from "~/src/presentation/components/custom/admin/courses/video-picker-delete-button"

interface VideoPickerItemProps {
  readonly isCurrent: boolean
  readonly isPending: boolean
  readonly onUse: () => void
  readonly video: Video["libraryVideo"]
}

export const VideoPickerItem = ({ isCurrent, isPending, onUse, video }: VideoPickerItemProps): JSX.Element => {
  const t = useTranslations("pages.admin.courses.lessonEditor.video.picker")

  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 border-b border-border py-3 last:border-b-0">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-foreground">{video.title}</p>
        <p className="text-spec text-muted-foreground tabular-nums">
          {formatClock(video.durationMs)}
          {TEXT_SEPARATOR}
          {video.width}×{video.height}
        </p>
      </div>
      <div className="flex items-center gap-1">
        {video.lessonCount === 0 && <VideoPickerDeleteButton video={video} />}
        <Button
          aria-label={t("useLabel", { title: video.title })}
          isDisabled={isCurrent}
          isPending={isPending}
          onPress={onUse}
          size="sm"
          variant="outline"
        >
          {t("use")}
        </Button>
      </div>
      <p className="col-span-2 flex flex-wrap gap-1.5">
        {isCurrent && <Badge variant="accent">{t("current")}</Badge>}
        <Badge variant={video.lessonCount === 0 ? "warning" : "neutral"}>{t("usage", { count: video.lessonCount })}</Badge>
      </p>
    </li>
  )
}
