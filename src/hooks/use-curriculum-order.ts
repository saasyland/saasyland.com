import { useMutation, useMutationState, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { deepEqual, getRouteApi } from "@tanstack/react-router"
import { toast } from "sonner"

import { COURSE_MUTATION_KEYS } from "~/src/modules/course/course.constants"
import { curriculumInOrder, curriculumOrder, curriculumRows, moveInCurriculum } from "~/src/modules/course/course.curriculum"
import type { Course } from "~/src/modules/course/course.types"
import { courseEditorMutation } from "~/src/modules/course/course.utils"
import { courseZodSchemas } from "~/src/modules/course/course.zod"
import { courseEditorQuery } from "~/src/modules/course/use-cases/get-course-editor"
import { reorderCurriculumMutation } from "~/src/modules/course/use-cases/reorder-curriculum"

import { useErrorMessage } from "~/src/hooks/use-error-message"

const route = getRouteApi("/admin/courses/$courseId")

export const useCurriculumOrder = () => {
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()

  const { courseId } = route.useParams()

  const { data } = useSuspenseQuery(courseEditorQuery({ courseId }))

  const unsaved = useMutationState({
    filters: { mutationKey: COURSE_MUTATION_KEYS.REORDER_CURRICULUM, status: "pending" },
    select: (mutation) => courseZodSchemas.reorderCurriculum.parse(mutation.state.variables),
  }).findLast((move) => move.courseId === courseId)

  const chapters = unsaved ? curriculumInOrder({ chapters: data.chapters, order: unsaved.chapters }) : data.chapters

  const save = useMutation(
    courseEditorMutation({
      ...reorderCurriculumMutation,

      applySaved: ({ editor, saved }) => ({
        ...editor,
        chapters: curriculumInOrder({ chapters: editor.chapters, order: saved.chapters }),
      }),

      onError: (error) => {
        toast.error(errorMessage(error))
      },

      queryClient,
    }),
  )

  const move = ({ drop, moved }: Course["curriculumMove"]): void => {
    const order = curriculumOrder(moveInCurriculum({ chapters, drop, moved }))
    if (deepEqual(order, curriculumOrder(chapters))) {
      return
    }

    save.mutate({ chapters: order, courseId })
  }

  return { move, rows: curriculumRows(chapters) }
}
