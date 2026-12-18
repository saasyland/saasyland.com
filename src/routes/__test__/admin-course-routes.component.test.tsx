import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { Outlet, RouterProvider, createMemoryHistory, createRootRouteWithContext, createRouter } from "@tanstack/react-router"
import { getRequest } from "@tanstack/react-start/server"
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { IntlProvider } from "use-intl"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { fill } from "~/src/platform/testing/lib/fill"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.roles"
import { formattedText, getTestMessages, nameMatching } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { LOCALE_REWRITE } from "~/src/integrations/use-intl/i18n.utils"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { CHAPTER_MUTATION_KEYS } from "~/src/modules/chapter/chapter.constants"
import type { createChapterMutation } from "~/src/modules/chapter/use-cases/create-chapter"
import type { deleteChapterMutation } from "~/src/modules/chapter/use-cases/delete-chapter"
import type { updateChapterMutation } from "~/src/modules/chapter/use-cases/update-chapter"
import {
  COURSE_ICON,
  COURSE_KIND,
  COURSE_LEVEL,
  COURSE_MUTATION_KEYS,
  COURSE_QUERY_KEYS,
  COURSE_STATUS,
} from "~/src/modules/course/course.constants"
import type { Course } from "~/src/modules/course/course.types"
import type { createCourseMutation } from "~/src/modules/course/use-cases/create-course"
import type { deleteCoursesMutation } from "~/src/modules/course/use-cases/delete-courses"
import { courseEditorQuery } from "~/src/modules/course/use-cases/get-course-editor"
import { getCoursesPageQuery } from "~/src/modules/course/use-cases/get-courses"
import type { moveCourseMutation } from "~/src/modules/course/use-cases/move-course"
import type { updateCourseMutation } from "~/src/modules/course/use-cases/update-course"
import { LESSON_ACCESS, LESSON_FORMAT, LESSON_MUTATION_KEYS, LESSON_STATUS } from "~/src/modules/lesson/lesson.constants"
import type { createLessonMutation } from "~/src/modules/lesson/use-cases/create-lesson"
import type { deleteLessonMutation } from "~/src/modules/lesson/use-cases/delete-lesson"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"
import { VIDEO_UPLOAD_FAILURE, VIDEO_UPLOAD_STATUS } from "~/src/modules/video-upload/video-upload.constants"

import { Route as AdminCoursesRoute } from "~/src/routes/admin.courses"
import { Route as CourseEditorRoute } from "~/src/routes/admin.courses.$courseId"
import { Route as CourseCreateRoute } from "~/src/routes/admin.courses.create"
import { Route as CourseListRoute } from "~/src/routes/admin.courses.index"

import { renderAdminPage } from "~/src/presentation/components/custom/admin/__test__/fixtures"

import gridLabels from "~/messages/en-US/components.custom.data-grid.json"
import validations from "~/messages/en-US/course.validations.json"
import errors from "~/messages/en-US/errors.json"
import locales from "~/messages/en-US/locales.json"
import createLabels from "~/messages/en-US/pages.admin.courses.create.json"
import labels from "~/messages/en-US/pages.admin.courses.json"
import adminLabels from "~/messages/en-US/pages.admin.json"
import type { RouterContext } from "~/src/router"

const mutations = vi.hoisted(() => ({
  createChapter: vi.fn<NonNullable<typeof createChapterMutation.mutationFn>>(),
  createCourse: vi.fn<NonNullable<typeof createCourseMutation.mutationFn>>(),
  createLesson: vi.fn<NonNullable<typeof createLessonMutation.mutationFn>>(),
  deleteChapter: vi.fn<NonNullable<typeof deleteChapterMutation.mutationFn>>(),
  deleteCourses: vi.fn<NonNullable<typeof deleteCoursesMutation.mutationFn>>(),
  deleteLesson: vi.fn<NonNullable<typeof deleteLessonMutation.mutationFn>>(),
  moveCourse: vi.fn<NonNullable<typeof moveCourseMutation.mutationFn>>(),
  updateChapter: vi.fn<NonNullable<typeof updateChapterMutation.mutationFn>>(),
  updateCourse: vi.fn<NonNullable<typeof updateCourseMutation.mutationFn>>(),
}))

