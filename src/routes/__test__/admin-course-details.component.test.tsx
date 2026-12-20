import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { Outlet, RouterProvider, createMemoryHistory, createRootRouteWithContext, createRouter } from "@tanstack/react-router"
import { getRequest } from "@tanstack/react-start/server"
import { act, cleanup, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { IntlProvider } from "use-intl"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { fill } from "~/src/platform/testing/lib/fill"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { LOCALE_REWRITE } from "~/src/integrations/use-intl/i18n.utils"

import { COURSE_ICON, COURSE_KIND, COURSE_LEVEL, COURSE_MUTATION_KEYS, COURSE_STATUS } from "~/src/modules/course/course.constants"
import type { Course } from "~/src/modules/course/course.types"
import { courseEditorQuery } from "~/src/modules/course/use-cases/get-course-editor"
import type { updateCourseMutation } from "~/src/modules/course/use-cases/update-course"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { Route as AdminCoursesRoute } from "~/src/routes/admin.courses"
import { Route as CourseEditorRoute } from "~/src/routes/admin.courses.$courseId"

import { COURSE_EDITOR_EVENT, holdCourseEditorChange } from "~/src/presentation/components/custom/admin/__test__/courses.fixtures"

import labels from "~/messages/en-US/pages.admin.courses.json"
import type { RouterContext } from "~/src/router"

const updateCourse = vi.hoisted(() => vi.fn<NonNullable<typeof updateCourseMutation.mutationFn>>())

vi.mock(import("~/src/modules/course/use-cases/update-course"), () => ({
  updateCourseMutation: { mutationFn: updateCourse, mutationKey: COURSE_MUTATION_KEYS.UPDATE },
}))

const MESSAGES = getTestMessages("en-US")
const UPDATED_AT = new Date("2026-11-01T12:00:00Z")
const REFRESHED_AT = new Date("2026-11-02T12:00:00Z")
const COURSE_ID = "01960000-0000-7000-8000-00000000c001"
const PATH = `/admin/courses/${COURSE_ID}`

const COURSE: Course["select"] = {
  cover: null,
  createdAt: UPDATED_AT,
  icon: COURSE_ICON.ROCKET,
  id: COURSE_ID,
  kind: COURSE_KIND.COURSE,
  level: COURSE_LEVEL.BEGINNER,
  outcomes: { "en-US": ["Ship it"] },
  position: 1,
  prerequisites: {},
  slug: "the-walkthrough",
  status: COURSE_STATUS.PUBLISHED,
  summary: { "en-US": "How it works." },
  title: { "en-US": "The walkthrough" },
  updatedAt: UPDATED_AT,
}

const EDITOR: Course["editor"] = {
  chapters: [{ id: "chapter-one", lessons: [], position: 1, summary: {}, title: { "en-US": "Foundations" } }],
  course: COURSE,
}

const queryClients: QueryClient[] = []

const renderCourseEditor = async () => {
  vi.mocked(getRequest).mockReturnValue(new Request(`http://127.0.0.1:3000${PATH}`))
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false }, queries: { retry: false, staleTime: Infinity } } })
  const { queryKey } = courseEditorQuery({ courseId: COURSE_ID })
  queryClient.setQueryData(getCurrentSessionQuery.queryKey, createAuthSessionFixture({ role: ROLE_CODES.ADMIN }))
  queryClient.setQueryData(queryKey, EDITOR)
  vi.spyOn(queryClient, "invalidateQueries").mockResolvedValue()

  const root = createRootRouteWithContext<RouterContext>()({ component: Outlet })
  Object.assign(AdminCoursesRoute.options, { getParentRoute: () => root, id: "/admin/courses", loader: () => ({}), path: "/admin/courses" })
  Object.assign(CourseEditorRoute.options, {
    getParentRoute: () => AdminCoursesRoute,
    id: "/$courseId",
    loader: () => ({ locale: "en-US", pathname: PATH, title: "" }),
    path: "/$courseId",
  })
  const router = createRouter({
    context: { queryClient },
    defaultPendingMinMs: 0,
    history: createMemoryHistory({ initialEntries: [PATH] }),
    rewrite: LOCALE_REWRITE,
    routeTree: root.addChildren([AdminCoursesRoute.addChildren([CourseEditorRoute])]),
  })
  queryClients.push(queryClient)
  render(
    <QueryClientProvider client={queryClient}>
      <IntlProvider formats={I18N.FORMATS} locale="en-US" messages={MESSAGES} timeZone={I18N.DEFAULT_TIMEZONE}>
        <RouterProvider router={router} />
      </IntlProvider>
    </QueryClientProvider>,
  )
  await act(() => router.load())

  return {
    queryClient,
    refresh: (editor: Course["editor"]) => queryClient.setQueryData(queryKey, editor),
    user: userEvent.setup({ delay: null }),
  }
}

