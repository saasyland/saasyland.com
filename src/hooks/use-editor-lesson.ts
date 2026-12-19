import { useSuspenseQuery } from "@tanstack/react-query"
import { getRouteApi, notFound } from "@tanstack/react-router"

import type { Course } from "~/src/modules/course/course.types"
import { findEditorLesson } from "~/src/modules/course/course.utils"
import { courseEditorQuery } from "~/src/modules/course/use-cases/get-course-editor"

const route = getRouteApi("/admin/courses/$courseId_/lessons/$lessonId")

export const useEditorLesson = (): Course["editorLesson"] => {
  const { courseId, lessonId } = route.useParams()

  const { data } = useSuspenseQuery(courseEditorQuery({ courseId }))

  const lesson = findEditorLesson({ editor: data, lessonId })
  if (!lesson) {
    throw notFound()
  }

  return lesson
}