vi.mock(import("~/src/modules/course/use-cases/create-course"), () => ({
  createCourseMutation: { mutationFn: mutations.createCourse, mutationKey: COURSE_MUTATION_KEYS.CREATE },
}))
vi.mock(import("~/src/modules/course/use-cases/update-course"), () => ({
  updateCourseMutation: { mutationFn: mutations.updateCourse, mutationKey: COURSE_MUTATION_KEYS.UPDATE },
}))
vi.mock(import("~/src/modules/course/use-cases/delete-courses"), () => ({
  deleteCoursesMutation: { mutationFn: mutations.deleteCourses, mutationKey: COURSE_MUTATION_KEYS.DELETE },
}))
vi.mock(import("~/src/modules/course/use-cases/move-course"), () => ({
  moveCourseMutation: { mutationFn: mutations.moveCourse, mutationKey: COURSE_MUTATION_KEYS.MOVE },
}))
vi.mock(import("~/src/modules/chapter/use-cases/create-chapter"), () => ({
  createChapterMutation: { mutationFn: mutations.createChapter, mutationKey: CHAPTER_MUTATION_KEYS.CREATE },
}))
vi.mock(import("~/src/modules/chapter/use-cases/update-chapter"), () => ({
  updateChapterMutation: { mutationFn: mutations.updateChapter, mutationKey: CHAPTER_MUTATION_KEYS.UPDATE },
}))
vi.mock(import("~/src/modules/chapter/use-cases/delete-chapter"), () => ({
  deleteChapterMutation: { mutationFn: mutations.deleteChapter, mutationKey: CHAPTER_MUTATION_KEYS.DELETE },
}))
vi.mock(import("~/src/modules/lesson/use-cases/create-lesson"), () => ({
  createLessonMutation: { mutationFn: mutations.createLesson, mutationKey: LESSON_MUTATION_KEYS.CREATE },
}))
vi.mock(import("~/src/modules/lesson/use-cases/delete-lesson"), () => ({
  deleteLessonMutation: { mutationFn: mutations.deleteLesson, mutationKey: LESSON_MUTATION_KEYS.DELETE },
}))

const MESSAGES = getTestMessages("en-US")
const UPDATED_AT = new Date("2026-11-01T12:00:00Z")
const COURSE_ID = "01960000-0000-7000-8000-00000000c001"
const CREATED_ID = "01960000-0000-7000-8000-00000000c009"
const OTHER_COURSE_ID = "01960000-0000-7000-8000-00000000c002"

const VIDEO: NonNullable<Course["editorLesson"]["video"]> = {
  captionLocales: [],
  durationMs: 125_000,
  height: 1080,
  id: "01960000-0000-7000-8000-00000000f001",
  lessonCount: 1,
  sizeBytes: 1,
  title: "Boundaries take",
  width: 1920,
}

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

