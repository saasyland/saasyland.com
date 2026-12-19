import type { JSX } from "react"

import { FileVideo, X } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { useFileSize } from "~/src/hooks/use-file-size"

import { TEXT_SEPARATOR } from "~/src/presentation/theme/typography"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Field, FieldDescription, FieldLabel } from "~/src/presentation/components/shadcn/field"

import { VideoDropZone } from "~/src/presentation/components/custom/admin/courses/video-drop-zone"

interface LessonDialogRecordingProps {
  readonly onChange: (file: File | undefined) => void
  readonly recording: File | undefined
}

export const LessonDialogRecording = ({ onChange, recording }: LessonDialogRecordingProps): JSX.Element => {
  const t = useTranslations("pages.admin.courses.lesson")
  const fileSize = useFileSize()

  return (
    <Field>
      <FieldLabel>{t("recording")}</FieldLabel>
      {!recording && <VideoDropZone isCompact label={t("recording")} onFile={onChange} />}
      {recording && (
        <div className="flex items-center gap-3 rounded-md border border-border bg-muted/40 py-1.5 pr-1.5 pl-3">
          <FileVideo aria-hidden className="size-4 shrink-0 text-muted-foreground" />
          <span className="min-w-0 flex-1 truncate font-mono text-spec text-foreground">
            {recording.name}
            {TEXT_SEPARATOR}
            {fileSize(recording.size)}
          </span>
          <Button
            aria-label={t("removeRecording", { name: recording.name })}
            className="size-8 text-muted-foreground"
            onPress={() => {
              onChange(undefined)
            }}
            size="icon"
            variant="ghost"
          >
            <X aria-hidden className="size-4" />
          </Button>
        </div>
      )}
      <FieldDescription>{t("recordingHint")}</FieldDescription>
    </Field>
  )
}
