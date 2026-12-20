import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { useFileSize } from "~/src/hooks/use-file-size"

import { Progress, ProgressLabel, ProgressValue } from "~/src/presentation/components/shadcn/progress"

interface LessonVideoProgressProps {
  readonly label: string
  readonly sizeBytes: number
  readonly uploadedBytes: number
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
