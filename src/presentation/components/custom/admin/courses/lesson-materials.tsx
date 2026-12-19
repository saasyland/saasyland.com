import { type JSX, useState } from "react"

import { Plus } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { useEditorLesson } from "~/src/hooks/use-editor-lesson"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"

import { FileAttachmentDialog } from "~/src/presentation/components/custom/admin/courses/file-attachment-dialog"
import { LessonMaterialsList } from "~/src/presentation/components/custom/admin/courses/lesson-materials-list"
import { LinkAttachmentDialog } from "~/src/presentation/components/custom/admin/courses/link-attachment-dialog"

export const LessonMaterials = (): JSX.Element => {
  const t = useTranslations("pages.admin.courses.materials")
  const lesson = useEditorLesson()
  const [isAddingLink, setIsAddingLink] = useState(false)

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{t("title")}</h2>
        </CardTitle>
        <CardDescription>{t("description")}</CardDescription>
        {lesson.attachments.length > 1 && <CardDescription>{t("reorderHint")}</CardDescription>}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {lesson.attachments.length === 0 && <p className="text-sm text-muted-foreground">{t("empty")}</p>}
        {lesson.attachments.length > 0 && <LessonMaterialsList />}
        <div className="flex flex-wrap gap-2">
          <FileAttachmentDialog />
          <Button
            onPress={() => {
              setIsAddingLink(true)
            }}
            size="sm"
            variant="outline"
          >
            <Plus aria-hidden className="size-4" />
            {t("addLink")}
          </Button>
          <LinkAttachmentDialog isOpen={isAddingLink} onOpenChange={setIsAddingLink} />
        </div>
      </CardContent>
    </Card>
  )
}
