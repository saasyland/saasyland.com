import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import { curriculumOrder, curriculumOrdersMatch } from "~/src/modules/course/course.curriculum"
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
    if (curriculumOrdersMatch({ first: chapters, second: editor.chapters })) {
      return
    }

    const previous = queryClient.getQueryData(queryKey)
    void queryClient.cancelQueries({ queryKey })
    queryClient.setQueryData(queryKey, { ...editor, chapters })
    save.mutate(
      { chapters: curriculumOrder(chapters), courseId: editor.course.id },
      {
        onError: () => {
          queryClient.setQueryData(queryKey, previous)
        },
      },
    )
  }
}
