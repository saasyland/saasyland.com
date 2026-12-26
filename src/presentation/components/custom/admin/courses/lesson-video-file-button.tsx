import type { JSX, PropsWithChildren } from "react"

import { getRouteApi } from "@tanstack/react-router"
import { Upload } from "lucide-react"
import { FileTrigger } from "react-aria-components"

import { VIDEO_UPLOAD_ACCEPTED_TYPES } from "~/src/modules/video-upload/video-upload.constants"

import { useVideoUpload } from "~/src/hooks/use-video-upload"

import { chosenFile } from "~/src/lib/files/chosen-file"

import { Button } from "~/src/presentation/components/shadcn/button"

const route = getRouteApi("/admin/courses/$courseId_/lessons/$lessonId")

export const LessonVideoFileButton = ({ children }: Readonly<PropsWithChildren>): JSX.Element => {
  const { lessonId } = route.useParams()

  const { start } = useVideoUpload(lessonId)

  return (
    <FileTrigger
      acceptedFileTypes={VIDEO_UPLOAD_ACCEPTED_TYPES}
      onSelect={(files) => {
        const file = chosenFile(files)
        if (file) {
          void start(file)
        }
      }}
    >
      <Button size="sm" variant="outline">
        <Upload aria-hidden className="size-4" />
        {children}
      </Button>
    </FileTrigger>
  )
}
