import { type JSX, useState } from "react"

import { Library } from "lucide-react"
import { useTranslations } from "use-intl/react"

import type { Course } from "~/src/modules/course/course.types"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Dialog, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "~/src/presentation/components/shadcn/dialog"

import { VideoPickerList } from "~/src/presentation/components/custom/admin/courses/video-picker-list"

export const VideoPickerDialog = ({ lesson }: { readonly lesson: Course["editorLesson"] }): JSX.Element => {
  const t = useTranslations("pages.admin.courses.lessonEditor.video.picker")
  const [isOpen, setIsOpen] = useState(false)

  return (
    <DialogTrigger isOpen={isOpen} onOpenChange={setIsOpen}>
      <Button className="self-start" size="sm" variant="ghost">
        <Library aria-hidden className="size-4" />
        {t("open")}
      </Button>
      <Dialog className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>
        <VideoPickerList
          lesson={lesson}
          onUsed={() => {
            setIsOpen(false)
          }}
        />
      </Dialog>
    </DialogTrigger>
  )
}