const typeTitle = async ({ title, user }: { readonly title: string; readonly user: ReturnType<typeof userEvent.setup> }): Promise<void> => {
  await user.clear(screen.getByLabelText(labels.form.courseTitle))
  await fill({ field: screen.getByLabelText(labels.form.courseTitle), text: title, user })
}

afterEach(() => {
  cleanup()
  for (const queryClient of queryClients) {
    queryClient.clear()
  }

  queryClients.length = 0
  vi.restoreAllMocks()
})

describe("admin course details", () => {
  it("keeps what an admin is typing when a curriculum change refreshes the course", async () => {
    const { refresh, user } = await renderCourseEditor()

    await typeTitle({ title: "Typed title", user })
    refresh({
      chapters: [...EDITOR.chapters, { id: "chapter-two", lessons: [], position: 2, summary: {}, title: { "en-US": "Checkout" } }],
      course: { ...COURSE, updatedAt: REFRESHED_AT },
    })

    expect(await screen.findByRole("heading", { level: 3, name: "Checkout" })).toBeVisible()
    expect(screen.getByLabelText(labels.form.courseTitle)).toHaveValue("Typed title")
  })

  it("shows the details as the server saved them and follows the refreshed course once saved", async () => {
    const saved: Course["select"] = { ...COURSE, title: { "en-US": "Typed title" }, updatedAt: REFRESHED_AT }
    const { promise, resolve } = Promise.withResolvers<Course["select"]>()
    updateCourse.mockReturnValueOnce(promise)
    const { refresh, user } = await renderCourseEditor()

    await typeTitle({ title: "  Typed title  ", user })
    const save = screen.getByRole("button", { name: labels.form.save })
    await user.click(save)
    await waitFor(() => {
      expect(save).toHaveAttribute("data-pending", "true")
    })
    await act(async () => {
      resolve(saved)
      await promise
    })

    await waitFor(() => {
      expect(save).not.toHaveAttribute("data-pending")
    })
    expect(screen.getByLabelText(labels.form.courseTitle)).toHaveValue("Typed title")

    refresh({ ...EDITOR, course: { ...saved, summary: { "en-US": "Refreshed summary." } } })

    await waitFor(() => {
      expect(screen.getByLabelText(labels.form.summary)).toHaveValue("Refreshed summary.")
    })
    expect(screen.getByLabelText(labels.form.courseTitle)).toHaveValue("Typed title")
  })

  it("saves the details only after a curriculum change saving ahead of them, and refetches the course once, after both", async () => {
    const { queryClient, user } = await renderCourseEditor()
    const { events, release } = holdCourseEditorChange(queryClient)
    updateCourse.mockImplementation(() => {
      events.push(COURSE_EDITOR_EVENT.WRITTEN)

      return Promise.resolve({ ...COURSE, title: { "en-US": "Typed title" }, updatedAt: REFRESHED_AT })
    })

    await typeTitle({ title: "Typed title", user })
    await user.click(screen.getByRole("button", { name: labels.form.save }))
    await waitFor(() => {
      expect(queryClient.getMutationCache().find({ mutationKey: COURSE_MUTATION_KEYS.UPDATE })).toBeDefined()
    })
    await act(release)
    await waitFor(() => {
      expect(queryClient.isMutating()).toBe(0)
    })

    expect(events).toStrictEqual([COURSE_EDITOR_EVENT.CHANGE_SAVED, COURSE_EDITOR_EVENT.WRITTEN, COURSE_EDITOR_EVENT.REFETCHED])
  })
})
