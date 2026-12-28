import { act, screen, waitFor, within } from "@testing-library/react"
import type userEvent from "@testing-library/user-event"
import { expect } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ORDERING } from "~/src/modules/_core/constants/ordering"
import type { Course } from "~/src/modules/course/course.types"
import { courseEditorQuery } from "~/src/modules/course/use-cases/get-course-editor"
import { LESSON } from "~/src/modules/lesson/lesson.constants"
import type { Lesson } from "~/src/modules/lesson/lesson.types"

import { renderPage } from "~/src/lib/testing/render/page"

import { PUBLISHED_COURSE } from "~/src/presentation/components/custom/admin/courses/__test__/fixtures/courses"

import labels from "~/messages/en-US/pages.admin.courses.json"
import { ROUTES } from "~/src/routes"

interface RowMove {
  readonly name: string
  readonly start: string
  readonly steps: readonly (readonly [string, string])[]
  readonly user: ReturnType<typeof userEvent.setup>
}

const lesson = ({
  chapterId,
  id,
  position,
  title,
}: Pick<Course["editorLesson"], "chapterId" | "id" | "position"> & { readonly title: string }): Course["editorLesson"] => ({
  access: LESSON.ACCESS.PAID,
  attachments: [],
  chapterId,
  description: {},
  format: LESSON.FORMAT.VIDEO,
  id,
  keyMoments: [],
  position,
  slug: id,
  status: LESSON.STATUS.PUBLISHED,
  summary: { [I18N.SUPPORTED_LOCALE.EN_US]: title },
  title: { [I18N.SUPPORTED_LOCALE.EN_US]: title },
  video: null,
})

export const CURRICULUM: Course["editor"] = {
  chapters: [
    {
      id: "foundations",
      lessons: [
        lesson({ chapterId: "foundations", id: "boundaries", position: 1, title: "Boundaries" }),
        lesson({ chapterId: "foundations", id: "sessions", position: 2, title: "Sessions" }),
      ],
      position: 1,
      summary: {},
      title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Foundations" },
    },
    {
      id: "product",
      lessons: [lesson({ chapterId: "product", id: "billing", position: 1, title: "Billing" })],
      position: 2,
      summary: {},
      title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Product" },
    },
  ],
  course: PUBLISHED_COURSE,
}

export const lessonsOf = (editor: Course["editor"]) => editor.chapters.flatMap(({ lessons }) => lessons)

export const inOrder = ({
  chapters,
  editor,
}: Pick<Course["reorderCurriculum"], "chapters"> & { readonly editor: Course["editor"] }): Course["editor"] => ({
  ...editor,
  chapters: chapters.flatMap(({ chapterId, lessonIds }, chapterIndex) =>
    editor.chapters
      .filter(({ id }) => id === chapterId)
      .map((stored) =>
        Object.assign(structuredClone(stored), {
          lessons: lessonIds
            .flatMap((lessonId) => lessonsOf(editor).filter(({ id }) => id === lessonId))
            .map((moved, lessonIndex) =>
              Object.assign(structuredClone(moved), { chapterId, position: lessonIndex + ORDERING.FIRST_POSITION }),
            ),
          position: chapterIndex + ORDERING.FIRST_POSITION,
        }),
      ),
  ),
})

export const withoutLesson = ({
  editor,
  lessonId,
}: {
  readonly editor: Course["editor"]
  readonly lessonId: Lesson["select"]["id"]
}): Course["editor"] => ({
  ...editor,
  chapters: editor.chapters.map((chapter) => ({ ...chapter, lessons: chapter.lessons.filter(({ id }) => id !== lessonId) })),
})

export const renderCurriculum = () =>
  renderPage({
    account: { role: AUTH.ROLE.ADMIN },
    path: `${ROUTES.ADMIN.COURSES.INDEX}/${PUBLISHED_COURSE.id}`,

    seed: (queryClient) => {
      queryClient.setQueryData(courseEditorQuery({ courseId: PUBLISHED_COURSE.id }).queryKey, CURRICULUM)
    },
  })

export const rowTitles = (): string[] =>
  within(screen.getByRole("grid", { name: labels.curriculum.title }))
    .getAllByRole("row")
    .map((row) => row.querySelector("h3, p")?.textContent ?? "")
    .filter(Boolean)

export const moveRow = async ({ name, start, steps, user }: RowMove): Promise<void> => {
  const row = screen.getByRole("row", { name })
  act(() => {
    row.focus()
  })
  await user.keyboard("{ArrowRight}")
  await user.keyboard("{Enter}")
  await waitFor(() => {
    expect(document.activeElement).toHaveAttribute("aria-label", start)
  })
  await Array.fromAsync(steps, async ([key, target]) => {
    await user.keyboard(key)
    await waitFor(() => {
      expect(document.activeElement).toHaveAttribute("aria-label", target)
    })
  })

  await user.keyboard("{Enter}")
}

export const moveSessions = (user: RowMove["user"]): Promise<void> =>
  moveRow({
    name: "Sessions",
    start: "Insert between Sessions and Product",
    steps: [["{ArrowDown}", "Insert between Product and Billing"]],
    user,
  })

export const moveBoundariesAfterSessions = (user: RowMove["user"]): Promise<void> =>
  moveRow({
    name: "Boundaries",
    start: "Insert between Boundaries and Product",
    steps: [["{ArrowDown}", "Insert between Product and Sessions"]],
    user,
  })