const editorLesson = (slug: string, title: string, overrides: Partial<Course["editorLesson"]> = {}): Course["editorLesson"] => ({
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

const EDITOR: Course["editor"] = {
  chapters: [
    {
      id: "chapter-one",
      lessons: [
        editorLesson("boundaries", "Boundaries", {
          access: LESSON_ACCESS.PREVIEW,
          video: VIDEO,
        }),
        editorLesson("sessions", "Sessions", { position: 2, status: LESSON_STATUS.DRAFT }),
        editorLesson("billing", "Billing", {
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
        }),
        editorLesson("glossary", "Glossary", { format: LESSON_FORMAT.TEXT, position: 4 }),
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

const createAdminCourseRouter = (path: string, editor: Course["editor"]) => {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false }, queries: { retry: false, staleTime: Infinity } } })
  queryClient.setQueryData(getCurrentSessionQuery.queryKey, createAuthSessionFixture({ role: ROLE_CODES.ADMIN }))
  queryClient.setQueryData(getCoursesPageQuery().queryKey, LIST)
  queryClient.setQueryData(courseEditorQuery({ courseId: editor.course.id }).queryKey, editor)
  queryClient.setQueryData(courseEditorQuery({ courseId: CREATED_ID }).queryKey, { ...EDITOR, course: { ...COURSE, id: CREATED_ID } })

  const root = createRootRouteWithContext<RouterContext>()({ component: Outlet })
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

const renderAdminCourses = async (path: string, editor: Course["editor"] = EDITOR) => {
  vi.mocked(getRequest).mockReturnValue(new Request(`http://127.0.0.1:3000${path}`))
  const router = createAdminCourseRouter(path, editor)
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

const chapterSection = (title: string): HTMLElement => {
  const section = screen.getByRole("heading", { level: 3, name: title }).closest<HTMLElement>("[role=row]")
  if (!section) {
    throw new Error(`Missing chapter ${title}`)
  }

  return section
}

const lessonRow = (title: string): HTMLElement => {
  const row = screen.getByText(title, { selector: "p" }).closest<HTMLElement>("[role=row]")
  if (!row) {
    throw new Error(`Missing lesson ${title}`)
  }

  return row
}

const chooseLanguage = async (user: ReturnType<typeof userEvent.setup>, locale: string): Promise<void> => {
  await user.click(screen.getByRole("button", { name: new RegExp(adminLabels.components.formLanguages.label, "u") }))
  await user.click(await screen.findByRole("option", { name: new RegExp(locale, "u") }))
}

const fillPolishInPanel = async (
  user: ReturnType<typeof userEvent.setup>,
  entries: readonly (readonly [string, string])[],
): Promise<void> => {
  await user.click(screen.getByRole("button", { name: adminLabels.components.formLanguages.panel.open }))
  const panel = await screen.findByRole("dialog", { name: adminLabels.components.formLanguages.panel.title })
  for (const [tab, text] of entries) {
    await user.click(within(panel).getByRole("tab", { name: new RegExp(`^${tab}`, "u") }))
    await user.click(within(panel).getByLabelText(locales["pl-PL"]))
    await user.paste(text)
  }

  await user.click(within(panel).getByRole("button", { name: adminLabels.components.formLanguages.panel.done }))
}

const chooseOption = async (user: ReturnType<typeof userEvent.setup>, label: string, option: string): Promise<void> => {
  await user.click(screen.getByRole("button", { name: new RegExp(label, "u") }))
  await user.click(await screen.findByRole("option", { name: option }))
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(toast, "success").mockReturnValue(0)
  vi.spyOn(toast, "error").mockReturnValue(0)
  mutations.createCourse.mockResolvedValue({ id: CREATED_ID })
  mutations.updateCourse.mockResolvedValue(COURSE)
  mutations.deleteCourses.mockResolvedValue({ ids: [COURSE_ID] })
  mutations.createChapter.mockResolvedValue({ id: "chapter-three" })
  mutations.updateChapter.mockResolvedValue({ id: "chapter-one" })
  mutations.deleteChapter.mockResolvedValue({ id: "chapter-one" })
  mutations.moveCourse.mockResolvedValue({ courseId: COURSE_ID })
  mutations.createLesson.mockResolvedValue({ id: "lesson-new" })
  mutations.deleteLesson.mockResolvedValue({ id: "lesson-sessions" })
})

afterEach(() => {
  cleanup()
  for (const router of routers) {
    router.options.context.queryClient.clear()
  }

  routers.length = 0
  vi.restoreAllMocks()
})

const courseRow = (title: string): HTMLElement => {
  const row = screen.getByText(title).closest<HTMLElement>("tr")
  if (!row) {
    throw new Error(`Missing course ${title}`)
  }

  return row
}

const openCourseMenu = async (user: ReturnType<typeof userEvent.setup>, title: string): Promise<HTMLElement> => {
  await user.click(screen.getByRole("button", { name: `Actions for ${title}` }))

  return screen.findByRole("menu")
}

describe("admin course list", () => {
  it("lists every course with its place, type, status and lesson count", async () => {
    await renderAdminCourses("/admin/courses")

    expect(screen.getByRole("heading", { level: 1, name: labels.title })).toBeVisible()
    const row = courseRow("The walkthrough")
    expect(within(row).getByText("/courses/the-walkthrough")).toBeVisible()
    expect(within(row).getByText(labels.form.kinds.course)).toBeVisible()
    expect(within(row).getByText(labels.form.statuses.published)).toBeVisible()
    expect(within(row).getByText("1")).toBeVisible()
    expect(within(row).getByText("2")).toBeVisible()
    expect(within(row).getAllByRole("button")).toHaveLength(2)
    expect(screen.getByRole("link", { name: labels.actions.create })).toHaveAttribute("href", "/admin/courses/create")
  })

  it("opens one menu per course with its editor, its public page once published, and its link", async () => {
    const { user } = await renderAdminCourses("/admin/courses")

    const menu = await openCourseMenu(user, "The walkthrough")
    expect(
      within(menu)
        .getAllByRole("menuitem")
        .map((item) => item.textContent),
    ).toStrictEqual([labels.actions.edit, labels.actions.view, labels.actions.copyLink, labels.actions.delete])
    expect(within(menu).getByRole("menuitem", { name: labels.actions.edit })).toHaveAttribute("href", `/admin/courses/${COURSE_ID}`)
    expect(within(menu).getByRole("menuitem", { name: labels.actions.view })).toHaveAttribute("href", "/courses/the-walkthrough")
    expect(within(menu).getByRole("menuitem", { name: labels.actions.view })).toHaveAttribute("target", "_blank")
    await user.keyboard("{Escape}")

    const draft = await openCourseMenu(user, "One-off tutorial")
    expect(within(draft).queryByRole("menuitem", { name: labels.actions.view })).toBeNull()
  })

  it("copies a course's link and says when the browser refuses", async () => {
    const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValueOnce().mockRejectedValueOnce(new Error("denied"))
    const { user } = await renderAdminCourses("/admin/courses")
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } })

    await user.click(within(await openCourseMenu(user, "The walkthrough")).getByRole("menuitem", { name: labels.actions.copyLink }))
    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(labels.actions.copied)
    })
    expect(writeText).toHaveBeenCalledWith(new URL("/courses/the-walkthrough", globalThis.location.origin).href)

    await user.click(within(await openCourseMenu(user, "The walkthrough")).getByRole("menuitem", { name: labels.actions.copyLink }))
    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(labels.actions.copyFailed)
    })
  })

  it("deletes a course from its menu after confirmation and refreshes the list", async () => {
    const { invalidateQueries, user } = await renderAdminCourses("/admin/courses")

    await user.click(within(await openCourseMenu(user, "The walkthrough")).getByRole("menuitem", { name: labels.actions.delete }))
    const confirm = await screen.findByRole("alertdialog")
    expect(within(confirm).getByRole("heading", { name: "Delete this course?" })).toBeVisible()
    await user.click(within(confirm).getByRole("button", { name: "Delete course" }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith("“The walkthrough” was deleted")
    })
    expect(mutations.deleteCourses).toHaveBeenCalledWith({ courseIds: [COURSE_ID] }, expect.anything())
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: COURSE_QUERY_KEYS.ALL })
  })

  it("deletes the selected courses together after confirmation", async () => {
    mutations.deleteCourses.mockResolvedValueOnce({ ids: [COURSE_ID, OTHER_COURSE_ID] })
    const { user } = await renderAdminCourses("/admin/courses")

    await user.click(screen.getByRole("checkbox", { name: gridLabels.selection.selectPage }))
    const bar = screen.getByRole("region", { name: gridLabels.selection.region })
    await user.click(within(bar).getByRole("button", { name: nameMatching("Delete 2 courses") }))
    const confirm = await screen.findByRole("alertdialog")
    expect(within(confirm).getByRole("heading", { name: nameMatching("Delete 2 courses?") })).toBeVisible()
    await user.click(within(confirm).getByRole("button", { name: "Keep them" }))
    expect(mutations.deleteCourses).not.toHaveBeenCalled()

    await user.click(within(bar).getByRole("button", { name: nameMatching("Delete 2 courses") }))
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: nameMatching("Delete 2 courses") }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(formattedText(labels.delete.success, { count: 2 }))
    })
    expect(mutations.deleteCourses).toHaveBeenCalledWith({ courseIds: [COURSE_ID, OTHER_COURSE_ID] }, expect.anything())
  })

  it("moves a course with the arrow keys on its handle and saves how far it moved", async () => {
    const { invalidateQueries, user } = await renderAdminCourses("/admin/courses")

    const [first] = screen.getAllByRole("button", { name: gridLabels.rows.handle })
    first?.focus()
    await user.keyboard("{ArrowDown}")

    await waitFor(() => {
      expect(mutations.moveCourse).toHaveBeenCalledWith({ courseId: COURSE_ID, offset: 1 }, expect.anything())
    })
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: COURSE_QUERY_KEYS.ALL })
    expect(screen.getAllByRole("row").map((row) => row.getAttribute("aria-rowindex"))).toStrictEqual(["1", "2", "3"])
    expect(within(screen.getAllByRole("row")[2] ?? document.body).getByText("The walkthrough")).toBeVisible()
  })

  it("explains a failed move and puts the course back", async () => {
    mutations.moveCourse.mockRejectedValueOnce(new Error(ERROR_CODES.NOT_FOUND))
    const { user } = await renderAdminCourses("/admin/courses")

    const [first] = screen.getAllByRole("button", { name: gridLabels.rows.handle })
    first?.focus()
    await user.keyboard("{ArrowDown}")

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errors.codes.NOT_FOUND)
    })
    await waitFor(() => {
      expect(within(screen.getAllByRole("row")[1] ?? document.body).getByText("The walkthrough")).toBeVisible()
    })
  })

  it("explains a failed deletion", async () => {
    mutations.deleteCourses.mockRejectedValueOnce(new Error(ERROR_CODES.NOT_FOUND))
    const { user } = await renderAdminCourses("/admin/courses")

    await user.click(within(await openCourseMenu(user, "The walkthrough")).getByRole("menuitem", { name: labels.actions.delete }))
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Delete course" }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errors.codes.NOT_FOUND)
    })
  })
})

