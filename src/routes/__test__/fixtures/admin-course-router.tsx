import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { Outlet, RouterProvider, createMemoryHistory, createRootRouteWithContext, createRouter } from "@tanstack/react-router"
import { getRequest } from "@tanstack/react-start/server"
import { act, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { IntlProvider } from "use-intl"
import { vi } from "vite-plus/test"

import { AriaProvider } from "~/src/providers/aria-provider"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { LOCALE_REWRITE } from "~/src/integrations/use-intl/i18n.utils"

import { COURSE_ICON, COURSE_KIND, COURSE_LEVEL, COURSE_STATUS } from "~/src/modules/course/course.constants"
import type { Course } from "~/src/modules/course/course.types"
import { courseEditorQuery } from "~/src/modules/course/use-cases/get-course-editor"
import { getCoursesPageQuery } from "~/src/modules/course/use-cases/get-courses"
import { LESSON_ACCESS, LESSON_FORMAT, LESSON_STATUS } from "~/src/modules/lesson/lesson.constants"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"
import { VIDEO_UPLOAD_FAILURE, VIDEO_UPLOAD_STATUS } from "~/src/modules/video-upload/video-upload.constants"

import { Route as AdminCoursesRoute } from "~/src/routes/admin.courses"
import { Route as CourseEditorRoute } from "~/src/routes/admin.courses.$courseId"
import { Route as CourseCreateRoute } from "~/src/routes/admin.courses.create"
import { Route as CourseListRoute } from "~/src/routes/admin.courses.index"

import locales from "~/messages/en-US/locales.json"
import labels from "~/messages/en-US/pages.admin.courses.json"
import adminLabels from "~/messages/en-US/pages.admin.json"
import type { RouterContext } from "~/src/router"

const MESSAGES = getTestMessages("en-US")
const UPDATED_AT = new Date("2026-11-01T12:00:00Z")
export const COURSE_ID = "01960000-0000-7000-8000-00000000c001"
export const CREATED_ID = "01960000-0000-7000-8000-00000000c009"
export const OTHER_COURSE_ID = "01960000-0000-7000-8000-00000000c002"

export const VIDEO: NonNullable<Course["editorLesson"]["video"]> = {
  captionLocales: [],
  durationMs: 125_000,
  height: 1080,
  id: "01960000-0000-7000-8000-00000000f001",
  lessonCount: 1,
  sizeBytes: 1,
  title: "Boundaries take",
  width: 1920,
}

export const COURSE: Course["select"] = {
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

const editorLesson = ({
  overrides = {},
  slug,
  title,
}: {
  readonly overrides?: Partial<Course["editorLesson"]>
  readonly slug: string
  readonly title: string
}): Course["editorLesson"] => ({
  access: LESSON_ACCESS.PAID,
  attachments: [],
  chapterId: "chapter-one",
  description: {},
  format: LESSON_FORMAT.VIDEO,
  id: `lesson-${slug}`,
  keyMoments: [],
  position: 1,
  slug,
  status: LESSON_STATUS.PUBLISHED,
  summary: { "en-US": `${title} summary.` },
  title: { "en-US": title },
  video: null,
  ...overrides,
})

export const EDITOR: Course["editor"] = {
  chapters: [
    {
      id: "chapter-one",
      lessons: [
        editorLesson({
          overrides: {
            access: LESSON_ACCESS.PREVIEW,
            video: VIDEO,
          },
          slug: "boundaries",
          title: "Boundaries",
        }),
        editorLesson({ overrides: { position: 2, status: LESSON_STATUS.DRAFT }, slug: "sessions", title: "Sessions" }),
        editorLesson({
          overrides: {
            position: 3,
            upload: {
              createdAt: UPDATED_AT,
              failure: VIDEO_UPLOAD_FAILURE.ENCODING,
              fileName: "billing.mp4",
              id: "upload-billing",
              sizeBytes: 2_000_000,
              status: VIDEO_UPLOAD_STATUS.FAILED,
              uploadedBytes: 2_000_000,
            },
          },
          slug: "billing",
          title: "Billing",
        }),
        editorLesson({ overrides: { format: LESSON_FORMAT.TEXT, position: 4 }, slug: "glossary", title: "Glossary" }),
      ],
      position: 1,
      summary: { "en-US": "Where everything starts." },
      title: { "en-US": "Foundations" },
    },
    { id: "chapter-two", lessons: [], position: 2, summary: {}, title: { "en-US": "Product" } },
  ],
  course: COURSE,
}

const LISTED = {
  kind: COURSE_KIND.TUTORIAL,
  lessons: 0,
  status: COURSE_STATUS.PUBLISHED,
  updatedAt: UPDATED_AT,
} as const

const LIST: Awaited<ReturnType<NonNullable<ReturnType<typeof getCoursesPageQuery>["queryFn"]>>> = {
  rows: [
    { ...LISTED, id: COURSE_ID, kind: COURSE_KIND.COURSE, lessons: 2, position: 1, slug: COURSE.slug, title: COURSE.title },
    {
      ...LISTED,
      id: OTHER_COURSE_ID,
      position: 2,
      slug: "one-off",
      status: COURSE_STATUS.DRAFT,
      title: { "en-US": "One-off tutorial" },
    },
  ],
  total: 2,
}

const createAdminCourseRouter = ({ editor, path }: { readonly editor: Course["editor"]; readonly path: string }) => {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false }, queries: { retry: false, staleTime: Infinity } } })
  queryClient.setQueryData(getCurrentSessionQuery.queryKey, createAuthSessionFixture({ role: ROLE_CODES.ADMIN }))
  queryClient.setQueryData(getCoursesPageQuery().queryKey, LIST)
  queryClient.setQueryData(courseEditorQuery({ courseId: editor.course.id }).queryKey, editor)
  queryClient.setQueryData(courseEditorQuery({ courseId: CREATED_ID }).queryKey, { ...EDITOR, course: { ...COURSE, id: CREATED_ID } })

  const root = createRootRouteWithContext<RouterContext>()({
    component: () => (
      <AriaProvider>
        <Outlet />
      </AriaProvider>
    ),
  })
  const metadata = { locale: "en-US", metadata: labels.metadata }
  Object.assign(AdminCoursesRoute.options, {
    getParentRoute: () => root,
    id: "/admin/courses",
    loader: () => metadata,
    path: "/admin/courses",
  })
  Object.assign(CourseListRoute.options, { getParentRoute: () => AdminCoursesRoute, id: "/", loader: () => metadata, path: "/" })
  Object.assign(CourseCreateRoute.options, {
    getParentRoute: () => AdminCoursesRoute,
    id: "/create",
    loader: () => metadata,
    path: "/create",
  })
  Object.assign(CourseEditorRoute.options, {
    getParentRoute: () => AdminCoursesRoute,
    id: "/$courseId",
    loader: () => ({ locale: "en-US", pathname: path, title: "" }),
    path: "/$courseId",
  })

  return createRouter({
    context: { queryClient },
    defaultPendingMinMs: 0,
    history: createMemoryHistory({ initialEntries: [path] }),
    rewrite: LOCALE_REWRITE,
    routeTree: root.addChildren([AdminCoursesRoute.addChildren([CourseListRoute, CourseCreateRoute, CourseEditorRoute])]),
  })
}

