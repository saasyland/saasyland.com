import type { JSX } from "react"

import { FileText } from "lucide-react"
import { useTranslations } from "use-intl/react"

import type { Course } from "~/src/modules/course/course.types"
import { LESSON_FORMAT } from "~/src/modules/lesson/lesson.constants"

import { useVideoUpload } from "~/src/hooks/use-video-upload"

import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"

import { LessonVideoCurrent } from "~/src/presentation/components/custom/admin/courses/lesson-video-current"
import { LessonVideoFormatSwitch } from "~/src/presentation/components/custom/admin/courses/lesson-video-format-switch"
import { LessonVideoLocalUpload } from "~/src/presentation/components/custom/admin/courses/lesson-video-local-upload"
import { LessonVideoStoredUpload } from "~/src/presentation/components/custom/admin/courses/lesson-video-stored-upload"
import { VideoDropZone } from "~/src/presentation/components/custom/admin/courses/video-drop-zone"
import { VideoPickerDialog } from "~/src/presentation/components/custom/admin/courses/video-picker-dialog"

export const LessonVideo = ({ lesson }: { readonly lesson: Course["editorLesson"] }): JSX.Element => {
  const t = useTranslations("pages.admin.courses.lessonEditor.video")

  const { start, upload } = useVideoUpload(lesson.id)

  const isUploading = Boolean(upload ?? lesson.upload)

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{t("title")}</h2>
        </CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {lesson.format === LESSON_FORMAT.TEXT && (
          <div className="flex items-start gap-3 rounded-md border border-border bg-muted/40 p-3">
            <FileText aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <p className="text-sm text-pretty text-muted-foreground">{t("text")}</p>
          </div>
        )}
        {lesson.format === LESSON_FORMAT.VIDEO && (
          <>
            <div className="flex flex-col gap-5">
              {lesson.video && <LessonVideoCurrent lesson={lesson} video={lesson.video} />}
              {upload && <LessonVideoLocalUpload lessonId={lesson.id} upload={upload} />}
              {!upload && lesson.upload && <LessonVideoStoredUpload lessonId={lesson.id} upload={lesson.upload} />}
              {!lesson.video && !isUploading && (
                <VideoDropZone
                  label={t("drop.label")}
                  onFile={(file) => {
                    void start(file)
                  }}
                />
              )}
            </div>
            {!isUploading && <VideoPickerDialog lesson={lesson} />}
          </>
        )}
      </CardContent>
      <CardFooter>
        <LessonVideoFormatSwitch lesson={lesson} />
      </CardFooter>
    </Card>
  )
}