describe("admin course creation", () => {
  it("renders the course form with its translated title and controls", () => {
    renderAdminPage(CourseCreateRoute.options.component)
    expect(screen.getByRole("heading", { name: createLabels.metadata.title })).toBeVisible()
    expect(screen.getAllByRole("button").length).toBeGreaterThan(0)
  })

  it("explains what is missing before creating anything", async () => {
    const { user } = await renderAdminCourses("/admin/courses/create")

    await user.click(screen.getByRole("button", { name: labels.form.create }))

    expect(await screen.findAllByText(validations.defaultLocaleRequired)).toHaveLength(2)
    expect(screen.getByText(validations.slugInvalid)).toBeVisible()
    expect(mutations.createCourse).not.toHaveBeenCalled()
  })

  it("creates the course and opens its editor", async () => {
    const { router, user } = await renderAdminCourses("/admin/courses/create")

    await fill(user, screen.getByLabelText(labels.form.courseTitle), "Build a SaaS")
    await fill(user, screen.getByLabelText(labels.form.summary), "From zero.")
    await chooseLanguage(user, "pl-PL")
    expect(screen.getByText("Build a SaaS")).toHaveAttribute("lang", "en-US")
    await fill(user, screen.getByLabelText(labels.form.courseTitle), "Zbuduj SaaS")
    expect(screen.getByLabelText(labels.form.summary)).toHaveValue("")
    await fillPolishInPanel(user, [[labels.form.summary, "Od zera."]])
    await fill(user, screen.getByLabelText(labels.form.slug), "build-a-saas")
    await chooseOption(user, labels.form.kind, labels.form.kinds.project)
    await user.click(screen.getByRole("button", { name: labels.form.create }))

    await waitFor(() => {
      expect(router.state.location.pathname).toBe(`/admin/courses/${CREATED_ID}`)
    })
    expect(mutations.createCourse).toHaveBeenCalledWith(
      {
        icon: COURSE_ICON.BOOK_OPEN,
        kind: COURSE_KIND.PROJECT,
        level: COURSE_LEVEL.BEGINNER,
        outcomes: {},
        prerequisites: {},
        slug: "build-a-saas",
        status: COURSE_STATUS.DRAFT,
        summary: { "en-US": "From zero.", "pl-PL": "Od zera." },
        title: { "en-US": "Build a SaaS", "pl-PL": "Zbuduj SaaS" },
      },
      expect.anything(),
    )
    expect(toast.success).toHaveBeenCalledWith(labels.form.created)
  })

  it("sets the level, the icon, the outcomes and the prerequisites in each language", async () => {
    const { user } = await renderAdminCourses("/admin/courses/create")

    await fill(user, screen.getByLabelText(labels.form.courseTitle), "Build a SaaS")
    await fill(user, screen.getByLabelText(labels.form.summary), "From zero.")
    await fill(user, screen.getByLabelText(labels.form.slug), "build-a-saas")
    await chooseOption(user, labels.form.level, labels.form.levels.advanced)
    await chooseOption(user, labels.form.icon, labels.form.icons.rocket)
    await user.click(screen.getByRole("button", { name: labels.form.outcomes.add }))
    await user.click(screen.getByRole("button", { name: labels.form.outcomes.add }))
    await fill(user, screen.getByLabelText("Outcome 1"), "Deploy")
    await user.click(screen.getByRole("button", { name: labels.form.create }))
    expect(await screen.findByText(validations.itemRequired)).toBeVisible()
    await user.click(screen.getByRole("button", { name: "Remove outcome 2" }))
    await chooseLanguage(user, "pl-PL")
    await user.click(screen.getByRole("button", { name: labels.form.outcomes.add }))
    await fill(user, screen.getByLabelText("Outcome 1"), "Wdróż")
    await chooseLanguage(user, "en-US")
    await user.click(screen.getByRole("button", { name: labels.form.prerequisites.add }))
    await fill(user, screen.getByLabelText("Prerequisite 1"), "TypeScript")
    await user.click(screen.getByRole("button", { name: labels.form.create }))

    await waitFor(() => {
      expect(mutations.createCourse).toHaveBeenCalledWith(
        expect.objectContaining({
          icon: COURSE_ICON.ROCKET,
          level: COURSE_LEVEL.ADVANCED,
          outcomes: { "en-US": ["Deploy"], "pl-PL": ["Wdróż"] },
          prerequisites: { "en-US": ["TypeScript"] },
        }),
        expect.anything(),
      )
    })
  })

  it("ignores an empty selection from the native select", async () => {
    const { user } = await renderAdminCourses("/admin/courses/create")

    fireEvent.change(within(screen.getByText(labels.form.kind).closest("div") ?? document.body).getByRole("combobox", { hidden: true }), {
      target: { value: "" },
    })
    await fill(user, screen.getByLabelText(labels.form.courseTitle), "Build a SaaS")
    await fill(user, screen.getByLabelText(labels.form.summary), "From zero.")
    await fill(user, screen.getByLabelText(labels.form.slug), "build-a-saas")
    await user.click(screen.getByRole("button", { name: labels.form.create }))

    await waitFor(() => {
      expect(mutations.createCourse).toHaveBeenCalledWith(expect.objectContaining({ kind: COURSE_KIND.COURSE }), expect.anything())
    })
  })

  it("explains a slug that is already taken", async () => {
    mutations.createCourse.mockRejectedValueOnce(new Error(ERROR_CODES.CONFLICT))
    const { user } = await renderAdminCourses("/admin/courses/create")

    await fill(user, screen.getByLabelText(labels.form.courseTitle), "Again")
    await fill(user, screen.getByLabelText(labels.form.summary), "Twice.")
    await fill(user, screen.getByLabelText(labels.form.slug), "the-walkthrough")
    await user.click(screen.getByRole("button", { name: labels.form.create }))

    expect(await screen.findByText(validations.courseSlugTaken)).toBeVisible()
    expect(screen.getByLabelText(labels.form.slug)).toHaveAttribute("aria-invalid", "true")
    expect(screen.getByLabelText(labels.form.slug)).toHaveFocus()
    expect(toast.error).not.toHaveBeenCalled()
  })
})