const routers: ReturnType<typeof createAdminCourseRouter>[] = []

export const renderAdminCourses = async ({ editor = EDITOR, path }: { readonly editor?: Course["editor"]; readonly path: string }) => {
  vi.mocked(getRequest).mockReturnValue(new Request(`http://127.0.0.1:3000${path}`))
  const router = createAdminCourseRouter({ editor, path })
  const { queryClient } = router.options.context
  const invalidateQueries = vi.spyOn(queryClient, "invalidateQueries").mockResolvedValue()
  routers.push(router)
  render(
    <QueryClientProvider client={queryClient}>
      <IntlProvider formats={I18N.FORMATS} locale="en-US" messages={MESSAGES} timeZone={I18N.DEFAULT_TIMEZONE}>
        <RouterProvider router={router} />
      </IntlProvider>
    </QueryClientProvider>,
  )
  await act(() => router.load())

  return { invalidateQueries, router, user: userEvent.setup({ delay: null }) }
}

export const chapterSection = (title: string): HTMLElement => {
  const section = screen.getByRole("heading", { level: 3, name: title }).closest<HTMLElement>("[role=row]")
  if (!section) {
    throw new Error(`Missing chapter ${title}`)
  }

  return section
}

export const lessonRow = (title: string): HTMLElement => {
  const row = screen.getByText(title, { selector: "p" }).closest<HTMLElement>("[role=row]")
  if (!row) {
    throw new Error(`Missing lesson ${title}`)
  }

  return row
}

export const fillPolishInPanel = async ({
  entries,
  user,
}: {
  readonly entries: readonly (readonly [string, string])[]
  readonly user: ReturnType<typeof userEvent.setup>
}): Promise<void> => {
  await user.click(screen.getByRole("button", { name: adminLabels.components.formLanguages.panel.open }))
  const panel = await screen.findByRole("dialog", { name: adminLabels.components.formLanguages.panel.title })
  await Array.fromAsync(entries, async ([tab, text]) => {
    await user.click(within(panel).getByRole("tab", { name: new RegExp(`^${tab}`, "u") }))
    await user.click(within(panel).getByLabelText(locales["pl-PL"]))
    await user.paste(text)
  })

  await user.click(within(panel).getByRole("button", { name: adminLabels.components.formLanguages.panel.done }))
}

export const clearAdminCourseRouters = (): void => {
  for (const router of routers) {
    router.options.context.queryClient.clear()
  }

  routers.length = 0
}
