import type { JSX } from "react"

import { FileVideo, X } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { TEXT_SEPARATOR } from "~/src/modules/_core/constants/text"

import { useFileSize } from "~/src/hooks/use-file-size"

import { Button } from "~/src/presentation/components/shadcn/button"

import { VideoDropZone } from "~/src/presentation/components/custom/admin/courses/video-drop-zone"

interface LessonDialogRecordingFileProps {
  readonly field: {
    readonly state: { readonly value: File | undefined }
    handleChange: (file: File) => void
  }
  readonly onRemove: () => void
}

export const LessonDialogRecordingFile = ({ field, onRemove }: LessonDialogRecordingFileProps): JSX.Element => {
  const t = useTranslations("pages.admin.courses.lesson")
  const fileSize = useFileSize()

  const file = field.state.value

  if (file) {
    return (
      <div className="flex items-center gap-3 rounded-md border border-border bg-muted/40 py-1.5 pr-1.5 pl-3">
        <FileVideo aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1 truncate font-mono text-spec text-foreground">
          {file.name}
          {TEXT_SEPARATOR}
          {fileSize(file.size)}
        </span>
        <Button
          aria-label={t("removeRecording", { name: file.name })}
          className="size-8 text-muted-foreground"
          onPress={onRemove}
          size="icon"
          variant="ghost"
        >
          <X aria-hidden className="size-4" />
        </Button>
      </div>
    )
  }

  return <VideoDropZone isCompact label={t("recording")} onFile={field.handleChange} />
}