describe("admin course editor", () => {
  it("shows the course details and its curriculum", async () => {
    await renderAdminCourses(`/admin/courses/${COURSE_ID}`)

    expect(screen.getByRole("heading", { level: 1, name: "The walkthrough" })).toBeVisible()
    expect(screen.getByRole("link", { name: labels.editor.view })).toHaveAttribute("href", "/courses/the-walkthrough")
    expect(screen.getByLabelText(labels.form.courseTitle)).toHaveValue("The walkthrough")
    expect(screen.getByLabelText(labels.form.slug)).toHaveValue("the-walkthrough")

    const boundaries = lessonRow("Boundaries")
    expect(within(boundaries).getByText("Boundaries take · 2:05")).toBeVisible()
    expect(within(boundaries).getByText(labels.lesson.accessLevels.preview)).toBeVisible()
    const sessions = lessonRow("Sessions")
    expect(within(sessions).getByText(labels.curriculum.video.none)).toBeVisible()
    expect(within(sessions).getByText(labels.lesson.statuses.draft)).toBeVisible()
    expect(within(chapterSection("Product")).getByText(labels.curriculum.noLessons)).toBeVisible()
  })

  it("saves the course details", async () => {
    const { invalidateQueries, user } = await renderAdminCourses(`/admin/courses/${COURSE_ID}`)

    await chooseOption(user, labels.form.status, labels.form.statuses.draft)
    await user.click(screen.getByRole("button", { name: labels.form.save }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(labels.form.saved)
    })
    expect(mutations.updateCourse).toHaveBeenCalledWith(
      {
        courseId: COURSE_ID,
        icon: COURSE.icon,
        kind: COURSE.kind,
        level: COURSE.level,
        outcomes: COURSE.outcomes,
        prerequisites: COURSE.prerequisites,
        slug: COURSE.slug,
        status: COURSE_STATUS.DRAFT,
        summary: COURSE.summary,
        title: COURSE.title,
      },
      expect.anything(),
    )
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: COURSE_QUERY_KEYS.ALL })
  })

  it("links to the public page only once the course is published", async () => {
    await renderAdminCourses(`/admin/courses/${COURSE_ID}`, { ...EDITOR, course: { ...COURSE, status: COURSE_STATUS.DRAFT } })

    expect(screen.getByRole("heading", { level: 1, name: "The walkthrough" })).toBeVisible()
    expect(screen.queryByRole("link", { name: labels.editor.view })).toBeNull()
  })

  it("explains a failed save", async () => {
    mutations.updateCourse.mockRejectedValueOnce(new Error(ERROR_CODES.NOT_FOUND))
    const { user } = await renderAdminCourses(`/admin/courses/${COURSE_ID}`)

    await user.click(screen.getByRole("button", { name: labels.form.save }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errors.codes.NOT_FOUND)
    })
  })
})

