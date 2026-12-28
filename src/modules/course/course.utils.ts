import { type QueryClient, type UseMutationOptions, mutationOptions } from "@tanstack/react-query"

import { COURSE } from "~/src/modules/course/course.constants"
import type { Course } from "~/src/modules/course/course.types"
import type { Lesson } from "~/src/modules/lesson/lesson.types"

import { ROUTES } from "~/src/routes"

const refreshAfterLastChange = async (client: QueryClient): Promise<void> => {
  if (client.isMutating({ predicate: ({ options }) => options.scope?.id === COURSE.EDITOR_SCOPE_ID }) === 1) {
    await client.invalidateQueries({ queryKey: COURSE.QUERY_KEYS.ALL })
  }
}

export const courseEditorMutation = <TData, TVariables, TOnMutateResult = unknown>({
  applySaved,
  onError,
  onSuccess,
  queryClient,
  ...options
}: Omit<UseMutationOptions<TData, Error, TVariables, TOnMutateResult>, "onSettled" | "scope"> & {
  readonly applySaved?: (change: { readonly editor: Course["editor"]; readonly saved: TVariables }) => Course["editor"]
  readonly queryClient: QueryClient
}) =>
  mutationOptions({
    ...options,

    onError: async (...settled) => {
      void refreshAfterLastChange(queryClient)
      await onError?.(...settled)
    },

    onSuccess: async (...settled) => {
      if (applySaved) {
        const [, saved] = settled

        await queryClient.cancelQueries({ queryKey: COURSE.QUERY_KEYS.EDITOR })
        queryClient.setQueriesData<Course["editor"]>(
          { queryKey: COURSE.QUERY_KEYS.EDITOR },
          (editor) => editor && applySaved({ editor, saved }),
        )
      }

      await refreshAfterLastChange(queryClient)
      await onSuccess?.(...settled)
    },

    scope: { id: COURSE.EDITOR_SCOPE_ID },
  })

export const courseLessons = (page: Course["page"]): Course["pageLesson"][] => page.chapters.flatMap(({ lessons }) => lessons)

export const findEditorLesson = ({
  editor,
  lessonId,
}: {
  readonly editor: Course["editor"]
  readonly lessonId: Lesson["select"]["id"]
}): Course["editorLesson"] | undefined => editor.chapters.flatMap(({ lessons }) => lessons).find((lesson) => lesson.id === lessonId)

export const coursePath = (slug: Course["select"]["slug"]): string => `${ROUTES.COURSES.INDEX}/${slug}`

export const lessonPath = ({
  course,
  lesson,
}: {
  readonly course: Course["select"]["slug"]
  readonly lesson: Lesson["select"]["slug"]
}): string => `${coursePath(course)}/${lesson}`

export const lastOpenedCourse = (courses: readonly Course["currentCourse"][]) => {
  const [latest] = courses
    .flatMap((course) => (course.lastOpenedAt ? [{ course, openedAt: course.lastOpenedAt }] : []))
    .toSorted((first, second) => second.openedAt.getTime() - first.openedAt.getTime())

  return latest
}
