import { useMutation, useQueryClient } from "@tanstack/react-query"
import { deepEqual } from "@tanstack/react-router"
import { toast } from "sonner"

import { curriculumOrder } from "~/src/modules/course/course.curriculum"
import type { Course } from "~/src/modules/course/course.types"
import { courseEditorMutation } from "~/src/modules/course/course.utils"
import { courseEditorQuery } from "~/src/modules/course/use-cases/get-course-editor"
import { reorderCurriculumMutation } from "~/src/modules/course/use-cases/reorder-curriculum"

import { useErrorMessage } from "~/src/hooks/use-error-message"

export const useCurriculumOrder = (editor: Course["editor"]) => {
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()

  const { queryKey } = courseEditorQuery({ courseId: editor.course.id })

  const save = useMutation(
    courseEditorMutation({
      ...reorderCurriculumMutation,

      onError: (error) => {
        toast.error(errorMessage(error))
      },

      queryClient,
    }),
  )

  return (chapters: Course["editorChapter"][]): void => {
    const order = curriculumOrder(chapters)
    if (deepEqual(order, curriculumOrder(editor.chapters))) {
      return
    }

    void queryClient.cancelQueries({ queryKey })
    queryClient.setQueryData(queryKey, { ...editor, chapters })
    save.mutate({ chapters: order, courseId: editor.course.id })
  }
}