describe("admin course chapters", () => {
  it("invites the first chapter of an empty course", async () => {
    await renderAdminCourses(`/admin/courses/${COURSE_ID}`, { chapters: [], course: COURSE })

    expect(screen.getByText(labels.curriculum.empty)).toBeVisible()
  })

  it("adds and renames chapters", async () => {
    const { user } = await renderAdminCourses(`/admin/courses/${COURSE_ID}`)

    await user.click(screen.getByRole("button", { name: labels.curriculum.addChapter }))
    const dialog = await screen.findByRole("dialog")
    await fill(user, within(dialog).getByLabelText(labels.chapter.title), "Launch")
    await fillPolishInPanel(user, [[labels.chapter.summary, "Pierwsze kroki."]])
    await user.click(within(dialog).getByRole("button", { name: labels.chapter.save }))

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull()
    })
    expect(mutations.createChapter).toHaveBeenCalledWith(
      { courseId: COURSE_ID, summary: { "pl-PL": "Pierwsze kroki." }, title: { "en-US": "Launch" } },
      expect.anything(),
    )
    expect(toast.success).toHaveBeenCalledWith(labels.chapter.saved)

    await user.click(screen.getByRole("button", { name: "Actions for Product" }))
    await user.click(await screen.findByRole("menuitem", { name: labels.curriculum.edit }))
    const rename = await screen.findByRole("dialog")
    expect(within(rename).getByRole("heading", { name: labels.chapter.edit })).toBeVisible()
    await user.clear(within(rename).getByLabelText(labels.chapter.title))
    await fill(user, within(rename).getByLabelText(labels.chapter.title), "Shipping")
    await fill(user, within(rename).getByLabelText(labels.chapter.summary), "Getting paid.")
    await user.click(within(rename).getByRole("button", { name: labels.chapter.save }))

    await waitFor(() => {
      expect(mutations.updateChapter).toHaveBeenCalledWith(
        { chapterId: "chapter-two", summary: { "en-US": "Getting paid." }, title: { "en-US": "Shipping" } },
        expect.anything(),
      )
    })
  })

  it("deletes chapters", async () => {
    const { user } = await renderAdminCourses(`/admin/courses/${COURSE_ID}`)

    await user.click(screen.getByRole("button", { name: "Actions for Foundations" }))
    await user.click(await screen.findByRole("menuitem", { name: labels.curriculum.delete }))
    const confirm = await screen.findByRole("alertdialog")
    expect(within(confirm).getByText(labels.curriculum.deleteChapterTitle)).toBeVisible()
    await user.click(within(confirm).getByRole("button", { name: labels.curriculum.delete }))
    await waitFor(() => {
      expect(mutations.deleteChapter).toHaveBeenCalledWith({ chapterId: "chapter-one" }, expect.anything())
    })
  })

  it("explains a failed chapter save and keeps the dialog open", async () => {
    mutations.updateChapter.mockRejectedValueOnce(new Error(ERROR_CODES.NOT_FOUND))
    const { user } = await renderAdminCourses(`/admin/courses/${COURSE_ID}`)

    await user.click(screen.getByRole("button", { name: "Actions for Product" }))
    await user.click(await screen.findByRole("menuitem", { name: labels.curriculum.edit }))
    await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: labels.chapter.save }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errors.codes.NOT_FOUND)
    })
    expect(screen.getByRole("dialog")).toBeVisible()
  })
})

