import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { VideoUpload } from "~/src/modules/video-upload/video-upload.types"

import { useFileSize } from "~/src/hooks/intl/use-file-size"

import { Progress, ProgressLabel, ProgressValue } from "~/src/presentation/components/shadcn/progress"

interface LessonVideoProgressProps extends Pick<VideoUpload["select"], "sizeBytes">, Pick<VideoUpload["local"], "uploadedBytes"> {
  readonly label: string
}

export const LessonVideoProgress = ({ label, sizeBytes, uploadedBytes }: LessonVideoProgressProps): JSX.Element => {
  const t = useTranslations("pages.admin.courses.lessonEditor.video")
  const fileSize = useFileSize()

  return (
    <Progress
      maxValue={sizeBytes}
      value={uploadedBytes}
      valueLabel={t("progress", { total: fileSize(sizeBytes), uploaded: fileSize(uploadedBytes) })}
    >
      <ProgressLabel className="min-w-0 truncate">{label}</ProgressLabel>
      <ProgressValue className="text-spec" />
    </Progress>
  )
}
