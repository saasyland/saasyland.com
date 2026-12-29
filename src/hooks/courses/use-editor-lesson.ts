import { useSuspenseQuery } from "@tanstack/react-query"
import { getRouteApi, notFound } from "@tanstack/react-router"

import type { Course } from "~/src/modules/course/course.types"
import { findEditorLesson } from "~/src/modules/course/course.utils"
import { courseEditorQuery } from "~/src/modules/course/use-cases/get-course-editor"

import { ROUTE_IDS } from "~/src/routes"

const route = getRouteApi(ROUTE_IDS.ADMIN.COURSES.LESSON)

export const useEditorLesson = (): Course["editorLesson"] => {
  const { courseId, lessonId } = route.useParams()

  const editor = useSuspenseQuery(courseEditorQuery({ courseId })).data

  const lesson = findEditorLesson({ editor, lessonId })
  if (lesson) {
    return lesson
  }

  throw notFound()
}