describe("admin course lessons", () => {
  it("adds a lesson without a video and refuses a slug another lesson of the course uses", async () => {
    mutations.createLesson.mockRejectedValueOnce(new Error(ERROR_CODES.CONFLICT))
    const { user } = await renderAdminCourses(`/admin/courses/${COURSE_ID}`)

    await user.click(within(chapterSection("Product")).getByRole("button", { name: "Add lesson to Product" }))
    const dialog = await screen.findByRole("dialog")
    await fill(user, within(dialog).getByLabelText(labels.lesson.title), "Checkout")
    await fill(user, within(dialog).getByLabelText(labels.lesson.summary), "Paying.")
    await fill(user, within(dialog).getByLabelText(labels.lesson.slug), "checkout")
    await user.click(within(dialog).getByRole("button", { name: labels.lesson.save }))

    expect(await within(dialog).findByText(validations.lessonSlugTaken)).toBeVisible()
    expect(within(dialog).getByLabelText(labels.lesson.slug)).toHaveAttribute("aria-invalid", "true")
    expect(toast.error).not.toHaveBeenCalled()
    expect(mutations.createLesson).toHaveBeenCalledWith(
      {
        access: LESSON_ACCESS.PAID,
        chapterId: "chapter-two",
        format: LESSON_FORMAT.VIDEO,
        slug: "checkout",
        status: LESSON_STATUS.DRAFT,
        summary: { "en-US": "Paying." },
        title: { "en-US": "Checkout" },
      },
      expect.anything(),
    )
    expect(screen.getByRole("dialog")).toBeVisible()
  })

  it("opens each lesson in its editor and shows the state of its video", async () => {
    const { user } = await renderAdminCourses(`/admin/courses/${COURSE_ID}`)

    await user.click(within(lessonRow("Sessions")).getByRole("button", { name: "Actions for Sessions" }))
    expect(await screen.findByRole("menuitem", { name: labels.curriculum.edit })).toHaveAttribute(
      "href",
      `/admin/courses/${COURSE_ID}/lessons/lesson-sessions`,
    )
    await user.keyboard("{Escape}")
    expect(within(lessonRow("Boundaries")).getByText("Boundaries take · 2:05")).toBeVisible()
    expect(within(lessonRow("Boundaries")).queryByText(labels.curriculum.video.none)).toBeNull()
    expect(within(lessonRow("Sessions")).getByText(labels.curriculum.video.none)).toBeVisible()
    expect(within(lessonRow("Billing")).getByText(labels.curriculum.video.status.failed)).toBeVisible()
    expect(within(lessonRow("Glossary")).getByText(labels.curriculum.video.text)).toBeVisible()
    expect(screen.getByText("Where everything starts.")).toBeVisible()
  })

  it("deletes lessons", async () => {
    const { user } = await renderAdminCourses(`/admin/courses/${COURSE_ID}`)

    await user.click(screen.getByRole("button", { name: "Actions for Sessions" }))
    await user.click(await screen.findByRole("menuitem", { name: labels.curriculum.delete }))
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: labels.curriculum.delete }))
    await waitFor(() => {
      expect(mutations.deleteLesson).toHaveBeenCalledWith({ lessonId: "lesson-sessions" }, expect.anything())
    })
  })

  it("explains a failed curriculum change", async () => {
    mutations.deleteLesson.mockRejectedValueOnce(new Error(ERROR_CODES.NOT_FOUND))
    const { user } = await renderAdminCourses(`/admin/courses/${COURSE_ID}`)

    await user.click(screen.getByRole("button", { name: "Actions for Sessions" }))
    await user.click(await screen.findByRole("menuitem", { name: labels.curriculum.delete }))
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: labels.curriculum.delete }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errors.codes.NOT_FOUND)
    })
  })
})
