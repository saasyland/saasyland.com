import { type JSX, useState } from "react"

import { Plus } from "lucide-react"
import { useTranslations } from "use-intl/react"

import type { Course } from "~/src/modules/course/course.types"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"

import { ChapterDialog } from "~/src/presentation/components/custom/admin/courses/chapter-dialog"
import { CurriculumList } from "~/src/presentation/components/custom/admin/courses/curriculum-list"

export const CurriculumEditor = ({ editor }: { readonly editor: Course["editor"] }): JSX.Element => {
  const t = useTranslations("pages.admin.courses.curriculum")
  const [isAdding, setIsAdding] = useState(false)

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 basis-60 flex-col gap-1.5">
          <CardTitle>
            <h2>{t("title")}</h2>
          </CardTitle>
          {editor.chapters.length > 0 && <CardDescription>{t("reorderHint")}</CardDescription>}
        </div>
        <Button
          onPress={() => {
            setIsAdding(true)
          }}
          size="sm"
        >
          <Plus aria-hidden className="size-4" />
          {t("addChapter")}
        </Button>
        <ChapterDialog courseId={editor.course.id} isOpen={isAdding} onOpenChange={setIsAdding} />
      </CardHeader>
      <CardContent>
        {editor.chapters.length === 0 && <p className="text-sm text-muted-foreground">{t("empty")}</p>}
        {editor.chapters.length > 0 && <CurriculumList editor={editor} />}
      </CardContent>
    </Card>
  )
}
