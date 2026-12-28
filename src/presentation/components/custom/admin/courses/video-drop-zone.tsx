import { type JSX, useId, useState } from "react"

import { FileVideo } from "lucide-react"
import { type DropItem, DropZone, FileTrigger, isFileDropItem } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"
import { fieldErrorMessage } from "~/src/integrations/tanstack-form/form.fields"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { DRAG_AND_DROP } from "~/src/modules/_core/constants/drag-and-drop"
import { COURSE } from "~/src/modules/course/course.constants"
import { VIDEO_UPLOAD } from "~/src/modules/video-upload/video-upload.constants"
import { videoUploadZodSchemas } from "~/src/modules/video-upload/video-upload.zod"

import { useFormat } from "~/src/hooks/intl/use-format"

import { chosenFile } from "~/src/lib/files/chosen-file"

import { Button } from "~/src/presentation/components/shadcn/button"

import { ValidationFieldError } from "~/src/presentation/components/custom/feedback/validation-field-error"

interface VideoDropZoneProps {
  readonly isCompact?: boolean
  readonly label: string
  readonly onFile: (file: File) => void
}

export const VideoDropZone = ({ isCompact = false, label, onFile }: VideoDropZoneProps): JSX.Element => {
  const t = useTranslations("pages.admin.courses.lessonEditor.video.drop")
  const format = useFormat()
  const errorId = useId()
  const [error, setError] = useState<string>()

  const types = format.list(VIDEO_UPLOAD.FORMAT_NAMES, I18N.FORMATS.list.disjunction)

  const choose = (file: File): void => {
    const parsed = videoUploadZodSchemas.videoFile.safeParse({ fileName: file.name, sizeBytes: file.size })
    setError(fieldErrorMessage(parsed.error?.issues ?? []))
    if (parsed.success) {
      onFile(file)
    }
  }

  const drop = async (items: readonly DropItem[]): Promise<void> => {
    const file = await items.find((item) => isFileDropItem(item))?.getFile()

    if (file) {
      choose(file)
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <DropZone
        aria-label={label}
        aria-describedby={errorId}
        className={cn(
          "flex items-center justify-center gap-3 rounded-lg border border-dashed border-border bg-muted/30 transition-colors duration-200 ease-exp",
          { "flex-col px-6 py-8 text-center": !isCompact, "flex-wrap px-4 py-3": isCompact },
          "data-drop-target:border-ring data-drop-target:bg-ring/8 data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-ring data-focus-visible:outline-solid",
          { "border-destructive": Boolean(error) },
        )}
        data-slot="video-drop-zone"
        getDropOperation={() => DRAG_AND_DROP.OPERATION.COPY}
        onDrop={({ items }) => {
          void drop(items)
        }}
      >
        {({ isDropTarget }) => (
          <>
            <span
              className={cn(
                "flex shrink-0 items-center justify-center rounded-full border border-border bg-background text-muted-foreground",
                {
                  "size-10": !isCompact,
                  "size-8": isCompact,
                },
              )}
            >
              <FileVideo aria-hidden className="size-5" strokeWidth={1.75} />
            </span>
            <p className={cn("text-sm font-medium text-pretty text-foreground", { "min-w-0 flex-1": isCompact })}>
              {isDropTarget ? t("release") : t("title")}
            </p>
            <FileTrigger
              acceptedFileTypes={VIDEO_UPLOAD.ACCEPTED_TYPES}
              onSelect={(files) => {
                const file = chosenFile(files)
                if (file) {
                  choose(file)
                }
              }}
            >
              <Button size="sm" variant="outline">
                {t("choose")}
              </Button>
            </FileTrigger>
            <p className={cn("text-spec text-pretty text-muted-foreground", { "basis-full": isCompact, "max-w-[44ch]": !isCompact })}>
              {t("hint", { max: VIDEO_UPLOAD.MAX_GIGABYTES, types })}
            </p>
          </>
        )}
      </DropZone>
      <ValidationFieldError id={errorId} message={error} namespace={NAMESPACES.COURSE.VALIDATIONS} values={{ ...COURSE.LIMITS, types }} />
    </div>
  )
}
